import assert from "node:assert/strict";
import { test } from "node:test";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";
import { navigationFixture } from "./helpers/navigation-fixture.ts";
import type { NavigationView } from "../src/features/navigation/services/foreground-navigation.ts";
import { safetyFixture } from "./helpers/navigation-safety-fixture.ts";
import * as tokens from "../src/theme/tokens.ts";
import { navigationError } from "../src/features/navigation/i18n/navigation-copy.ts";

test("routing errors identify Geoapify failure or timeout, including older backend codes", () => {
  assert.match(navigationError("PLACE_004"), /Geoapify/);
  assert.equal(navigationError("NAV_004"), navigationError("PLACE_004"));
  assert.match(navigationError("NAV_005"), /quá chậm/);
  assert.match(navigationError("NAV_002"), /24 giờ của ứng dụng/);
  assert.match(navigationError("NAV_006"), /Geoapify.*khóa API/);
  assert.notEqual(navigationError("NAV_002"), navigationError("NAV_006"));
  assert.match(navigationError("NAV_007"), /Không tìm thấy đường từ GPS/);
  assert.notEqual(navigationError("NAV_007"), navigationError("NAV_004"));
});
type Node = { type: unknown; props: Record<string, unknown> };
const element = (type: unknown, props: Record<string, unknown>) => ({ type, props });
function nodes(value: unknown): Node[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!value || typeof value !== "object" || !("props" in value)) return [];
  const node = value as Node; return [node, ...nodes(node.props.children)];
}
function render(patch: Partial<NavigationView>, mapReady = true) {
  let starts = 0, stops = 0, toggles = 0, next = 0, retries = 0;
  const load = tripModuleLoader({
    "react/jsx-runtime": { jsx: element, jsxs: element }, "react-native": { View: "View" },
    "@/components/ui/app-text": { AppText: "AppText" }, "@/components/ui/app-button": { AppButton: "AppButton" },
    "@/components/ui/app-icon": { AppIcon: "AppIcon" },
    "expo-router": { Link: "Link" },
    "@/hooks/use-app-theme": { useAppTheme: () => ({ ...tokens, colors: { surface: "surface", border: "border", text: "text" } }) },
  });
  const { NavigationGuidance } = load<typeof import("../src/features/navigation/components/navigation-guidance.tsx")>("src/features/navigation/components/navigation-guidance.tsx");
  const state: NavigationView = { phase: "preview", identity: "owner", route: navigationFixture().data as NavigationView["route"], fix: null,
    gps: "waiting", voice: "ready", error: null, instruction: null, remainingMeters: null,
    legIndex: 0, reroute: "idle", rerouteError: null, canRetryReroute: false, advancing: false,
    safety: { speedLimit: null, overspeed: false, events: [] }, ...patch };
  const tree = nodes(NavigationGuidance({ state, mapReady, voiceEnabled: true, vibrationEnabled: true, onVibrationToggle() {}, onStart: () => { starts++; }, onStop: () => { stops++; }, onVoiceToggle: () => { toggles++; }, onNext: () => { next++; }, onRetryReroute: () => { retries++; } }));
  const text = tree.flatMap(node => typeof node.props.children === "string" ? [node.props.children] : []).join(" ");
  return { tree, text, counts: () => ({ starts, stops, toggles }), actions: () => ({ next, retries }) };
}

test("SPEED-02 UI changes only speed-number tone and exposes overspeed without a live announcement", () => {
  const zone = safetyFixture().safety.speedZones[0];
  const h = render({ phase: "navigating", gps: "ready", fix: { timestamp: 0, latitude: 16, longitude: 108, speedKmh: 45, accuracy: 5, heading: 0 },
    safety: { speedLimit: { ...zone, vehicle: "DRIVE" }, overspeed: true, events: [] } });
  const red = h.tree.filter(node => node.props.tone === "error");
  assert.equal(red.length, 1); assert.equal(red[0].props.children, "45");
  assert.match(String(red[0].props.accessibilityLabel), /Vượt giới hạn/);
  assert.equal(red[0].props.accessibilityLiveRegion, undefined); assert.match(h.text, /40 km\/h/);
});
test("EVENT-10 partial coverage explicitly names missing event categories", () => {
  const route=safetyFixture(); route.safety.events=[];
  const h=render({route:route as NavigationView['route']});
  assert.match(h.text,/Camera tốc độ, Camera đèn đỏ, Vật cản, Đường đang sửa: Chưa có dữ liệu/);
});

test("S3 arrival offers next only while stops remain; final arrival requires finish confirmation", () => {
  const route = navigationFixture().data;
  const remaining = render({ phase: "arrived", route: { ...route, legs: [...route.legs, ...route.legs], waypoints: [...route.waypoints, route.waypoints[1]] } as NavigationView["route"] });
  const next = remaining.tree.find(node => node.type === "AppButton" && node.props.children === "Đi đến điểm tiếp theo");
  assert.ok(next); assert.deepEqual(remaining.actions(), { next: 0, retries: 0 });
  (next.props.onPress as () => void)(); assert.equal(remaining.actions().next, 1);
  const final = render({ phase: "arrived" });
  assert.equal(final.tree.some(node => node.props.children === "Đi đến điểm tiếp theo"), false);
  assert.ok(final.tree.some(node => node.type === "AppButton" && node.props.children === "Kết thúc chỉ đường"));
});
test("S3 offline/failed reroute labels cached guidance and prevents retry during cooldown", () => {
  const h = render({ phase: "navigating", reroute: "offline", canRetryReroute: false });
  assert.match(h.text, /Cần kết nối mạng/); assert.match(h.text, /tuyến đã tải/);
  const retry = h.tree.find(node => node.type === "AppButton" && node.props.children === "Tính lại tuyến");
  assert.ok(retry); assert.equal(retry.props.disabled, true);
  const nextBusy = render({ phase: "arrived", advancing: true });
  assert.equal(nextBusy.tree.some(node => node.type === "AppButton" && !node.props.disabled && node.props.children === "Đi đến điểm tiếp theo"), false);
});
test("FLOW-05 preview cannot start without a working map and declares unknown traffic data", () => {
  const h = render({}, false);
  const start = h.tree.find(node => node.type === "AppButton" && node.props.children === "Bắt đầu chỉ đường");
  assert.ok(start); assert.equal(start.props.disabled, true);
  assert.match(h.text, /Chưa có dữ liệu/); assert.match(h.text, /chưa có dữ liệu đã xác minh/);
});
test("SRC-03 free routing attribution includes usable Geoapify and OSM links beside the route", () => {
  const h = render({});
  const links = h.tree.filter(node => node.type === "Link").map(node => node.props.href);
  assert.ok(links.includes("https://www.geoapify.com/"));
  assert.ok(links.includes("https://www.openstreetmap.org/copyright"));
});
test("GPS-03/04 stale GPS hides speed and displays a clear state", () => {
  const h = render({ phase: "navigating", gps: "stale", fix: null });
  assert.equal(h.text.includes("Tốc độ hiện tại"), false); assert.match(h.text, /GPS đã cũ/);
  assert.equal(h.tree.some(node => node.props.children === "Bắt đầu chỉ đường"), false);
});
test("FLOW-01 arrival render never auto advances, checks in or starts again", () => {
  const h = render({ phase: "arrived" });
  assert.match(h.text, /Đã đến điểm dừng/);
  assert.equal(h.tree.some(node => node.props.children === "Bắt đầu chỉ đường"), false);
  assert.deepEqual(h.counts(), { starts: 0, stops: 0, toggles: 0 });
});
test("S2 missing native map capability stays unavailable instead of offering an endless retry", () => {
  const load = tripModuleLoader({
    "react/jsx-runtime": { jsx: element, jsxs: element },
    react: { useEffect() {}, useState: (value: unknown) => [typeof value === "function" ? value() : value, () => {}], useMemo: (value: () => unknown) => value(), useRef: () => ({ current: null }) },
    "react-native": { View: "View", NativeModules: {} },
    "@/features/trip/utils/trip-mapbox": { TRIP_MAP_DEFAULT_CENTER: [108, 16] },
    "@/components/ui/app-text": { AppText: "AppText" }, "@/components/ui/app-button": { AppButton: "AppButton" },
    "@/components/ui/app-icon": { AppIcon: "AppIcon" },
    "@/hooks/use-app-theme": { useAppTheme: () => ({ ...tokens, colors: { surface: "surface" } }) },
  }, { process: { env: {} } });
  const { NavigationMap } = load<typeof import("../src/features/navigation/components/navigation-map.native.tsx")>("src/features/navigation/components/navigation-map.native.tsx");
  const tree = nodes(NavigationMap({ route: null, fix: null, following: false, onReady() {} }));
  assert.equal(tree.some(node => node.type === "AppButton" && node.props.children === "Thử lại"), false);
  assert.ok(tree.some(node => node.type === "AppText"));
});
