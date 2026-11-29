import assert from "node:assert/strict";
import { test } from "node:test";

import { lightColors } from "../src/theme/colors.ts";
import * as tokens from "../src/theme/tokens.ts";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";

type Node = { type: unknown; props: Record<string, unknown> };
const element = (type: unknown, props: Record<string, unknown>) => ({ type, props });
function nodes(value: unknown): Node[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!value || typeof value !== "object" || !("props" in value)) return [];
  const node = value as Node;
  return [node, ...nodes(node.props.children)];
}

test("shared bottom sheet resolves and preserves safe areas, dismissal and height limits", () => {
  let closed = 0;
  let dismissDisabled = false;
  const load = tripModuleLoader({
    "react/jsx-runtime": { jsx: element, jsxs: element },
    "react-native": {
      View: "View", Modal: "Modal", Pressable: "Pressable", ScrollView: "ScrollView",
      KeyboardAvoidingView: "KeyboardAvoidingView", Platform: { OS: "ios" },
      StyleSheet: { create: (styles: unknown) => styles, absoluteFill: {} },
      useWindowDimensions: () => ({ height: 800 }),
    },
    "react-native-gesture-handler": { GestureDetector: "Gesture", GestureHandlerRootView: "GestureRoot" },
    "react-native-reanimated": { default: { View: "AnimatedView" }, __esModule: true },
    "@/components/common/glass-backdrop": { GlassBackdrop: "Backdrop" },
    "@/components/ui/app-icon": { AppIcon: "Icon" },
    "@/components/ui/app-text": { AppText: "Text" },
    "@/hooks/use-app-theme": { useAppTheme: () => ({ ...tokens, colors: lightColors }) },
    "@/hooks/use-screen-insets": { useScreenInsets: () => ({ top: 24, bottom: 34, left: 0, right: 0 }) },
    "@/hooks/use-picker-sheet-motion": {
      usePickerSheetMotion: (onClose: () => void, disabled: boolean) => {
        dismissDisabled = disabled;
        return { close: () => { if (!disabled) onClose(); }, reduceMotion: true };
      },
    },
  });
  const { AppBottomSheet } = load<typeof import("../src/components/common/app-bottom-sheet.tsx")>(
    "src/components/common/app-bottom-sheet.tsx",
  );
  const props = { title: "Thông tin tuyến", closeLabel: "Đóng thông tin tuyến", children: "Nội dung",
    heightRatio: 1, onClose: () => { closed++; } };
  const tree = nodes(AppBottomSheet(props));
  const modal = tree.find(node => node.type === "Modal");
  assert.ok(modal);
  assert.equal(modal.props.animationType, "none");
  (modal.props.onRequestClose as () => void)();
  const controls = tree.filter(node => node.type === "Pressable");
  assert.equal(controls.length, 2);
  for (const control of controls) {
    assert.equal(control.props.accessibilityLabel, props.closeLabel);
    (control.props.onPress as () => void)();
  }
  assert.equal(closed, 3);
  const sheet = tree.find(node => node.props.accessibilityViewIsModal);
  assert.ok(sheet);
  const styles = sheet.props.style as Record<string, unknown>[];
  assert.equal(styles.at(-1)?.height, 800 - 24 - tokens.spacing.lg);
  assert.equal(styles.at(-1)?.paddingBottom, 34 + tokens.spacing.lg);
  const locked = nodes(AppBottomSheet({ ...props, dismissDisabled: true }));
  assert.equal(dismissDisabled, true);
  const lockedModal = locked.find(node => node.type === "Modal");
  assert.ok(lockedModal);
  (lockedModal.props.onRequestClose as () => void)();
  assert.equal(closed, 3);
});

test("trip sheets keep localized dismissal and the weather backdrop through the shared component", () => {
  const load = tripModuleLoader({
    "react/jsx-runtime": { jsx: element, jsxs: element },
    "@/components/common/app-bottom-sheet": { AppBottomSheet: "Sheet" },
    "@/features/home/components/weather-atmosphere": { WeatherAtmosphere: "Weather" },
    "../i18n/trip-details-copy": { useTripDetailsCopy: () => ({ copy: { close: "Đóng" } }) },
  });
  const { TripDetailsSheet } = load<typeof import("../src/features/trip/components/trip-details-sheet.tsx")>(
    "src/features/trip/components/trip-details-sheet.tsx",
  );
  const onClose = () => {};
  const props = { title: "Lịch trình", children: "Nội dung", onClose, dismissDisabled: true };
  const sheet = nodes(TripDetailsSheet(props))[0];
  assert.equal(sheet.type, "Sheet");
  assert.equal(sheet.props.closeLabel, "Đóng");
  assert.equal(sheet.props.dismissDisabled, true);
  assert.equal(sheet.props.onClose, onClose);
  assert.equal(sheet.props.children, props.children);
  assert.equal((sheet.props.backdrop as Node).type, "Weather");
  const weather = nodes(TripDetailsSheet({ ...props, variant: "weather" }))[0];
  assert.equal((weather.props.backdrop as Node).type, "Weather");
});
