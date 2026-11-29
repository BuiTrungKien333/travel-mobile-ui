import type { ReactNode } from "react";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { AppText } from "@/components/ui/app-text";
import { AppButton } from "@/components/ui/app-button";
import { AppIcon } from "@/components/ui/app-icon";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useScreenInsets } from "@/hooks/use-screen-insets";
import { navigationCopy as copy, navigationError } from "../i18n/navigation-copy";
import { formatManeuver, formatMeters } from "../utils/vietnamese-maneuver";
import { navigationManeuverIcon, navigationSummary, visibleNavigationSpeed } from "../utils/navigation-presentation";
import type { NavigationGuidanceProps } from "./navigation-guidance";
import { NavigationMapControls } from "./navigation-map-controls";

export function NavigationDriveView({ state, mapReady, voiceEnabled, onStart, onStop, onNext, onVoiceToggle, onRetryReroute,
  map, onRecenter, onDetails, onOverview, onOrientation, onNorth, heading = 0, detached = false, directStart = false, destinationName,
  entryError, canRetry = true, onTopHeight, onBottomHeight }: NavigationGuidanceProps & {
  map: ReactNode; onRecenter: () => void; onDetails: () => void;
  onTopHeight: (height: number) => void; onBottomHeight: (height: number) => void;
  onOverview: () => void; onOrientation?: () => void; onNorth: () => void; heading?: number; detached?: boolean;
  directStart?: boolean; destinationName?: string; entryError?: string; canRetry?: boolean;
}) {
  const theme = useAppTheme(), insets = useScreenInsets(), { height } = useWindowDimensions();
  const speed = visibleNavigationSpeed(state), summary = navigationSummary(state);
  const active = state.phase === "navigating", arrived = state.phase === "arrived";
  const preview = state.phase === "preview" && !directStart, hasNext = !!state.route && state.legIndex + 1 < state.route.legs.length;
  const preparing = directStart && !entryError && ["idle", "locating", "loading", "preview"].includes(state.phase);
  const instruction = active && state.gps === "ready" ? state.instruction : null;
  const turnDistance = instruction && typeof state.maneuverMeters === "number" && Number.isFinite(state.maneuverMeters)
    ? formatMeters(state.maneuverMeters) : null;
  const next = instruction && state.nextManeuver && !state.nextManeuver.type.startsWith("DestinationReached") ? state.nextManeuver : null;
  const title = entryError ?? (arrived ? copy.arrived : state.phase === "error" ? copy.title : state.phase === "paused" ? copy.paused : preparing
    ? state.phase === "loading" ? copy.loading : state.phase === "preview" ? !mapReady ? copy.mapLoading : copy.starting : copy.locating : instruction
    || (preview ? state.route?.waypoints[state.legIndex + 1]?.name || copy.destination : copy.locating));
  const notice = state.error ? navigationError(state.error) : active && state.gps !== "ready"
    ? state.gps === "stale" ? copy.staleGps : state.gps === "uncertain" ? copy.uncertain : copy.weakGps
    : state.reroute === "loading" ? copy.rerouting : state.reroute === "offline" ? copy.rerouteOffline
    : state.reroute === "failed" ? copy.rerouteFailed : state.voice === "unavailable" ? copy.voiceUnavailable : null;
  const minutes = summary ? Math.ceil(summary.seconds / 60) : null;
  const arrival = summary && state.fix && state.gps === "ready" ? new Date(state.fix.timestamp + summary.seconds * 1000)
    .toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) : null;
  return <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
    <StatusBar style={theme.dark ? "light" : "dark"} />
    <View style={StyleSheet.absoluteFill}>{map}</View>
    <View pointerEvents="box-none" style={{ flex: 1, paddingTop: insets.top + theme.spacing.sm,
      paddingLeft: insets.left + theme.spacing.sm, paddingRight: insets.right + theme.spacing.sm,
      paddingBottom: insets.bottom + theme.spacing.sm }}>
      <View pointerEvents="box-none" onLayout={event => onTopHeight(event.nativeEvent.layout.height + insets.top + theme.spacing.lg)}>
        <ScrollView style={{ maxHeight: height * theme.layout.navigationInstructionMaxHeightRatio }} contentContainerStyle={{ gap: theme.spacing.sm }}>
          {preview ? <View style={{ borderRadius: theme.radius.xxl, padding: theme.spacing.lg, gap: theme.spacing.md, backgroundColor: theme.colors.surface }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.md }}>
              <AppIcon name="locate" color={theme.colors.primaryText} />
              <AppText style={{ flex: 1 }} tone="primary">{state.route?.waypoints[0]?.name || copy.currentLocation}</AppText>
            </View>
            <View style={{ marginLeft: theme.spacing.xl, height: StyleSheet.hairlineWidth, backgroundColor: theme.colors.border }} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.md }}>
              <AppIcon name="pin" color={theme.colors.error} />
              <AppText variant="sectionTitle" style={{ flex: 1 }}>{title}</AppText>
            </View>
            <AppText variant="caption" tone="muted">{copy.nextStop}</AppText>
          </View> : <View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.lg, padding: theme.spacing.xl,
              borderRadius: theme.radius.xxl, backgroundColor: theme.colors.guidanceSurface }}>
              <AppIcon name={arrived ? "flag" : instruction ? navigationManeuverIcon(state.maneuver) : "locate"}
                size={theme.layout.iconLarge + theme.spacing.sm} color={theme.colors.onGuidance} />
              <View style={{ flex: 1, gap: theme.spacing.xs }}>
                {preparing ? <ActivityIndicator color={theme.colors.onGuidance} accessibilityLabel={title} /> : null}
                {turnDistance ? <AppText variant="heading" testID="navigation-turn-distance" style={{ color: theme.colors.onGuidance,
                  fontSize: theme.typography.fontSize.display, lineHeight: theme.typography.lineHeight.display }}>{turnDistance}</AppText> : null}
                <AppText variant={turnDistance ? "sectionTitle" : "title"} accessibilityRole="header" accessibilityLiveRegion={instruction || preparing ? "polite" : undefined}
                  style={{ color: theme.colors.onGuidance }}>{turnDistance && state.maneuver ? formatManeuver(state.maneuver) : title}</AppText>
                {directStart && !active && destinationName ? <AppText variant="caption" style={{ color: theme.colors.onGuidance }}>{destinationName}</AppText> : null}
              </View>
            </View>
            {next ? <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.md,
              alignSelf: "flex-start", marginTop: -theme.spacing.xs, borderBottomLeftRadius: theme.radius.xl, borderBottomRightRadius: theme.radius.xl,
              backgroundColor: theme.colors.guidanceSecondarySurface, paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.md }}>
              <AppText variant="label" accessibilityLabel={`Sau đó · ${formatManeuver(next)}`} style={{ color: theme.colors.onGuidance }}>{"Sau đó"}</AppText>
              <AppIcon name={navigationManeuverIcon(next)} color={theme.colors.onGuidance} />
            </View> : null}
          </View>}
          {notice ? <View style={{ padding: theme.spacing.md, borderRadius: theme.radius.lg, backgroundColor: theme.colors.surface }}>
            <AppText accessibilityRole="alert" variant="caption">{notice}</AppText>
            {["offline", "failed"].includes(state.reroute) ? <AppButton size="small" variant="outline" disabled={!state.canRetryReroute}
              onPress={onRetryReroute}>{copy.rerouteRetry}</AppButton> : null}
          </View> : null}
          {active && state.safety.events[0] ? <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.sm,
            padding: theme.spacing.md, borderRadius: theme.radius.lg, backgroundColor: theme.colors.warningSurface }}>
            <AppIcon name="obstacle" color={theme.colors.onWarningSurface} />
            <AppText style={{ flex: 1, color: theme.colors.onWarningSurface }}>{state.safety.events[0].text}</AppText>
          </View> : null}
        </ScrollView>
      </View>
      <View pointerEvents="box-none" style={{ flex: 1 }}>
        <NavigationMapControls heading={heading} detached={detached} voiceEnabled={voiceEnabled}
          canRecenter={!!state.fix && state.gps === "ready"} canOverview={!!state.route && mapReady} onNorth={onNorth} onOrientation={onOrientation}
          onRecenter={onRecenter} onVoiceToggle={onVoiceToggle} onOverview={onOverview} />
        {!detached ? <View pointerEvents="box-none" style={{ position: "absolute", left: 0, bottom: theme.spacing.section, gap: theme.spacing.sm }}>
          {speed !== null ? <View testID="navigation-speed" style={{ minWidth: theme.layout.navigationSpeedMinWidth, padding: theme.spacing.md,
            borderRadius: theme.radius.lg, alignItems: "center", borderWidth: theme.spacing.xxs,
            borderColor: state.safety.overspeed ? theme.colors.error : theme.colors.border,
            backgroundColor: theme.colors.surface, boxShadow: [{ ...theme.elevation.floating, color: theme.colors.navigationShadow }] }}>
            <AppText variant="heading" tone={state.safety.overspeed ? "error" : "default"}
              accessibilityLabel={`${copy.speed}: ${speed} ${copy.speedUnit}${state.safety.overspeed ? `. ${copy.overspeed}` : ""}`}>{String(speed)}</AppText>
            <AppText variant="caption">{copy.speedUnit}</AppText>
            {state.safety.overspeed ? <AppText variant="caption" tone="error">{"Vượt tốc độ"}</AppText> : null}
            {state.safety.speedLimit ? <AppText variant="caption">{`Giới hạn ${state.safety.speedLimit.limitKmh}`}</AppText> : null}
          </View> : null}
        </View> : null}
      </View>
      <View onLayout={event => onBottomHeight(event.nativeEvent.layout.height + insets.bottom + theme.spacing.lg)}
        style={{ backgroundColor: theme.colors.surface, padding: theme.spacing.lg, gap: theme.spacing.sm,
          borderRadius: theme.radius.xxl, boxShadow: [{ ...theme.elevation.floating, color: theme.colors.navigationShadow }] }}>
        <View aria-hidden style={{ width: theme.spacing.xxl, height: theme.spacing.xs, alignSelf: "center",
          borderRadius: theme.radius.full, backgroundColor: theme.colors.borderStrong }} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: theme.spacing.md }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Xem chi tiết tuyến" onPress={onDetails}
            style={{ flex: 1, minWidth: theme.layout.navigationSummaryMinWidth, minHeight: theme.layout.touchTarget, justifyContent: "center" }}>
            <AppText variant="heading" tone="primary" style={{ fontSize: theme.typography.fontSize.display,
              lineHeight: theme.typography.lineHeight.display }}>{arrived ? copy.arrived : minutes !== null ? `${minutes} phút` : copy.title}</AppText>
            <AppText tone="muted">{summary ? `${formatMeters(summary.meters)}${arrival ? ` · ${arrival}` : ""} · ước tính` : copy.unknown}</AppText>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={copy.stop} onPress={onStop}
            style={({ pressed }) => ({ minHeight: theme.layout.buttonHeight, paddingHorizontal: theme.spacing.xl, justifyContent: "center",
              borderRadius: theme.radius.full, backgroundColor: theme.colors.navigationExit, opacity: pressed ? .8 : 1 })}>
            <AppText variant="label" style={{ color: theme.colors.onGuidance }}>{"Thoát"}</AppText>
          </Pressable>
        </View>
        {preview || state.phase === "paused" || state.phase === "error" ? <AppButton disabled={!mapReady || !canRetry} onPress={onStart}>
          {preview ? copy.start : copy.retry}</AppButton> : null}
        {arrived ? <>
          <AppText variant="caption">{hasNext ? copy.waitingNext : copy.finalArrival}</AppText>
          {hasNext ? <AppButton disabled={!mapReady || state.advancing} onPress={onNext}>{state.advancing ? copy.nextLoading : copy.goNext}</AppButton> : null}
        </> : null}
      </View>
    </View>
  </View>;
}
