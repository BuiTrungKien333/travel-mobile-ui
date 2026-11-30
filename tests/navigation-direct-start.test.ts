import assert from "node:assert/strict";
import { test } from "node:test";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";
import { navigationFixture } from "./helpers/navigation-fixture.ts";
import type { NavigationView, NavigationTarget } from "../src/features/navigation/services/foreground-navigation.ts";
import type { ItineraryResponse } from "../src/features/trip/api/itinerary-types.ts";
import type { NavigationEntry } from "../src/features/navigation/utils/navigation-entry.ts";
import type { NavigationPoint } from "../src/features/navigation/types/navigation-contract.ts";
import * as tokens from "../src/theme/tokens.ts";
import { lightColors } from "../src/theme/colors.ts";
type Node = { type: unknown; props: Record<string, unknown> };
const element = (type: unknown, props: Record<string, unknown>) => ({ type, props });
function nodes(value: unknown): Node[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!value || typeof value !== "object" || !("props" in value)) return [];
  const node = value as Node; return [node, ...nodes(node.props.children), ...nodes(node.props.map)];
}
function harness() {
  const id = "11000000-0000-4000-8000-000000000001";
  const day: ItineraryResponse["days"][number] = { date: "2026-11-29", stops: [{
    id, placeId: id, name: "Điểm tiếp theo", address: null, latitude: 16.002, longitude: 108, category: null,
    arrivalTime: null, durationMinutes: 60, sequence: 0, note: null, distanceFromPreviousKm: null, travelMinutesFromPrevious: null,
  }] };
  let foreground = true, hook = 0, starts = 0, backs = 0;
  let effects: (() => unknown)[] = []; const values: unknown[] = [], requests: NavigationTarget[] = [];
  const state: NavigationView = { phase: "idle", identity: "owner:1", route: null, fix: null, gps: "waiting", voice: "checking", error: null,
    instruction: null, remainingMeters: null, legIndex: 0, reroute: "idle", rerouteError: null, canRetryReroute: false,
    advancing: false, safety: { speedLimit: null, overspeed: false, events: [] } };
  const runtime = { getSnapshot: () => state,
    preview(target: NavigationTarget) { requests.push(target); state.phase = "loading"; },
    start() { starts++; state.phase = "locating"; }, stop() { state.phase = "idle"; state.route = null; } };
  const load = tripModuleLoader({
    "react/jsx-runtime": { jsx: element, jsxs: element },
    react: { useEffect(fn: () => unknown) { effects.push(fn); }, useMemo: (fn: () => unknown) => fn(),
      useState(initial: unknown) { const index = hook++; if (!(index in values)) values[index] = typeof initial === "function" ? (initial as () => unknown)() : initial;
        return [values[index], (next: unknown) => { values[index] = typeof next === "function" ? (next as (value: unknown) => unknown)(values[index]) : next; }]; },
      useRef(initial: unknown) { const index = hook++; values[index] ??= { current: initial }; return values[index]; },
      useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get() },
    "react-native": { View: "View", Pressable: "Pressable", ScrollView: "ScrollView", Platform: { OS: "android" }, useWindowDimensions: () => ({ height: 800 }) },
    "expo-router": { router: { back() { backs++; } } },
    "@/hooks/use-app-theme": { useAppTheme: () => ({ ...tokens, colors: lightColors }) },
    "@/components/common/screen-safe-area": { ScreenSafeArea: "Screen" }, "@/components/common/app-bottom-sheet": { AppBottomSheet: "Sheet" },
    "@/components/ui/app-text": { AppText: "Text" }, "@/components/ui/app-button": { AppButton: "Button" }, "@/components/ui/app-input": { AppInput: "Input" }, "@/components/ui/app-icon": { AppIcon: "Icon" },
    "@/store/use-auth-store": {}, "@/features/auth/hooks/use-auth": {}, "@/features/auth/services/auth-session": {},
    "@/features/trip/api/itinerary-hooks": {}, "@/features/trip/api/trip-hooks": {}, "../navigation-config": { NAVIGATION_ENABLED: true },
    "../hooks/use-navigation": { useNavigationSession: () => ({ state, runtime, identity: "owner:1", foreground }), useNavigationSearch: () => ({}) },
    "../services/native-navigation-offline": { navigationOffline: { subscribe() {}, getSnapshot: () => ({ phase: "idle" }), read: async () => null, cancel() {} } },
    "../services/native-navigation-ports": { navigationIdentity: () => "owner:1" },
    "../components/navigation-map": { NavigationMap: "Map" }, "../components/navigation-guidance": { NavigationGuidance: "Guidance" },
    "../components/navigation-drive-view": { NavigationDriveView: "Drive" }, "../components/navigation-offline-card": { NavigationOfflineCard: "OfflineCard" },
  });
  const { ConnectedNavigationScreen } = load<typeof import("../src/features/navigation/screens/navigation-screen.tsx")>("src/features/navigation/screens/navigation-screen.tsx");
  return { state, day, requests, counts: () => ({ starts, backs }), setForeground(value: boolean) { foreground = value; },
    render(entry: NavigationEntry = { kind: "trip", tripId: id, date: day.date }, initialDestination?: NavigationPoint) { effects = []; hook = 0; return nodes(ConnectedNavigationScreen({ entry, day, initialDestination })); },
    flush() { for (const effect of effects) effect(); } };
}

test("trip entry immediately opens driving guidance and starts only after map readiness", () => {
  const h = harness(); let tree = h.render();
  assert.equal(tree.find(node => node.type === "Drive")?.props.directStart, true);
  h.flush(); h.flush(); assert.equal(h.requests.length, 1); assert.equal(h.requests[0].vehicle, "DRIVE");
  h.state.phase = "preview"; h.state.route = navigationFixture().data as NavigationView["route"];
  tree = h.render(); h.flush(); assert.equal(h.counts().starts, 0);
  (tree.find(node => node.type === "Map")?.props.onReady as (value: boolean) => void)(true);
  h.render(); h.flush(); h.flush(); assert.equal(h.counts().starts, 1); assert.equal(h.requests.length, 1);
});

test("walking and cycling deep links do not request a driving route", () => {
  for (const travelMode of ["WALK", "BICYCLE"] as const) {
    const h = harness();
    h.day.settings = { travelMode, returnToStart: false, origin: null, departureTime: null };
    const tree = h.render();
    h.flush();
    assert.equal(h.requests.length, 0);
    assert.match(String(tree.find(node => node.type === "Drive")?.props.entryError), /bản đồ ngoài/);
  }
});

test("provider or GPS failure stays visible without an automatic retry loop; manual retry obtains a fresh route", () => {
  const h = harness(); h.render(); h.flush();
  h.state.phase = "error"; h.state.error = "NAV_007";
  const tree = h.render(); h.flush(); h.flush(); assert.equal(h.requests.length, 1); assert.equal(h.counts().starts, 0);
  (tree.find(node => node.type === "Drive")?.props.onStart as () => void)();
  assert.equal(h.requests.length, 2);
});

test("exiting direct navigation returns to the trip and does not restart when stop resets the session", () => {
  const h = harness(); const tree = h.render(); h.flush();
  (tree.find(node => node.type === "Drive")?.props.onStop as () => void)();
  h.render(); h.flush(); assert.equal(h.requests.length, 1); assert.equal(h.counts().backs, 1);
});

test("background and invalid days do not request GPS or routes", () => {
  const h = harness(); h.setForeground(false); h.render(); h.flush(); assert.equal(h.requests.length, 0);
  h.setForeground(true); h.day.stops = []; const tree = h.render(); h.flush();
  assert.equal(h.requests.length, 0); assert.equal(tree.find(node => node.type === "Drive")?.props.canRetry, false);
  assert.equal(typeof tree.find(node => node.type === "Drive")?.props.entryError, "string");
});

test("place entry opens guidance to the selected destination and waits for map readiness before starting", () => {
  const h = harness();
  const entry: NavigationEntry = { kind: "place", tripId: "11000000-0000-4000-8000-000000000001", placeId: "11000000-0000-4000-8000-000000000002" };
  const destination = { name: "Selected place", latitude: 16.002, longitude: 108 };
  let tree = h.render(entry, destination);
  assert.equal(tree.find(node => node.type === "Drive")?.props.directStart, true);
  assert.equal(tree.find(node => node.type === "Drive")?.props.destinationName, destination.name);
  h.flush(); h.flush();
  assert.deepEqual(JSON.parse(JSON.stringify(h.requests)), [{ vehicle: "TWO_WHEELER", destinations: [destination] }]);
  h.state.phase = "preview"; h.state.route = navigationFixture().data as NavigationView["route"];
  tree = h.render(entry, destination); h.flush();
  assert.equal(h.counts().starts, 0);
  (tree.find(node => node.type === "Map")?.props.onReady as (value: boolean) => void)(true);
  h.render(entry, destination); h.flush();
  assert.equal(h.counts().starts, 1);
  assert.equal(h.requests.length, 1);
});
