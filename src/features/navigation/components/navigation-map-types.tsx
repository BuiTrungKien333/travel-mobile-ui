import { Pressable, View } from "react-native";
import { AppBottomSheet } from "@/components/common/app-bottom-sheet";
import { AppIcon } from "@/components/ui/app-icon";
import { AppText } from "@/components/ui/app-text";
import { useAppTheme } from "@/hooks/use-app-theme";
import { navigationMapTypes, type NavigationMapType } from "../utils/navigation-presentation";

export function NavigationMapTypes({ selected, offline, onSelect, onClose }: {
  selected: NavigationMapType; offline: boolean; onSelect: (type: NavigationMapType) => void; onClose: () => void;
}) {
  const theme = useAppTheme();
  return <AppBottomSheet title="Loại bản đồ" closeLabel="Đóng loại bản đồ" onClose={onClose}>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.md }}>
      {navigationMapTypes.map(item => {
        const active = (offline ? "default" : selected) === item.id, disabled = offline && item.id !== "default";
        return <Pressable key={item.id} accessibilityRole="radio" accessibilityLabel={item.label}
          accessibilityState={{ selected: active, checked: active, disabled }} disabled={disabled}
          onPress={() => { onSelect(item.id); onClose(); }}
          style={({ pressed }) => ({ flex: 1, minWidth: theme.layout.navigationMapTypeMinWidth, minHeight: theme.layout.touchTarget,
            alignItems: "center", gap: theme.spacing.sm, padding: theme.spacing.md, borderRadius: theme.radius.lg,
            borderWidth: active ? theme.spacing.xxs : 1, borderColor: active ? theme.colors.primaryText : theme.colors.border,
            backgroundColor: pressed || active ? theme.colors.surfaceTint : theme.colors.surfaceVariant, opacity: disabled ? .5 : 1 })}>
          <View style={{ height: theme.layout.buttonHeight, justifyContent: "center" }}><AppIcon name={item.icon} size={theme.layout.iconLarge} color={active ? theme.colors.primaryText : theme.colors.textSecondary} /></View>
          <AppText variant="label" tone={active ? "primary" : "default"}>{item.label}</AppText>
          {active ? <AppIcon name="tick" color={theme.colors.primaryText} /> : null}
        </Pressable>;
      })}
    </View>
    {offline ? <AppText variant="caption" tone="muted">{"Bản đồ đã tải dùng kiểu Mặc định. Các kiểu khác cần kết nối mạng."}</AppText> : null}
  </AppBottomSheet>;
}
