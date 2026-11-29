// Start: postman simulation run postman/simulations/navigation-day.sim.yaml --port 18767 --output ndjson --no-history
// Check: node --experimental-strip-types scripts/verify-day-navigation-http.ts
// Local fallback: set PORT=18767 and run node postman/mocks/navigation-mobile/day.js.
import assert from "node:assert/strict";
import { tripModuleLoader } from "../tests/helpers/load-trip-module.ts";
import type { NavigationRequest } from "../src/features/navigation/types/navigation-contract.ts";

const load = tripModuleLoader({
  "expo-constants": { __esModule: true, default: { expoConfig: null } },
  "expo-device": { isDevice: false }, "react-native": { Platform: { OS: "web" } },
  "@/store/use-locale-store": { useLocaleStore: { getState: () => ({ locale: "vi" }) } },
  "@/features/auth/services/auth-session": { authSession: { getAccessToken: () => "navigation-native-test", getVersion: () => 1 } },
  "@/store/use-auth-store": { useAuthStore: { getState: () => ({ status: "authenticated" }) } },
  "../navigation-config": { NAVIGATION_ENABLED: true },
}, { __DEV__: true, URL, AbortController, process: { env: { EXPO_PUBLIC_API_URL: "http://127.0.0.1:18767" } } });
const { apiClient, configureAuthTransport } = load<typeof import("../src/services/api/client.ts")>("src/services/api/client.ts");
apiClient.defaults.headers.common["x-mock-slug"] = "navigation";
configureAuthTransport({ getAccessToken: () => "navigation-native-test", getVersion: () => 1,
  refresh: async () => { throw new Error("Unexpected token refresh"); }, expire: async () => { throw new Error("Unexpected expiry"); } });
const { navigationApi } = load<typeof import("../src/features/navigation/api/navigation-api.ts")>("src/features/navigation/api/navigation-api.ts");
const trip = { tripId: "11000000-0000-4000-8000-000000000001", date: "2026-11-29", nextStopIndex: 0,
  includeDayOrigin: true, expectedPlaceIds: ["11000000-0000-4000-8000-000000000002"] };
const request: NavigationRequest = { origin: { latitude: 21.0285, longitude: 105.8542 }, vehicle: "DRIVE", trip };
assert.equal(await navigationApi.online(new AbortController().signal), true);
for (const vehicle of ["DRIVE", "TWO_WHEELER"] as const) {
  const route = await navigationApi.route({ ...request, vehicle });
  assert.equal(route.legs.length, 3); assert.equal(route.waypoints[1].name, "Khách sạn kiểm thử");
  assert.deepEqual(JSON.parse(JSON.stringify(route.placeIds)), trip.expectedPlaceIds);
  const visits = await navigationApi.route({ ...request, vehicle, trip: { ...trip, includeDayOrigin: false } });
  assert.equal(visits.legs.length, 2);
  const returning = await navigationApi.route({ ...request, vehicle, trip: { ...trip, includeDayOrigin: false, nextStopIndex: 1 } });
  assert.equal(returning.legs.length, 1); assert.equal(returning.placeIds.length, 0);
}
await assert.rejects(navigationApi.route({ ...request, trip: { ...trip, date: "2026-11-30" } }), { code: "NAV_003" });
console.log("PASS: real shared Axios HTTP, both vehicles, saved origin, visits, return-only reroute, stale-day rejection.");
