import assert from "node:assert/strict";
import { test } from "node:test";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";
import { navigationFixture } from "./helpers/navigation-fixture.ts";
const flushImports = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };

function harness(options: { missing?: boolean; language?: string; locationMissing?: boolean } = {}) {
  const texts: string[] = []; const stops: (() => void)[] = [];
  const completions: (() => void)[] = []; const vibrations: number[] = []; let vibrationCancels=0;
  let permissionRequests = 0;
  const watches: { receive: (value: unknown) => void; emit: (value: { coords: { latitude: number; longitude: number } }) => void; removed: boolean }[] = [];
  const location = {
    Accuracy: { BestForNavigation: 6 }, getForegroundPermissionsAsync: async () => ({ granted: false, canAskAgain: false }),
    requestForegroundPermissionsAsync: async () => { permissionRequests++; return { granted: true }; },
    hasServicesEnabledAsync: async () => true,
    getCurrentPositionAsync: () => new Promise(() => {}),
    watchPositionAsync: async (options: { distanceInterval: number }, receive: (value: unknown) => void) => {
      let lastCoordinates: string | null = null;
      const watch = { receive, removed: false, emit(value: { coords: { latitude: number; longitude: number } }) {
        const coordinates = `${value.coords.latitude}:${value.coords.longitude}`;
        // Android's minUpdateDistance suppresses stationary samples when positive.
        if (watch.removed || options.distanceInterval > 0 && coordinates === lastCoordinates) return;
        lastCoordinates = coordinates; receive(value);
      } }; watches.push(watch); return { remove() { watch.removed = true; } };
    },
  };
  const speech = {
    getAvailableVoicesAsync: async () => {
      if (options.missing) throw new Error("Native module unavailable");
      return [{ identifier: "voice", language: options.language ?? "vi-VN" }];
    },
    speak: (text: string, options: {onDone?: () => void}) => { texts.push(text); completions.push(options.onDone ?? (()=>{})); },
    stop: () => new Promise<void>(resolve => { stops.push(resolve); }),
  };
  let locationLoads = 0;
  const missingLocation = Object.defineProperty({}, "__esModule", { get() {
    locationLoads++; throw new Error("Cannot find native module 'ExpoLocation'");
  } });
  const load = tripModuleLoader({
    "expo-location": options.locationMissing ? missingLocation : location, "expo-speech": speech, "react-native": { AppState: { currentState: "active" }, Vibration: { vibrate(ms:number) { vibrations.push(ms); }, cancel() { vibrationCancels++; } } },
    "@/features/auth/services/auth-session": { authSession: { getAccessToken: () => "test", getVersion: () => 1 } },
    "@/features/auth/api/auth-query-keys": { authQueryKeys: { profile: ["profile"] } },
    "@/services/api/query-client": { queryClient: { getQueryData: () => ({ id: "owner" }) } },
    "@/store/use-auth-store": { useAuthStore: { getState: () => ({ status: "authenticated" }) } },
    "../navigation-config": { NAVIGATION_ENABLED: true }, "../api/navigation-api": { navigationApi: {} },
  }, { setTimeout, clearTimeout, AbortController });
  return { ...load<typeof import("../src/features/navigation/services/native-navigation-ports.ts")>("src/features/navigation/services/native-navigation-ports.ts"),
    ForegroundNavigation: load<typeof import("../src/features/navigation/services/foreground-navigation.ts")>("src/features/navigation/services/foreground-navigation.ts").ForegroundNavigation,
    texts, stops, watches, completions, vibrations, vibrationCancels:()=>vibrationCancels, permissionRequests: () => permissionRequests, locationLoads: () => locationLoads };
}

test("EVENT-06/09 native completion releases only the current utterance and stop rejects late callbacks", async () => {
  const h=harness(), speech=h.createVietnameseSpeech(); let completed=0;
  await speech.available(); speech.speak('Camera tốc độ',()=>{},()=>completed++);
  h.stops[0](); await flushImports(); h.completions[0](); assert.equal(completed,1);
  const stopped=speech.stop(); h.stops[1](); await stopped;
  h.completions[0](); assert.equal(completed,1);
});
test("EVENT-01 native vibration is short, non-repeating and cancellable", () => {
  const h=harness(), ports=h.createNavigationPorts(); ports.haptics?.alert(); ports.haptics?.cancel();
  assert.deepEqual(h.vibrations,[180]); assert.equal(h.vibrationCancels(),1);
});

test("ARRIVE-01 native adapter keeps receiving fresh fixes after stopping so arrival dwell completes", async () => {
  const h = harness(); let now = 1000000;
  const fix = (latitude: number) => ({ timestamp: now, coords: { latitude, longitude: 108, accuracy: 8, speed: 0, heading: 0 } });
  const runtime = new h.ForegroundNavigation({ ...h.createNavigationPorts(), now: () => now,
    permission: async () => "granted", currentFix: async () => fix(16),
    online: async () => true,
    route: async () => navigationFixture().data as import("../src/features/navigation/types/navigation-contract.ts").NavigationRoute,
    speech: { available: async () => false, speak() {}, stop: async () => {} },
  });
  await runtime.preview({ vehicle: "DRIVE", destinations: [{ latitude: 16.002, longitude: 108 }] });
  await runtime.start(); now += 20000; h.watches[0].emit(fix(16.002));
  assert.equal(runtime.getSnapshot().phase, "navigating");
  now += 5000; h.watches[0].emit(fix(16.002));
  assert.equal(runtime.getSnapshot().phase, "arrived");
  assert.equal(h.watches[0].removed, true);
});

test("navigation route dependencies can load and create ports without ExpoLocation in the installed binary", async () => {
  const h = harness({ locationMissing: true }); const ports = h.createNavigationPorts();
  assert.equal(h.navigationIdentity(), "owner:1"); assert.equal(h.locationLoads(), 0);
  await assert.rejects(ports.permission(), { code: "GPS_NATIVE_UNAVAILABLE" });
  await assert.rejects(ports.services(), { code: "GPS_NATIVE_UNAVAILABLE" });
  await assert.rejects(ports.currentFix(new AbortController().signal), { code: "GPS_NATIVE_UNAVAILABLE" });
  await assert.rejects(ports.watch(() => {}, () => {}), { code: "GPS_NATIVE_UNAVAILABLE" });
  assert.equal(h.watches.length, 0); assert.equal(h.permissionRequests(), 0);
});

test("an aborted first fix does not attempt to load a missing native location module", async () => {
  const h = harness({ locationMissing: true }); const signal = new AbortController(); signal.abort();
  await assert.rejects(h.createNavigationPorts().currentFix(signal.signal), { code: "CANCELLED" });
  assert.equal(h.locationLoads(), 0);
});
test("S2 missing Vietnamese/native speech is explicit and never falls back to English", async () => {
  for (const options of [{ missing: true }, { language: "en-US" }]) {
    const h = harness(options); const speech = h.createVietnameseSpeech();
    assert.equal(await speech.available(), false);
    let failed = false; speech.speak("Rẽ phải.", () => { failed = true; });
    assert.equal(failed, true); assert.equal(h.texts.length, 0);
  }
});
test("LIFE-01 TTS waiting for native stop cannot begin reading after pause", async () => {
  const h = harness(); const speech = h.createVietnameseSpeech();
  assert.equal(await speech.available(), true);
  speech.speak("Rẽ phải.", () => assert.fail("unexpected TTS failure"));
  const stopped = speech.stop(); h.stops.forEach(resolve => resolve());
  await stopped; await Promise.resolve();
  assert.equal(h.texts.length, 0);
});
test("GPS-02 permanently denied permission does not prompt again", async () => {
  const h = harness();
  assert.equal(await h.createNavigationPorts().permission(), "blocked");
  assert.equal(h.permissionRequests(), 0);
});
test("LIFE-04 cancelling an unresolved native GPS request releases its timeout", async () => {
  const h = harness(); const controller = new AbortController();
  const pending = h.createNavigationPorts().currentFix(controller.signal);
  await flushImports(); controller.abort();
  await assert.rejects(pending, { code: "CANCELLED" });
  await Promise.resolve();
  assert.equal(h.watches.length, 1);
  assert.equal(h.watches[0].removed, true);
});
test("GPS-04 first-fix subscription ignores stale samples and removes itself after a fresh fix", async () => {
  const h = harness(); const controller = new AbortController();
  const pending = h.createNavigationPorts().currentFix(controller.signal);
  const handled = pending.catch(() => null);
  try {
    await flushImports();
    assert.equal(h.watches.length, 1);
    const coords = { latitude: 16, longitude: 108, accuracy: 8, speed: 0, heading: 0 };
    h.watches[0].receive({ timestamp: Date.now() - 20000, coords });
    assert.equal(h.watches[0].removed, false);
    h.watches[0].receive({ timestamp: Date.now(), coords }); await pending; await Promise.resolve();
    assert.equal(h.watches[0].removed, true);
  } finally { controller.abort(); await handled; }
});
