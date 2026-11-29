import assert from "node:assert/strict";
import { test } from "node:test";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";
import { navigationFixture } from "./helpers/navigation-fixture.ts";
import type { NavigationView } from "../src/features/navigation/services/foreground-navigation.ts";
import * as tokens from "../src/theme/tokens.ts";
import { lightColors } from "../src/theme/colors.ts";
type Node = { type: unknown; props: Record<string, unknown>; key?: string };
const element = (type: unknown, props: Record<string, unknown>, key?: string) => ({ type, props, key });
function nodes(value: unknown): Node[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!value || typeof value !== "object" || !("props" in value)) return [];
  const node = value as Node;
  return [node, ...(typeof node.type === "function" ? nodes(node.type(node.props)) : nodes(node.props.children))];
}
const mocks = { "react/jsx-runtime": { jsx: element, jsxs: element },
  "expo-status-bar": { StatusBar: "StatusBar" },
  "react-native": { View: "View", Pressable: "Pressable", ScrollView: "ScrollView", ActivityIndicator: "Spinner", StyleSheet: { absoluteFill: {} }, useWindowDimensions: () => ({ height: 800, fontScale: 1 }) },
  "expo-router": { Link: "Link" }, "@/components/ui/app-text": { AppText: "AppText" }, "@/components/ui/app-button": { AppButton: "AppButton" },
  "@/components/ui/app-icon": { AppIcon: "AppIcon" }, "@/components/common/app-bottom-sheet": { AppBottomSheet: "Sheet" },
  "@/hooks/use-screen-insets": { useScreenInsets: () => ({ top: 24, bottom: 24, left: 0, right: 0 }) },
  "@/hooks/use-app-theme": { useAppTheme: () => ({ ...tokens, colors: lightColors }) } };
function render(patch: Partial<NavigationView> = {}, mapReady = true, detached = false, directStart = false) {
  const events: string[] = [];
  const load = tripModuleLoader(mocks);
  const { NavigationDriveView } = load<typeof import("../src/features/navigation/components/navigation-drive-view.tsx")>("src/features/navigation/components/navigation-drive-view.tsx");
  const state: NavigationView = { phase: "navigating", identity: "test", route: navigationFixture().data as NavigationView["route"],
    fix: { timestamp: Date.now(), latitude: 16, longitude: 108, accuracy: 5, speedKmh: 0, heading: 0 }, gps: "ready", voice: "ready",
    error: null, instruction: "Rẽ phải", remainingMeters: 110, legIndex: 0, reroute: "idle", rerouteError: null, canRetryReroute: false,
    advancing: false, safety: { speedLimit: null, overspeed: false, events: [] }, ...patch };
  return { events, tree: nodes(NavigationDriveView({ state, mapReady, voiceEnabled: true, vibrationEnabled: true, detached, directStart, map: element("Map", {}),
    onNorth: () => events.push("north"), onRecenter: () => events.push("recenter"), onDetails: () => events.push("details"),
    onOverview: () => events.push("overview"), onOrientation: () => events.push("orientation"),
    onStart: () => events.push("start"), onStop: () => events.push("stop"), onNext: () => events.push("next"), onVoiceToggle: () => events.push("voice"),
    onVibrationToggle() {}, onRetryReroute() {}, onTopHeight() {}, onBottomHeight() {} })) };
}
test("drive UI uses one default map and explicit exit; missing GPS removes speed instead of showing a placeholder", () => {
  const h = render({ gps: "stale", fix: null });
  assert.equal(h.tree.some(node => node.props.testID === "navigation-speed"), false);
  assert.ok(h.tree.some(node => String(node.props.children).includes("GPS đã cũ")));
  assert.equal(h.tree.some(node => node.props.accessibilityLabel === "Loại bản đồ"), false);
  for (const label of ["La bàn, hướng Bắc", "Kết thúc chỉ đường"]) {
    const button = h.tree.find(node => node.props.accessibilityLabel === label); assert.ok(button);
    (button.props.onPress as () => void)();
  }
  assert.deepEqual(h.events, ["north", "stop"]);
  assert.ok(render().tree.some(node => node.props.testID === "navigation-speed"));
});

test("turn card highlights the next maneuver distance separately from the leg distance and spoken sentence", () => {
  const patch = { remainingMeters: 2000, maneuverMeters: 120, instruction: "Sau khoảng 120 mét, rẽ phải vào Đường A.",
    maneuver: { type: "Right" as const, streets: ["Đường A"], roundaboutExit: null } };
  const h = render(patch);
  assert.equal(h.tree.find(node => node.props.testID === "navigation-turn-distance")?.props.children, "120 m");
  assert.ok(h.tree.some(node => node.props.children === "Rẽ phải vào Đường A."));
  assert.equal(render({ ...patch, gps: "stale" }).tree.some(node => node.props.testID === "navigation-turn-distance"), false);
  assert.equal(render({ route: null }).tree.some(node => String(node.props.children).includes("Chặng 1/0")), false);
});
test("drive preview waits for map readiness and arrival never advances automatically", () => {
  const preview = render({ phase: "preview", fix: null }, false);
  const start = preview.tree.find(node => node.type === "AppButton" && node.props.children === "Bắt đầu chỉ đường");
  assert.ok(start); assert.equal(start.props.disabled, true); assert.deepEqual(preview.events, []);
  assert.ok(preview.tree.some(node => node.props.children === "Vị trí của bạn"));
  assert.ok(preview.tree.some(node => node.props.children === "Điểm đến"));
  const route = navigationFixture().data;
  const arrived = render({ phase: "arrived", route: { ...route, legs: [...route.legs, ...route.legs] } as NavigationView["route"] });
  assert.deepEqual(arrived.events, []);
  const next = arrived.tree.find(node => node.type === "AppButton" && node.props.children === "Đi đến điểm tiếp theo");
  assert.ok(next); (next.props.onPress as () => void)(); assert.deepEqual(arrived.events, ["next"]);
});

test("direct day navigation shows guidance while preparing, never the start-confirmation card or footer attribution", () => {
  for (const phase of ["idle", "locating", "loading", "preview", "navigating"] as const) {
    const h = render({ phase }, true, false, true);
    assert.equal(h.tree.some(node => node.props.children === "Bắt đầu chỉ đường" || node.props.children === "Powered by Geoapify"), false);
    assert.equal(h.tree.some(node => node.props.children === "Vị trí của bạn"), false);
    if (phase !== "navigating") assert.ok(h.tree.some(node => node.type === "Spinner"));
  }
});
test("map type selection closes the sheet, exposes selection, and disables unsupported offline styles", () => {
  const load = tripModuleLoader(mocks);
  const { NavigationMapTypes } = load<typeof import("../src/features/navigation/components/navigation-map-types.tsx")>("src/features/navigation/components/navigation-map-types.tsx");
  const selected: string[] = []; let closed = 0;
  const tree = nodes(NavigationMapTypes({ selected: "default", offline: false, onSelect: type => selected.push(type), onClose: () => closed++ }));
  const satellite = tree.find(node => node.props.accessibilityLabel === "Vệ tinh"); assert.ok(satellite);
  (satellite.props.onPress as () => void)(); assert.deepEqual(selected, ["satellite"]); assert.equal(closed, 1);
  const offline = nodes(NavigationMapTypes({ selected: "satellite", offline: true, onSelect() {}, onClose() {} }));
  const terrain = offline.find(node => node.props.accessibilityLabel === "Địa hình"); assert.ok(terrain); assert.equal(terrain.props.disabled, true);
  const streets = offline.find(node => node.props.accessibilityLabel === "Mặc định"); assert.ok(streets);
  assert.equal((streets.props.accessibilityState as { checked: boolean }).checked, true);
});

test("native map applies selected style and keeps readiness false until the map loads", () => {
  const nativeKeys: string[] = [];
  for (const following of [false, true]) for (const offlineMap of [false, true]) for (const mapType of ["default", "satellite", "terrain"] as const) {
    let hook = 0; const ready: boolean[] = [];
    const sdk = { MapView: "MapView", Camera: "Camera", ShapeSource: "ShapeSource", LineLayer: "LineLayer", CircleLayer: "CircleLayer", MarkerView: "MarkerView" };
    const load = tripModuleLoader({ ...mocks,
      "react-native": { View: "View", NativeModules: { RNMBXModule: {} } },
      react: { useEffect() {}, useRef: () => ({ current: null }), useMemo: (fn: () => unknown) => fn(),
        useState: (initial: unknown) => [hook++ === 0 ? sdk : typeof initial === "function" ? (initial as () => unknown)() : initial, () => {}] },
    }, { process: { env: { EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN: "pk.fixture" } } });
    const { NavigationMap } = load<typeof import("../src/features/navigation/components/navigation-map.native.tsx")>("src/features/navigation/components/navigation-map.native.tsx");
    const tree = nodes(NavigationMap({ route: navigationFixture().data as NavigationView["route"], fix: null, following,
      mapType, offlineMap, insets: { top: 100, bottom: 200 }, onReady: value => ready.push(value) }));
    const map = tree.find(node => node.type === "MapView"); assert.ok(map);
    if (!offlineMap) nativeKeys.push(map.key ?? "");
    const camera = tree.find(node => node.type === "Camera"); assert.ok(camera);
    if (following) assert.equal((camera.props.padding as { paddingTop: number }).paddingTop, 100);
    else assert.equal(camera.props.padding, undefined, "preview fitBounds already includes the overlay insets");
    const defaults = camera.props.defaultSettings as { centerCoordinate: number[] };
    assert.deepEqual(Array.from(defaults.centerCoordinate), [108, 16]);
    const style = offlineMap || mapType === "default" ? "streets-v12" : mapType === "satellite" ? "satellite-streets-v12" : "outdoors-v12";
    assert.equal(map.props.styleURL, `mapbox://styles/mapbox/${style}`);
    (map.props.onWillStartLoadingMap as () => void)(); assert.deepEqual(ready, [false]);
    (map.props.onDidFinishLoadingMap as () => void)(); assert.deepEqual(ready, [false, true]);
    assert.equal(map.props.logoEnabled, true); assert.equal(map.props.attributionEnabled, true);
  }
  assert.deepEqual(nativeKeys, Array.from({ length: 6 }, () => "online:0"));
});

test("a failed map style offers retry and does not prevent choosing another style", () => {
  for (const mapType of ["satellite", "default"] as const) {
    let hook = 0; const resets: unknown[] = [];
    const sdk = { MapView: "MapView", Camera: "Camera", ShapeSource: "ShapeSource", LineLayer: "LineLayer", CircleLayer: "CircleLayer", MarkerView: "MarkerView" };
    const load = tripModuleLoader({ ...mocks, "react-native": { View: "View", NativeModules: { RNMBXModule: {} } },
      react: { useEffect() {}, useRef: () => ({ current: null }), useMemo: (fn: () => unknown) => fn(),
        useState(initial: unknown) { const index = hook++; return [index === 0 ? sdk : index === 2 ? "mapbox://styles/mapbox/satellite-streets-v12"
          : typeof initial === "function" ? (initial as () => unknown)() : initial, (value: unknown) => { if (index === 2) resets.push(value); }]; } },
    }, { process: { env: { EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN: "pk.fixture" } } });
    const { NavigationMap } = load<typeof import("../src/features/navigation/components/navigation-map.native.tsx")>("src/features/navigation/components/navigation-map.native.tsx");
    const tree = nodes(NavigationMap({ route: null, fix: null, following: false, mapType, onReady() {} }));
    if (mapType === "satellite") {
      const retry = tree.find(node => node.type === "AppButton" && node.props.children === "Thử lại"); assert.ok(retry);
      (retry.props.onPress as () => void)(); assert.deepEqual(resets, [null]);
    } else assert.ok(tree.some(node => node.type === "MapView"));
  }
});

test("saved geometry is drawn and fully framed before a navigation session exists", () => {
  let hook = 0; const bounds: unknown[] = [];
  const geometry = [{ latitude: 16, longitude: 108 }, { latitude: 16.001, longitude: 108.03 }, { latitude: 16.002, longitude: 108 }];
  const sdk = { MapView: "MapView", Camera: "Camera", ShapeSource: "ShapeSource", LineLayer: "LineLayer", CircleLayer: "CircleLayer", MarkerView: "MarkerView", setAccessToken: async () => {} };
  const load = tripModuleLoader({ ...mocks, "react-native": { View: "View", NativeModules: { RNMBXModule: {} } }, "@rnmapbox/maps": sdk,
    react: { useEffect: (fn: () => unknown) => { fn(); }, useMemo: (fn: () => unknown) => fn(),
      useRef: () => ({ current: { setCamera() {}, fitBounds(ne: number[], sw: number[]) { bounds.push([ne, sw]); } } }),
      useState(initial: unknown) { const index = hook++; return [index === 0 ? sdk : index === 1 ? true
        : typeof initial === "function" ? (initial as () => unknown)() : initial, () => {}]; } },
  }, { process: { env: { EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN: "pk.fixture" } } });
  const { NavigationMap } = load<typeof import("../src/features/navigation/components/navigation-map.native.tsx")>("src/features/navigation/components/navigation-map.native.tsx");
  const tree = nodes(NavigationMap({ route: null, fix: null, following: false, previewGeometry: geometry,
    previewStops: [geometry[0], geometry[2]], onReady() {} }));
  const line = tree.find(node => node.type === "ShapeSource" && node.props.id === "navigation-route"); assert.ok(line);
  assert.equal(JSON.stringify(line.props.shape), JSON.stringify({ type: "MultiLineString", coordinates: [[[108, 16], [108.03, 16.001], [108, 16.002]]] }));
  assert.equal(JSON.stringify(bounds), JSON.stringify([[[108.03, 16.002], [108, 16]]]));
});

test("drive controls expose overview, orientation and returning to the current GPS fix", () => {
  const h = render();
  for (const label of ["Hiển thị toàn tuyến", "La bàn, hướng Bắc", "Bám theo vị trí"]) {
    const button = h.tree.find(node => node.props.accessibilityLabel === label); assert.ok(button);
    (button.props.onPress as () => void)();
  }
  assert.deepEqual(h.events, ["overview", "north", "recenter"]);
  const controls = h.tree.find(node => node.props.testID === "navigation-map-controls"); assert.ok(controls);
  assert.equal(nodes(controls).filter(node => node.type === "Pressable").at(-1)?.props.accessibilityLabel, "Hiển thị toàn tuyến");
  assert.equal(h.tree.some(node => node.props.accessibilityLabel === "Về giữa"), false);
  const overview = render({}, true, true);
  const recenter = overview.tree.find(node => node.props.accessibilityLabel === "Về giữa"); assert.ok(recenter);
  (recenter.props.onPress as () => void)(); assert.deepEqual(overview.events, ["recenter"]);
});

test("manual cardinal bearings persist instead of being overwritten by GPS, and recenter uses the current fix", () => {
  for (const heading of [0, 90, 180, 270, null]) {
    let hook = 0;
    const calls: { heading?: number; centerCoordinate?: number[]; zoomLevel?: number; pitch?: number }[] = [];
    const sdk = { MapView: "MapView", Camera: "Camera", ShapeSource: "ShapeSource", LineLayer: "LineLayer", CircleLayer: "CircleLayer", MarkerView: "MarkerView", setAccessToken: async () => {} };
    const load = tripModuleLoader({ ...mocks, "react-native": { View: "View", NativeModules: { RNMBXModule: {} } }, "@rnmapbox/maps": sdk,
      react: { useEffect: (fn: () => unknown) => { fn(); }, useMemo: (fn: () => unknown) => fn(),
        useRef: (initial: unknown) => ({ current: initial === null ? { setCamera(value: typeof calls[number]) { calls.push(value); }, fitBounds() {} } : initial }),
        useState(initial: unknown) { const index = hook++; return [index === 0 ? sdk : index === 1 ? true
          : typeof initial === "function" ? (initial as () => unknown)() : initial, () => {}]; } },
    }, { process: { env: { EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN: "pk.fixture" } } });
    const { NavigationMap } = load<typeof import("../src/features/navigation/components/navigation-map.native.tsx")>("src/features/navigation/components/navigation-map.native.tsx");
    NavigationMap({ route: navigationFixture().data as NavigationView["route"], following: heading !== null,
      fix: { timestamp: Date.now(), latitude: 17, longitude: 109, accuracy: 5, speedKmh: 10, heading: 35 },
      recenterKey: heading === null ? 1 : 0, bearingRequest: heading === null ? null : { heading, key: 1 }, onReady() {} });
    assert.equal(calls.at(-1)?.heading, heading ?? 35);
    if (heading === null) {
      assert.equal(JSON.stringify(calls.at(-1)?.centerCoordinate), "[109,17]");
      assert.equal(calls.at(-1)?.zoomLevel, 17.5);
      assert.equal(calls.at(-1)?.pitch, 45);
    }
  }
});

test("the map displays and frames only the current GPS-to-next-stop leg", () => {
  let hook = 0; const bounds: unknown[] = [];
  const fixture = navigationFixture().data;
  const second = { ...fixture.legs[0], geometry: [{ latitude: 17, longitude: 109 }, { latitude: 18, longitude: 110 }] };
  const route = { ...fixture, legs: [...fixture.legs, second], waypoints: [...fixture.waypoints, { name: "Next", latitude: 18, longitude: 110 }] } as NonNullable<NavigationView["route"]>;
  const sdk = { MapView: "MapView", Camera: "Camera", ShapeSource: "ShapeSource", LineLayer: "LineLayer", CircleLayer: "CircleLayer", MarkerView: "MarkerView", setAccessToken: async () => {} };
  const load = tripModuleLoader({ ...mocks, "react-native": { View: "View", NativeModules: { RNMBXModule: {} } }, "@rnmapbox/maps": sdk,
    react: { useEffect: (fn: () => unknown) => { fn(); }, useMemo: (fn: () => unknown) => fn(),
      useRef: (initial: unknown) => ({ current: initial === null ? { setCamera() {}, fitBounds(ne: number[], sw: number[]) { bounds.push([ne, sw]); } } : initial }),
      useState(initial: unknown) { const index = hook++; return [index === 0 ? sdk : index === 1 ? true
        : typeof initial === "function" ? (initial as () => unknown)() : initial, () => {}]; } },
  }, { process: { env: { EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN: "pk.fixture" } } });
  const { NavigationMap } = load<typeof import("../src/features/navigation/components/navigation-map.native.tsx")>("src/features/navigation/components/navigation-map.native.tsx");
  const tree = nodes(NavigationMap({ route, fix: null, following: false, activeLegIndex: 1, onReady() {} }));
  assert.equal(JSON.stringify(tree.find(node => node.props.id === "navigation-route")?.props.shape), JSON.stringify({ type: "MultiLineString", coordinates: [[[109, 17], [110, 18]]] }));
  assert.equal(JSON.stringify(bounds), JSON.stringify([[[110, 18], [109, 17]]]));
  assert.equal(JSON.stringify(tree.find(node => node.props.id === "navigation-stops")?.props.shape), JSON.stringify({ type: "MultiPoint", coordinates: [[110, 18]] }));
});
