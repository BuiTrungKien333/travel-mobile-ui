import type { NavigationView } from "../services/foreground-navigation";
import { Link } from "expo-router";
import { View } from "react-native";
import { AppText } from "@/components/ui/app-text";
import { AppButton } from "@/components/ui/app-button";
import { AppIcon } from "@/components/ui/app-icon";
import type { AppIconName } from "@/components/ui/app-icon";
import type { NavigationSafety } from "../types/navigation-safety-contract";
import { useAppTheme } from "@/hooks/use-app-theme";
import { navigationCopy as copy, navigationError } from "../i18n/navigation-copy";
import { formatMeters } from "../utils/vietnamese-maneuver";
import { navigationEventLabels } from "../utils/navigation-safety";
import { visibleNavigationSpeed } from "../utils/navigation-presentation";
const eventIcons: Record<NavigationSafety["events"][number]["type"], AppIconName> = { SPEED_LIMIT: "speedLimit", SPEED_LIMIT_END: "speedLimit", SPEED_CAMERA: "speedCamera", RED_LIGHT_CAMERA: "redLightCamera", OBSTACLE: "obstacle", ROADWORKS: "roadworks" };
export type NavigationGuidanceProps = { state: NavigationView; mapReady: boolean; voiceEnabled: boolean; vibrationEnabled: boolean; onVibrationToggle: () => void; onStart: () => void; onStop: () => void; onVoiceToggle: () => void; onNext: () => void; onRetryReroute: () => void };
export function NavigationGuidance({ state, mapReady, voiceEnabled, vibrationEnabled, onVibrationToggle, onStart, onStop, onVoiceToggle, onNext, onRetryReroute }: NavigationGuidanceProps) {
  const theme = useAppTheme();
  const speed = visibleNavigationSpeed(state);
  const active = state.phase === "navigating";
  const missingEvents = (["SPEED_CAMERA", "RED_LIGHT_CAMERA", "OBSTACLE", "ROADWORKS"] as const)
    .filter(type => !state.route?.safety?.events.some(event => event.type === type))
    .map(type => navigationEventLabels[type]);
  const leg = state.route?.legs[state.legIndex];
  const hasNext = !!state.route && state.legIndex + 1 < state.route.legs.length;
  const remainingMinutes = leg && state.remainingMeters !== null
    ? Math.ceil(leg.durationSeconds * Math.min(1, state.remainingMeters / Math.max(1, leg.distanceMeters)) / 60) : null;
  return <View style={{ gap: theme.spacing.md }}>
    {state.phase === "locating" || state.phase === "loading" ? <AppText accessibilityLiveRegion="polite">{state.phase === "locating" ? copy.locating : copy.loading}</AppText> : null}
    {state.phase === "arrived" ? <>
      <AppText variant="heading" accessibilityRole="header">{copy.arrived}</AppText>
      <AppText>{hasNext ? copy.waitingNext : copy.finalArrival}</AppText>
      {state.advancing ? <AppText accessibilityLiveRegion="polite">{copy.nextLoading}</AppText> : null}
      {hasNext ? <AppButton disabled={state.advancing || !mapReady} onPress={onNext}>{copy.goNext}</AppButton> : null}
    </> : null}
    {state.phase === "paused" ? <AppText accessibilityRole="alert">{copy.paused}</AppText> : null}
    {active ? <>
      <AppText variant="sectionTitle">{state.route?.waypoints[state.legIndex + 1]?.name || copy.nextStop}</AppText>
      {state.reroute !== "idle" ? <View style={{ gap: theme.spacing.sm }}>
        <AppText accessibilityLiveRegion="polite" accessibilityRole="alert">{state.reroute === "loading" ? copy.rerouting : state.reroute === "offline" ? copy.rerouteOffline : copy.rerouteFailed}</AppText>
        {state.reroute === "failed" ? <AppText>{navigationError(state.rerouteError)}</AppText> : null}
        {state.reroute !== "loading" ? <>
          {!state.canRetryReroute ? <AppText variant="caption">{copy.rerouteCooldown}</AppText> : null}
          <AppButton variant="outline" disabled={!state.canRetryReroute} onPress={onRetryReroute}>{copy.rerouteRetry}</AppButton>
        </> : null}
      </View> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: theme.spacing.md }}>
        {speed !== null ? <View style={{ gap: theme.spacing.xs }}>
          <AppText variant="caption">{copy.speed}</AppText>
          <AppText variant="title" tone={state.safety.overspeed ? "error" : "default"}
            accessibilityLabel={`${copy.speed}: ${speed} ${copy.speedUnit}${state.safety.overspeed ? `. ${copy.overspeed}` : ""}`}>{String(speed)}</AppText>
          <AppText variant="caption">{copy.speedUnit}</AppText>
        </View> : null}
        <View style={{ flex: 1, gap: theme.spacing.xs }}>
          <AppText>{copy.nextStop}</AppText>
          <AppText variant="sectionTitle">{state.remainingMeters === null ? "—" : formatMeters(state.remainingMeters)}</AppText>
          <AppText variant="caption">{remainingMinutes === null ? "—" : `${remainingMinutes} phút ước tính`}</AppText>
        </View>
      </View>
      {state.gps !== "ready" ? <AppText accessibilityRole="alert">{state.gps === "stale" ? copy.staleGps : state.gps === "uncertain" ? copy.uncertain : copy.weakGps}</AppText> : null}
      {state.instruction ? <AppText variant="sectionTitle" accessibilityLiveRegion="polite">{state.instruction}</AppText> : null}
    </> : null}
    {state.route && state.phase === "preview" ? <>
      <AppText variant="sectionTitle">{`${formatMeters(state.route.distanceMeters)} · khoảng ${Math.ceil(state.route.durationSeconds / 60)} phút`}</AppText>
      {state.route.waypoints.slice(1).map((point, index) => <AppText key={`${state.route?.routeId}:${index}`}>{`${index + 1}. ${point.name || copy.destination}`}</AppText>)}
    </> : null}
    <AppText variant="caption">{`${copy.speedLimit}: ${active && state.safety.speedLimit ? `${state.safety.speedLimit.limitKmh} km/h` : copy.unknown}`}</AppText>
    {active && state.safety.speedLimit ? <AppText variant="caption" tone="muted">{`${copy.safetySource}: ${state.safety.speedLimit.source.title} · ${copy.reviewed}: ${state.safety.speedLimit.source.verifiedAt.slice(0,10)} · ${state.safety.speedLimit.source.license}`}</AppText> : null}
    {active ? state.safety.events.slice(0,3).map(event => <View key={`${event.source.id}:${event.id}:${event.legIndex}`} style={{ gap: theme.spacing.xs }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}>
        <AppIcon name={eventIcons[event.type]} /><AppText style={{ flex: 1 }}>{event.text}</AppText>
      </View>
      <AppText variant="caption" tone="muted">{`${copy.safetySource}: ${event.source.title} · ${copy.reviewed}: ${event.source.verifiedAt.slice(0,10)} · ${event.source.url}`}</AppText>
    </View>) : null}
    <AppText variant="caption" tone="muted">{state.route?.safety ? copy.alertsPartial : copy.alertsUnknown}</AppText>
    {state.route?.safety && missingEvents.length ? <AppText variant="caption" tone="muted">{`${missingEvents.join(", ")}: ${copy.unknown}`}</AppText> : null}
    {state.voice === "unavailable" ? <AppText accessibilityRole="alert">{copy.voiceUnavailable}</AppText> : null}
    {state.phase === "preview" ? <AppButton disabled={!mapReady} onPress={onStart}>{copy.start}</AppButton> : null}
    {active ? <AppButton variant="outline" onPress={onVoiceToggle}>{voiceEnabled ? copy.voiceOn : copy.voiceOff}</AppButton> : null}
    {active ? <AppButton variant="outline" onPress={onVibrationToggle}>{vibrationEnabled ? copy.vibrationOn : copy.vibrationOff}</AppButton> : null}
    {state.route || state.phase === "locating" || state.phase === "loading" ? <AppButton variant="outline" onPress={onStop}>{copy.stop}</AppButton> : null}
    {state.route ? <AppText variant="caption" tone="muted">{state.route.attributions.join(" · ")}</AppText> : null}
    {state.route ? <Link href="https://www.geoapify.com/" asChild>
      <AppText variant="link" accessibilityRole="link" style={{ minHeight: theme.layout.touchTarget }}>{"Powered by Geoapify"}</AppText>
    </Link> : null}
    {state.route ? <Link href="https://www.openstreetmap.org/copyright" asChild>
      <AppText variant="link" accessibilityRole="link" style={{ minHeight: theme.layout.touchTarget }}>{"© OpenStreetMap contributors · ODbL 1.0"}</AppText>
    </Link> : null}
  </View>;
}
