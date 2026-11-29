import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AppState, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppText } from "../src/components/ui/app-text";
import { useAppTheme } from "../src/hooks/use-app-theme";
import { NavigationGuidance } from "../src/features/navigation/components/navigation-guidance";
import { ForegroundNavigation } from "../src/features/navigation/services/foreground-navigation";
import { createNavigationPorts } from "../src/features/navigation/services/native-navigation-ports";
import { navigationRouteSchema } from "../src/features/navigation/types/navigation-contract";
import type { NavigationTarget } from "../src/features/navigation/services/foreground-navigation";
import type { NavigationRequest, NavigationRoute } from "../src/features/navigation/types/navigation-contract";
import { navigationFixture } from "./helpers/navigation-fixture";

const target: NavigationTarget = { vehicle: "TWO_WHEELER", destinations: [
  { name: "Điểm B kiểm thử", latitude: 16.002, longitude: 108 },
  { name: "Điểm C kiểm thử", latitude: 16.004, longitude: 108 },
] };
function fixture(request: NavigationRequest): NavigationRoute {
  const base = navigationFixture().data, points = request.destinations ?? [], waypoints = [request.origin, ...points];
  return navigationRouteSchema.parse({ ...base, generatedAt: new Date().toISOString(), vehicle: request.vehicle,
    waypoints, distanceMeters: points.length * 220, durationSeconds: points.length * 60,
    legs: points.map((point, i) => ({ ...base.legs[0], geometry: [waypoints[i],
      { latitude: (waypoints[i].latitude + point.latitude) / 2, longitude: (waypoints[i].longitude + point.longitude) / 2 }, point] })),
  });
}
async function runFixtureChecks() {
  const checks: Record<string, boolean> = { release: !__DEV__, hermes: "HermesInternal" in globalThis };
  let now = Date.now(), identity: string | null = "s6-fixture:A", online = true, calls = 0, watches = 0, removed = 0;
  let currentLatitude = 16;
  let receive: (value: unknown) => void = () => {};
  const raw = (latitude: number, longitude = 108) => ({ timestamp: now, coords: { latitude, longitude, accuracy: 5, speed: 10, heading: 0 } });
  const runtime = new ForegroundNavigation({ enabled: true, identity: () => identity, foreground: () => true, now: () => now,
    permission: async () => "granted", services: async () => true, currentFix: async () => raw(currentLatitude),
    online: async () => online, route: async request => { calls++; return fixture(request); },
    watch: async fn => { receive = fn; watches++; let disposed = false; return { remove() { if (!disposed) { disposed = true; removed++; } } }; },
    speech: { available: async () => false, speak() {}, stop: async () => {} },
  });
  await runtime.preview(target);
  checks.previewOrderVehicle = runtime.getSnapshot().route?.vehicle === "TWO_WHEELER" && runtime.getSnapshot().route?.waypoints[2].name === "Điểm C kiểm thử";
  await runtime.start();
  checks.ttsUnavailableFallback = runtime.getSnapshot().voice === "unavailable" && !!runtime.getSnapshot().instruction;
  currentLatitude = 16.002; now += 20000; receive(raw(currentLatitude)); now += 5000; receive(raw(currentLatitude));
  checks.arrivalWaits = runtime.getSnapshot().phase === "arrived" && runtime.getSnapshot().legIndex === 0;
  online = false; await Promise.all([runtime.next(), runtime.next()]);
  checks.offlineNextOnce = runtime.getSnapshot().legIndex === 1 && calls === 1;
  const late = receive; identity = "s6-fixture:B"; runtime.reconcile(); now += 1000; late(raw(16.004));
  checks.ownerAndLateCallback = !runtime.getSnapshot().route && watches === removed;
  const restored = fixture({ ...target, origin: { latitude: 16, longitude: 108 } });
  runtime.restore(restored, target);
  checks.restorePreviewOnly = runtime.getSnapshot().phase === "preview" && !runtime.getSnapshot().fix;
  await runtime.preview(target);
  checks.offlineRetainsRoute = runtime.getSnapshot().error === "NETWORK" && !!runtime.getSnapshot().route && calls === 1;
  runtime.stop(); checks.cleanup = watches === removed;
  return checks;
}

export function S6ReleaseHarness() {
  const theme = useAppTheme(), started = useRef(false);
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [metricsView, setMetricsView] = useState("");
  const [session] = useState(() => {
    const base = createNavigationPorts();
    const metrics = { starts: 0, watches: 0, removed: 0, active: 0, peak: 0, nativeFixes: 0, providerRequests: 0,
      pauses: 0, resumes: 0, readySamples: 0, samples: 0 };
    const runtime = new ForegroundNavigation({ ...base, enabled: true, identity: () => "s6-native:A", now: () => Date.now(),
      online: async () => false, route: async () => { metrics.providerRequests++; throw new Error("QA does not request provider routes"); },
      watch: async (receive, fail) => {
        const watch = await base.watch(raw => { metrics.nativeFixes++; receive(raw); }, fail);
        metrics.watches++; metrics.active++; metrics.peak = Math.max(metrics.peak, metrics.active);
        let removed = false;
        return { remove() { if (!removed) { removed = true; metrics.removed++; metrics.active--; watch.remove(); } } };
      },
    });
    runtime.setVoiceEnabled(false); runtime.setVibrationEnabled(false);
    return { runtime, metrics };
  });
  const state = useSyncExternalStore(session.runtime.subscribe, session.runtime.getSnapshot, session.runtime.getSnapshot);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const { runtime, metrics } = session;
    const runId = `s6-${Date.now()}`;
    let active = true, starting = false, begin = Date.now(), final = false;
    const report = (kind: "checks" | "sample" | "complete", values?: Record<string, boolean>) => {
      const record = { runId, kind, mode: "QA_FIXTURE", elapsedMs: Date.now() - begin, dev: __DEV__, hermes: "HermesInternal" in globalThis,
        checks: values, metrics: { ...metrics }, phase: runtime.getSnapshot().phase, gps: runtime.getSnapshot().gps };
      console.info("S6_RELEASE", JSON.stringify(record));
      setMetricsView(`${Math.floor(record.elapsedMs / 1000)} giây · GPS ${record.gps} · watcher ${metrics.active}/${metrics.peak} · phiên ${metrics.starts}`);
    };
    const start = async () => {
      if (!active || starting || AppState.currentState !== "active") return;
      starting = true;
      try {
        runtime.stop(); runtime.restore(fixture({ ...target, origin: { latitude: 16, longitude: 108 } }), target);
        await runtime.start(); metrics.starts++;
      } finally { starting = false; }
    };
    const lifecycle = AppState.addEventListener("change", next => {
      if (next === "active") { metrics.resumes++; void runtime.resume(); }
      else { metrics.pauses++; runtime.pause(); }
    });
    void runFixtureChecks().then(async values => {
      if (!active) return;
      setChecks(values); report("checks", values); begin = Date.now(); await start();
    }).catch(() => { const values = { fixtureExecution: false }; setChecks(values); report("checks", values); });
    const tick = setInterval(() => runtime.tick(), 1000);
    // Avoid sampling only the brief reacquisition phase of a repeated restart.
    const cycle = setInterval(() => { if (!final) void start(); }, 47000);
    const sampler = setInterval(() => {
      if (final) return;
      metrics.samples++;
      if (runtime.getSnapshot().gps === "ready") metrics.readySamples++;
      report("sample");
      if (Date.now() - begin >= 30 * 60 * 1000) { final = true; runtime.stop(); report("complete"); }
    }, 30000);
    return () => { active = false; clearInterval(tick); clearInterval(cycle); clearInterval(sampler); lifecycle.remove(); runtime.stop(); };
  }, [session]);
  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
    <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.md }}>
      <AppText variant="heading">{"KIỂM THỬ S6 · RELEASE · TUYẾN GIẢ LẬP"}</AppText>
      <AppText>{"Không gọi Geoapify hoặc tải bản đồ. Soak dùng GPS native, tắt tiếng/rung. Không phải nghiệm thu dữ liệu đường thật."}</AppText>
      <AppText>{metricsView}</AppText>
      {Object.entries(checks).map(([name, pass]) => <AppText key={name} tone={pass ? "default" : "error"}>{`${pass ? "PASS" : "FAIL"}: ${name}`}</AppText>)}
      <NavigationGuidance state={state} mapReady voiceEnabled={false} vibrationEnabled={false} onStart={() => void session.runtime.start()}
        onStop={() => session.runtime.stop()} onNext={() => void session.runtime.next()} onRetryReroute={() => void session.runtime.retryReroute()}
        onVoiceToggle={() => {}} onVibrationToggle={() => {}} />
    </ScrollView>
  </SafeAreaView>;
}
