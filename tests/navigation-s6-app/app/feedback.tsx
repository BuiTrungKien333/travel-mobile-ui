import { useEffect, useState, useSyncExternalStore } from "react";
import { AppState, View } from "react-native";
import { AppText } from "../../../src/components/ui/app-text";
import { AppButton } from "../../../src/components/ui/app-button";
import { useLocalSearchParams } from "expo-router";
import { ThemeProvider } from "expo-router/react-navigation";
import { darkTheme, lightTheme } from "../../../src/theme";
import { AppBottomSheet } from "../../../src/components/common/app-bottom-sheet";
import { useAppTheme } from "../../../src/hooks/use-app-theme";
import { NavigationGuidance } from "../../../src/features/navigation/components/navigation-guidance";
import { NavigationDriveView } from "../../../src/features/navigation/components/navigation-drive-view";
import { NavigationMap } from "../../../src/features/navigation/components/navigation-map";
import { createNavigationPorts } from "../../../src/features/navigation/services/native-navigation-ports";
import { createS6Feedback } from "../../helpers/navigation-s6-feedback";

export default function Feedback() {
  const params = useLocalSearchParams<{ appearance?: string }>();
  return <ThemeProvider value={params.appearance === "light" ? lightTheme : darkTheme}><FeedbackSession /></ThemeProvider>;
}
function FeedbackSession() {
  const theme = useAppTheme(), params = useLocalSearchParams<{ scenario?: string; direct?: string }>();
  const scenario = params.scenario ?? "preview";
  const [voice, setVoice] = useState(scenario !== "muted"), [vibration, setVibration] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const [heading, setHeading] = useState(0), [detached, setDetached] = useState(false);
  const [sheet, setSheet] = useState<"details" | "orientation" | null>(null), [recenterKey, setRecenterKey] = useState(0);
  const [overview, setOverview] = useState(false), [overviewKey, setOverviewKey] = useState(0);
  const [bearingRequest, setBearingRequest] = useState<{ heading: number; key: number } | null>(null);
  const [mapInsets, setMapInsets] = useState({ top: 0, bottom: 0 });
  const [session] = useState(() => {
    const base = createNavigationPorts();
    if (scenario === "unavailable") base.speech.available = async () => false;
    return createS6Feedback(base);
  });
  const { runtime, metrics } = session;
  const state = useSyncExternalStore(runtime.subscribe, runtime.getSnapshot, runtime.getSnapshot);
  useEffect(() => {
    let mounted = true, prepared = false;
    const enter = async () => {
      if (!mounted || AppState.currentState !== "active") return;
      if (prepared) { await runtime.resume(); return; }
      prepared = true;
      runtime.setVoiceEnabled(scenario !== "muted");
      session.prepare(scenario === "unknown" ? "unknown" : scenario === "expired" ? "expired" : "alerts");
      if (scenario === "preview") return;
      await runtime.start(); if (!mounted) return;
      session.send(16.0007, scenario === "overspeed" ? 20 : 10, 6000);
      if (scenario === "stale") session.stale();
      if (scenario === "arrival" || scenario === "final") session.arrive();
      if (scenario === "final") { await runtime.next(); if (mounted) session.arrive(16.004); }
    };
    const lifecycle = AppState.addEventListener("change", next => { if (next === "active") void enter(); else runtime.pause(); });
    void enter();
    const timer = setInterval(() => {
      if (scenario !== "stale") session.send();
      runtime.tick();
    }, 1000);
    return () => { mounted = false; clearInterval(timer); lifecycle.remove(); runtime.stop(); };
  }, [runtime, session, scenario]);
  useEffect(() => {
    let previous = "";
    const timer = setInterval(() => {
      const snapshot = runtime.getSnapshot();
      const record = JSON.stringify({ dev: __DEV__, hermes: "HermesInternal" in globalThis, scenario, dark: theme.dark, heading, detached, overview, mapReady,
        phase: snapshot.phase, gps: snapshot.gps, voice: snapshot.voice, overspeed: snapshot.safety.overspeed,
        events: snapshot.safety.events.length, leg: snapshot.legIndex, ...metrics });
      if (record !== previous) { previous = record; console.info("S6_FEEDBACK", record); }
    }, 1000);
    return () => clearInterval(timer);
  }, [runtime, session, metrics, scenario, theme.dark, heading, detached, overview, mapReady]);
  const guidanceProps = { state, mapReady, voiceEnabled: voice, vibrationEnabled: vibration,
    onStart: () => void runtime.start(), onStop: () => runtime.stop(), onNext: () => void runtime.next(),
    onRetryReroute: () => void runtime.retryReroute(), onVoiceToggle: () => { setVoice(!voice); runtime.setVoiceEnabled(!voice); },
    onVibrationToggle: () => { setVibration(!vibration); runtime.setVibrationEnabled(!vibration); } };
  return <>
    <NavigationDriveView {...guidanceProps} directStart={params.direct === "true"} onDetails={() => setSheet("details")} heading={heading} detached={detached}
      onNorth={() => { setDetached(true); setBearingRequest(value => ({ heading: 0, key: (value?.key ?? 0) + 1 })); }}
      onRecenter={() => { setOverview(false); setDetached(false); setBearingRequest(null); setRecenterKey(value => value + 1); }}
      onOverview={() => { setOverview(true); setDetached(true); setBearingRequest(null); setOverviewKey(value => value + 1); }}
      onOrientation={() => setSheet("orientation")}
      onTopHeight={top => setMapInsets(value => value.top === top ? value : { ...value, top })}
      onBottomHeight={bottom => setMapInsets(value => value.bottom === bottom ? value : { ...value, bottom })}
      map={<View style={{ flex: 1 }}><NavigationMap route={state.route} activeLegIndex={state.legIndex} fix={state.fix} following={state.phase === "navigating" && !overview}
        bearingRequest={bearingRequest} overviewKey={overviewKey} recenterKey={recenterKey} insets={mapInsets} onReady={setMapReady}
        onHeadingChange={setHeading} onInteraction={() => setDetached(true)} />
        <View pointerEvents="none" style={{ position: "absolute", top: mapInsets.top + theme.spacing.sm, alignSelf: "center",
          padding: theme.spacing.xs, backgroundColor: theme.colors.warningSurface, borderRadius: theme.radius.sm }}>
          <AppText variant="caption" style={{ color: theme.colors.onWarningSurface }}>{"TUYẾN GIẢ LẬP · S6 QA"}</AppText>
        </View></View>} />
    {sheet === "details" ? <AppBottomSheet title="DỮ LIỆU GIẢ LẬP S6" closeLabel="Đóng thông tin tuyến" onClose={() => setSheet(null)}>
      <NavigationGuidance {...guidanceProps} />
    </AppBottomSheet> : null}
    {sheet === "orientation" ? <AppBottomSheet title="Xoay bản đồ" closeLabel="Đóng hướng bản đồ" onClose={() => setSheet(null)}>
      {([{ label: "Bắc", heading: 0 }, { label: "Đông", heading: 90 }, { label: "Nam", heading: 180 }, { label: "Tây", heading: 270 }]).map(item =>
        <AppButton key={item.heading} onPress={() => { setBearingRequest(value => ({ heading: item.heading, key: (value?.key ?? 0) + 1 })); setSheet(null); }}>{item.label}</AppButton>)}
    </AppBottomSheet> : null}
  </>;
}
