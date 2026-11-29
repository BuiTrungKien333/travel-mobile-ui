import assert from "node:assert/strict";
import { test } from "node:test";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";
import type { TripMapViewProps } from "../src/features/trip/utils/trip-mapbox.ts";

type Node = { type: unknown; key?: string | null; props: Record<string, unknown> };
function nodes(value: unknown): Node[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!value || typeof value !== "object" || !("props" in value)) return [];
  const node = value as Node;
  return [node, ...nodes(node.props.children)];
}

test("the native itinerary map keeps its renderer stable and its GPS control accessible", async () => {
  const values: unknown[] = [];
  const refs: { current: unknown }[] = [];
  let cursor = 0;
  let refCursor = 0;
  let configured = 0;
  let permissionRequests = 0;
  const cameraUpdates: unknown[] = [];
  const load = tripModuleLoader({
    react: {
      useRef(initial: unknown) {
        const index = refCursor++;
        return refs[index] ?? (refs[index] = { current: initial });
      },
      useState(initial: unknown) {
        const index = cursor++;
        if (!(index in values)) values[index] = initial;
        return [values[index], (value: unknown) => { values[index] = value; }];
      },
      useEffect(effect: () => void) { effect(); },
    },
    "react/jsx-runtime": {
      jsx: (type: unknown, props: Record<string, unknown>, key?: string) => ({ type, props, key }),
      jsxs: (type: unknown, props: Record<string, unknown>, key?: string) => ({ type, props, key }),
    },
    "react-native": { NativeModules: { RNMBXModule: {} }, Platform: { OS: "android" }, View: "View", Pressable: "Pressable" },
    "react-native-reanimated": { useReducedMotion: () => false },
    "@rnmapbox/maps": {
      MapView: "MapView", Camera: "Camera", MarkerView: "MarkerView", UserLocation: "UserLocation",
      setAccessToken: async () => { configured++; },
      requestAndroidLocationPermissions: async () => { permissionRequests++; return true; },
    },
    "@/components/ui/app-text": { AppText: "Text" },
    "@/hooks/use-app-theme": { useAppTheme: () => ({
      colors: {}, spacing: { sm: 8, xs: 4, section: 24 },
      layout: { tripMapMarkerSize: 32, compactTouchTarget: 40 }, typography: { fontFamily: { semibold: "Roboto" } },
      motion: { tabTransitionDuration: 240 },
    }) },
    "../i18n/trip-details-copy": { useTripDetailsCopy: () => ({ copy: {} }) },
    "./trip-details-header": { DetailIconButton: "Button" },
  }, { process: { env: {} } });
  const { TripMapboxView } = load<typeof import("../src/features/trip/components/trip-mapbox-view.native.tsx")>(
    "src/features/trip/components/trip-mapbox-view.native.tsx",
  );
  const props: TripMapViewProps = {
    token: "pk.test", pins: [], path: [], onSelect() {}, onUnavailable() {},
  };
  function renderNodes() {
    cursor = 0;
    refCursor = 0;
    return nodes(TripMapboxView(props));
  }
  const render = () => renderNodes().find(node => node.type === "MapView");
  assert.equal(render(), undefined);
  await Promise.resolve();
  const mounted = render();
  assert.ok(mounted);
  assert.equal(mounted.props.surfaceView, false);
  const updated = render();
  assert.ok(updated);
  assert.equal(updated.type, mounted.type);
  assert.equal(updated.key, mounted.key);
  assert.equal(updated.props.surfaceView, false);
  assert.equal(mounted.props.attributionEnabled, undefined);
  assert.equal(mounted.props.logoEnabled, undefined);
  assert.ok(configured > 0);

  (mounted.props.onDidFinishLoadingMap as () => void)();
  const ready = renderNodes();
  const locationContainer = ready.find(node => node.type === "View" &&
    (node.props.style as { position?: string } | undefined)?.position === "absolute" &&
    nodes(node.props.children).some(child => child.type === "Button" && child.props.name === "locate"));
  assert.ok(locationContainer);
  const locationStyle = locationContainer.props.style as { bottom: number };
  assert.ok(locationStyle.bottom >= 8 + 40, "the GPS control clears the parent map-resize button");
  const button = ready.find(node => node.type === "Button" && node.props.name === "locate");
  assert.ok(button);
  (button.props.onPress as () => void)();
  await new Promise<void>(resolve => setImmediate(resolve));
  assert.equal(permissionRequests, 1);
  const locating = renderNodes();
  const location = locating.find(node => node.type === "UserLocation");
  const camera = locating.find(node => node.type === "Camera");
  assert.ok(location && camera);
  const cameraRef = camera.props.ref as { current: unknown };
  cameraRef.current = { setCamera: (value: unknown) => cameraUpdates.push(value) };
  (location.props.onUpdate as (value: unknown) => void)({ coords: { latitude: 16, longitude: 108 } });
  assert.deepEqual(JSON.parse(JSON.stringify(cameraUpdates)), [
    { centerCoordinate: [108, 16], zoomLevel: 15, animationDuration: 240 },
  ]);
});
