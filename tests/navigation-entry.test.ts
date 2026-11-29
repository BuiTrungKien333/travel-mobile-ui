import assert from "node:assert/strict";
import { test } from "node:test";
import { parseNavigationEntry, buildTripTarget } from "../src/features/navigation/utils/navigation-entry.ts";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";
test("AUTH-01/FLOW-01 entry validates trip params instead of silently becoming quick navigation", () => {
  assert.deepEqual(parseNavigationEntry({}), { kind: "quick" });
  assert.equal(parseNavigationEntry({ tripId: "invalid", date: "2026-11-23" }), null);
  assert.equal(parseNavigationEntry({ tripId: ["11000000-0000-4000-8000-000000000001"], date: "2026-11-23" }), null);
  assert.equal(parseNavigationEntry({ date: "2026-11-23" }), null);
});

test("place guidance accepts only a complete trip/place pair and never falls back to quick navigation", () => {
  const tripId = "11000000-0000-4000-8000-000000000001";
  const placeId = "11000000-0000-4000-8000-000000000002";
  assert.deepEqual(parseNavigationEntry({ tripId, placeId }), { kind: "place", tripId, placeId });
  assert.equal(parseNavigationEntry({ placeId }), null);
  assert.equal(parseNavigationEntry({ tripId, placeId: "invalid" }), null);
  assert.equal(parseNavigationEntry({ tripId, placeId: [placeId] }), null);
  assert.equal(parseNavigationEntry({ tripId, placeId, date: "2026-11-29" }), null);
});
test("FLOW-01 trip request keeps saved order including repeated place IDs", () => {
  const id = "11000000-0000-4000-8000-000000000001";
  const entry = { kind: "trip" as const, tripId: id, date: "2026-11-23" };
  const target = buildTripTarget(entry, { stops: [{ placeId: id, latitude: 16, longitude: 108 }, { placeId: id, latitude: 16, longitude: 108 }] }, "TWO_WHEELER");
  assert.deepEqual(target?.trip?.expectedPlaceIds, [id, id]);
  assert.equal(target?.vehicle, "TWO_WHEELER");
  assert.equal(target?.trip?.nextStopIndex, 0);
});
test("FLOW-05 missing saved coordinates and oversized days cannot start a route", () => {
  const entry = { kind: "trip" as const, tripId: "11000000-0000-4000-8000-000000000001", date: "2026-11-23" };
  const missing = { placeId: entry.tripId, latitude: null, longitude: null };
  assert.equal(buildTripTarget(entry, { stops: [missing] }, "DRIVE"), null);
  const valid = { ...missing, latitude: 16, longitude: 108 };
  assert.equal(buildTripTarget(entry, { stops: Array.from({ length: 25 }, () => valid) }, "DRIVE"), null);
});

test("daily navigation starts at live GPS and keeps only the saved return leg", () => {
  const id = "11000000-0000-4000-8000-000000000001";
  const entry = { kind: "trip" as const, tripId: id, date: "2026-11-29" };
  const stop = { placeId: id, latitude: 16, longitude: 108 };
  const settings = { origin: { latitude: 16.001, longitude: 108 }, returnToStart: true };
  assert.equal(buildTripTarget(entry, { stops: [stop], settings }, "DRIVE")?.trip?.includeDayOrigin, undefined);
  assert.equal(buildTripTarget(entry, { stops: Array.from({ length: 22 }, () => stop), settings }, "DRIVE")?.trip?.expectedPlaceIds.length, 22);
  assert.ok(buildTripTarget(entry, { stops: Array.from({ length: 23 }, () => stop), settings }, "DRIVE"));
  assert.equal(buildTripTarget(entry, { stops: Array.from({ length: 24 }, () => stop), settings }, "DRIVE"), null);
  assert.ok(buildTripTarget(entry, { stops: [stop], settings: { ...settings, returnToStart: false, origin: { latitude: null, longitude: null } } }, "DRIVE"));
  assert.equal(buildTripTarget(entry, { stops: [stop, stop], settings }, "DRIVE", 1)?.trip?.nextStopIndex, 1);
  assert.equal(buildTripTarget(entry, { stops: [stop], settings }, "DRIVE", 1)?.trip?.nextStopIndex, 1);
  assert.equal(buildTripTarget(entry, { stops: [stop] }, "DRIVE", 1), null);
});

test("daily entry opens exactly the selected trip and date, and incomplete params cannot become quick navigation", () => {
  const pushed: unknown[] = [];
  const load = tripModuleLoader({
    "react/jsx-runtime": { jsx: (type: unknown, props: Record<string, unknown>) => ({ type, props }) },
    "react-native": { Platform: { OS: "android" } },
    "expo-router": { router: { push: (value: unknown) => pushed.push(value) } },
    "@/components/ui/app-button": { AppButton: "Button" },
    "@/store/use-auth-store": { useAuthStore: () => true },
    "../navigation-config": { NAVIGATION_ENABLED: true },
  });
  const { NavigationEntryButton } = load<typeof import("../src/features/navigation/components/navigation-entry-button.tsx")>("src/features/navigation/components/navigation-entry-button.tsx");
  const tripId = "11000000-0000-4000-8000-000000000001", date = "2026-11-29";
  const button = NavigationEntryButton({ tripId, date }); assert.ok(button);
  button.props.onPress();
  assert.deepEqual(JSON.parse(JSON.stringify(pushed)), [{ pathname: "/navigation", params: { tripId, date } }]);
  assert.equal(NavigationEntryButton({ tripId })?.props.disabled, true);
});
