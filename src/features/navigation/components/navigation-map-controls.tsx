import { Pressable, ScrollView, View } from "react-native";
import { AppIcon, type AppIconName } from "@/components/ui/app-icon";
import { AppText } from "@/components/ui/app-text";
import { useAppTheme } from "@/hooks/use-app-theme";
import { navigationCopy as copy } from "../i18n/navigation-copy";

export function NavigationMapControls({ heading = 0, detached, voiceEnabled, canRecenter, canOverview = true,
  onNorth, onOrientation, onRecenter, onVoiceToggle, onOverview }: {
  heading?: number; detached: boolean; voiceEnabled: boolean; canRecenter: boolean; canOverview?: boolean;
  onNorth: () => void; onOrientation?: () => void; onRecenter: () => void; onVoiceToggle: () => void; onOverview: () => void;
}) {
  const theme = useAppTheme();
  const button = (label: string, icon: AppIconName, onPress: () => void, disabled = false, compass = false) =>
    <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
      accessibilityHint={compass ? copy.compassHint : undefined} disabled={disabled} onPress={onPress}
      onLongPress={compass ? onOrientation : undefined}
      style={({ pressed }) => ({ width: theme.layout.navigationControlSize, height: theme.layout.navigationControlSize,
        borderRadius: theme.radius.full, alignItems: "center", justifyContent: "center",
        backgroundColor: theme.colors.navigationControlSurface, opacity: disabled ? .5 : pressed ? theme.motion.pressOpacity : 1,
        boxShadow: [{ ...theme.elevation.floating, color: theme.colors.navigationShadow }] })}>
      <View style={compass ? { transform: [{ rotate: `${-heading}deg` }] } : undefined}>
        <AppIcon name={icon} size={theme.layout.iconLarge} color={compass ? theme.colors.error : theme.colors.onNavigationControl} />
      </View>
    </Pressable>;
  return <View pointerEvents="box-none" style={{ flex: 1, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between",
    gap: theme.spacing.md, paddingTop: theme.spacing.lg, paddingBottom: theme.spacing.section }}>
    <View pointerEvents="box-none" style={{ flex: 1, alignItems: "flex-start" }}>
      {detached ? <Pressable accessibilityRole="button" accessibilityLabel={copy.recenter} disabled={!canRecenter}
        accessibilityState={{ disabled: !canRecenter }} onPress={onRecenter}
        style={({ pressed }) => ({ minHeight: theme.layout.navigationControlSize, flexDirection: "row", alignItems: "center",
          gap: theme.spacing.sm, paddingHorizontal: theme.spacing.lg, borderRadius: theme.radius.full,
          backgroundColor: theme.colors.navigationControlSurface, opacity: !canRecenter ? .5 : pressed ? theme.motion.pressOpacity : 1 })}>
        <AppIcon name="navigation" color={theme.colors.onNavigationControl} />
        <AppText variant="label" style={{ color: theme.colors.onNavigationControl }}>{copy.recenter}</AppText>
      </Pressable> : null}
    </View>
    <ScrollView testID="navigation-map-controls" showsVerticalScrollIndicator={false}
      style={{ flexGrow: 0, maxHeight: "100%", width: theme.layout.navigationControlSize }}
      contentContainerStyle={{ gap: theme.spacing.md }}>
      {button(copy.compassNorth, "compass", onNorth, false, true)}
      {button(copy.follow, "locate", onRecenter, !canRecenter)}
      {button(voiceEnabled ? copy.voiceOn : copy.voiceOff, voiceEnabled ? "volumeOn" : "volumeOff", onVoiceToggle)}
      {button(copy.overview, "route", onOverview, !canOverview)}
    </ScrollView>
  </View>;
}
