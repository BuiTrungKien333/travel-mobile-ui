import assert from "node:assert/strict";
import { test } from "node:test";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";
import { navigationFixture } from "./helpers/navigation-fixture.ts";
import type { NavigationView } from "../src/features/navigation/services/foreground-navigation.ts";
const load = tripModuleLoader();
const presentation = () => load<typeof import("../src/features/navigation/utils/navigation-presentation.ts")>("src/features/navigation/utils/navigation-presentation.ts");
const view = (patch: Partial<NavigationView> = {}): NavigationView => ({ phase: "navigating", identity: "test", route: navigationFixture().data as NavigationView["route"],
  fix: { timestamp: Date.now(), latitude: 16, longitude: 108, accuracy: 5, speedKmh: 0, heading: 0 }, gps: "ready", voice: "ready",
  error: null, instruction: "Rẽ phải", remainingMeters: 110, legIndex: 0, reroute: "idle", rerouteError: null, canRetryReroute: false,
  advancing: false, safety: { speedLimit: null, overspeed: false, events: [] }, ...patch });
test("navigation speed badge hides absent, invalid, uncertain and stale speed while preserving stationary zero", () => {
  const { visibleNavigationSpeed } = presentation();
  assert.equal(visibleNavigationSpeed(view()), 0);
  const fix = view().fix; assert.ok(fix);
  for (const speedKmh of [null, NaN, Infinity, -1]) assert.equal(visibleNavigationSpeed(view({ fix: { ...fix, speedKmh } })), null);
  for (const gps of ["waiting", "weak", "stale", "uncertain"] as const) assert.equal(visibleNavigationSpeed(view({ gps })), null);
  assert.equal(visibleNavigationSpeed(view({ phase: "paused" })), null);
  assert.equal(visibleNavigationSpeed(view({ fix: null })), null);
});
test("navigation summary describes the next destination and does not invent a position for preview", () => {
  const { navigationSummary } = presentation();
  const base = view(); const route = base.route; assert.ok(route);
  const summary = navigationSummary(view({ route: { ...route, legs: [...route.legs, ...route.legs] } }));
  assert.equal(summary?.meters, 110); assert.equal(summary?.seconds, 30);
  assert.equal(navigationSummary(view({ phase: "preview", remainingMeters: null }))?.meters, 220);
  assert.equal(navigationSummary(view({ route: null })), null);
});
test("map styles are distinct and offline packs always keep their downloaded streets style", () => {
  const { navigationStyleURL } = presentation();
  assert.equal(new Set(["default", "satellite", "terrain"].map(type => navigationStyleURL(type as "default" | "satellite" | "terrain", false, false))).size, 3);
  assert.match(navigationStyleURL("default", true, false), /dark-v11$/);
  for (const type of ["default", "satellite", "terrain"] as const) assert.equal(navigationStyleURL(type, true, true), "mapbox://styles/mapbox/streets-v12");
});
