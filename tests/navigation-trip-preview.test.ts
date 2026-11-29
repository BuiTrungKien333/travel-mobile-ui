import assert from "node:assert/strict";
import { test } from "node:test";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";
import * as tokens from "../src/theme/tokens.ts";
import { lightColors } from "../src/theme/colors.ts";
import type { ItineraryResponse } from "../src/features/trip/api/itinerary-types.ts";
const load = tripModuleLoader();
const helpers = () => load<typeof import("../src/features/trip/utils/trip-day-route-state.ts")>("src/features/trip/utils/trip-day-route-state.ts");
const id = "11000000-0000-4000-8000-000000000001";
const day = { stops: [{ placeId: id, latitude: 16, longitude: 108 }] };
const route = { encodedPolyline: "__t`B_wdrSgE?gE?", distanceMeters: 220, durationSeconds: 60, legs: [{ distanceMeters: 220, durationSeconds: 60 }] };
test("saved trip preview uses the same waypoint cache identity as the itinerary map", () => {
  const { tripDayWaypointKey } = helpers();
  assert.equal(tripDayWaypointKey(day), `${id}:16,108${JSON.stringify({ origin: null, returnToStart: false })}`);
});

type Node = { type: unknown; props: Record<string, unknown> };
const element = (type: unknown, props: Record<string, unknown>) => ({ type, props });
function nodes(value: unknown): Node[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!value || typeof value !== "object" || !("props" in value)) return [];
  const node = value as Node; return [node, ...nodes(node.props.children), ...nodes(node.props.map)];
}
test("opening trip guidance shows the next stop and waits for GPS before drawing a route", () => {
  const second = "11000000-0000-4000-8000-000000000002";
  const storedDay: ItineraryResponse["days"][number] = { date: "2026-11-25", stops: [id, second].map((placeId, index) => ({
    id: placeId, placeId, name: `Điểm ${index + 1}`, address: null, latitude: 16 + index * .002, longitude: 108,
    category: null, arrivalTime: null, durationMinutes: 60, sequence: index, note: null,
    distanceFromPreviousKm: null, travelMinutesFromPrevious: null,
  })) };
  let previews = 0; let routeOptions: { waypointKey: string; enabled: boolean } | undefined;
  const empty = { phase: "idle", identity: null, route: null, fix: null, gps: "waiting", voice: "checking", error: null,
    instruction: null, remainingMeters: null, legIndex: 0, reroute: "idle", rerouteError: null, canRetryReroute: false,
    advancing: false, safety: { speedLimit: null, overspeed: false, events: [] } };
  const selectedPlace = { name: "Selected place", latitude: 16.002, longitude: 108 };
  const memberships = [
    { placeId: id, visited: true, place: selectedPlace },
    { placeId: second, visited: false, place: { name: "Another place", latitude: 16.004, longitude: 108 } },
  ];
  const loadScreen = tripModuleLoader({
    "react/jsx-runtime": { jsx: element, jsxs: element },
    react: { useEffect() {}, useMemo: (fn: () => unknown) => fn(), useRef: (value: unknown) => ({ current: value }),
      useState: (initial: unknown) => [typeof initial === "function" ? (initial as () => unknown)() : initial, () => {}],
      useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get() },
    "react-native": { View: "View", Pressable: "Pressable", ScrollView: "ScrollView", Platform: { OS: "android" }, useWindowDimensions: () => ({ height: 800 }) },
    "expo-router": { router: {} }, "expo-router/react-navigation": { ThemeProvider: "ThemeProvider" }, "@/theme": { darkTheme: {} },
    "@/hooks/use-app-theme": { useAppTheme: () => ({ ...tokens, colors: lightColors }) },
    "@/components/common/screen-safe-area": { ScreenSafeArea: "Screen" }, "@/components/common/app-bottom-sheet": { AppBottomSheet: "Sheet" },
    "@/components/ui/app-text": { AppText: "Text" }, "@/components/ui/app-button": { AppButton: "Button" }, "@/components/ui/app-input": { AppInput: "Input" }, "@/components/ui/app-icon": { AppIcon: "Icon" },
    "@/store/use-auth-store": { useAuthStore: () => true }, "@/features/auth/hooks/use-auth": { useProfile: () => ({ data: { id: "owner" } }) },
    "@/features/auth/services/auth-session": { authSession: { getVersion: () => 1 } },
    "../navigation-config": { NAVIGATION_ENABLED: true },
    "@/features/trip/api/itinerary-hooks": { useTripItineraryQuery: () => ({ data: { days: [storedDay] } }) },
    "@/features/trip/api/trip-hooks": { useTripPlacesQuery: () => ({ data: memberships, isPending: false }) },
    "@/features/trip/api/trip-day-route": { useTripDayRoute: (options: { waypointKey: string; enabled: boolean }) => {
      routeOptions = options; return { data: { status: "READY", placeIds: [id, second], route } }; } },
    "../hooks/use-navigation": { useNavigationSession: () => ({ state: empty, runtime: { preview() { previews++; } }, identity: "owner:1", foreground: true }), useNavigationSearch: () => ({}) },
    "../services/native-navigation-offline": { navigationOffline: { subscribe() {}, getSnapshot: () => ({ phase: "idle" }) } },
    "../services/native-navigation-ports": { navigationIdentity: () => "owner:1" },
    "../components/navigation-map": { NavigationMap: "Map" }, "../components/navigation-guidance": { NavigationGuidance: "Guidance" },
    "../components/navigation-drive-view": { NavigationDriveView: "Drive" }, "../components/navigation-map-types": { NavigationMapTypes: "MapTypes" },
    "../components/navigation-offline-card": { NavigationOfflineCard: "OfflineCard" },
  });
  const { ConnectedNavigationScreen, NavigationScreen } = loadScreen<typeof import("../src/features/navigation/screens/navigation-screen.tsx")>("src/features/navigation/screens/navigation-screen.tsx");
  const selected = nodes(NavigationScreen({ entry: { kind: "trip", tripId: id, date: storedDay.date } }));
  assert.equal(selected.find(node => node.type === ConnectedNavigationScreen)?.props.nextStopIndex, 1, "skip the already visited first stop");
  const placeScreen = nodes(NavigationScreen({ entry: { kind: "place", tripId: id, placeId: id } }));
  assert.deepEqual(JSON.parse(JSON.stringify(placeScreen.find(node => node.type === ConnectedNavigationScreen)?.props.initialDestination)), selectedPlace);
  const missingPlace = nodes(NavigationScreen({ entry: { kind: "place", tripId: id, placeId: "11000000-0000-4000-8000-000000000003" } }));
  assert.equal(missingPlace.some(node => node.type === ConnectedNavigationScreen), false);
  assert.ok(missingPlace.some(node => String(node.props.children).includes("tọa độ hợp lệ")));
  memberships[0].place = { ...selectedPlace, latitude: 99 };
  const invalidPlace = nodes(NavigationScreen({ entry: { kind: "place", tripId: id, placeId: id } }));
  assert.equal(invalidPlace.some(node => node.type === ConnectedNavigationScreen), false);
  const tree = nodes(ConnectedNavigationScreen({ entry: { kind: "trip", tripId: id, date: storedDay.date }, day: storedDay }));
  const map = tree.find(node => node.type === "Map"); assert.ok(map);
  assert.equal(tree.find(node => node.type === "Drive")?.props.directStart, true);
  assert.equal(map.props.previewGeometry, undefined);
  assert.equal((map.props.previewStops as unknown[]).length, 1);
  assert.equal(previews, 0); assert.equal(map.props.route, null);
  assert.equal(routeOptions, undefined);
  assert.equal(tree.some(node => node.type === "Guidance" || node.type === "OfflineCard"), false);
  assert.equal(tree.some(node => node.props.children === "Ô tô" || node.props.children === "Xe máy" || node.type === "DayPreview"), false);
});
test("saved trip preview accepts only the exact displayed stop order and never substitutes a stale route", () => {
  const { matchingTripDayRoute } = helpers();
  assert.equal(matchingTripDayRoute(day, { status: "READY", placeIds: [id], route }), route);
  assert.equal(matchingTripDayRoute(day, { status: "READY", placeIds: ["11000000-0000-4000-8000-000000000002"], route }), undefined);
  assert.equal(matchingTripDayRoute(day, { status: "NO_ROUTE", route: null }), undefined);
  assert.equal(matchingTripDayRoute(undefined, { status: "READY", placeIds: [id], route }), undefined);
});
