import assert from "node:assert/strict";
import { test } from "node:test";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";
import { navigationFixture } from "./helpers/navigation-fixture.ts";
import { safetyFixture } from "./helpers/navigation-safety-fixture.ts";
const { navigationEnvelopeSchema, navigationRequestSchema } = tripModuleLoader()<typeof import("../src/features/navigation/types/navigation-contract.ts")>("src/features/navigation/types/navigation-contract.ts");

test("day origin can only precede the first saved stop and progress cannot exceed the day", () => {
  const trip = { tripId: "11000000-0000-4000-8000-000000000001", date: "2026-11-29", nextStopIndex: 0,
    expectedPlaceIds: ["11000000-0000-4000-8000-000000000002"], includeDayOrigin: true };
  const request = { origin: { latitude: 16, longitude: 108 }, vehicle: "DRIVE", trip };
  assert.equal(navigationRequestSchema.safeParse(request).success, true);
  assert.equal(navigationRequestSchema.safeParse({ ...request, trip: { ...trip, nextStopIndex: 1 } }).success, false);
  assert.equal(navigationRequestSchema.safeParse({ ...request, trip: { ...trip, nextStopIndex: 1, includeDayOrigin: false } }).success, true);
  assert.equal(navigationRequestSchema.safeParse({ ...request, trip: { ...trip, nextStopIndex: 2, includeDayOrigin: false } }).success, false);
});

test("S4 safety boundary accepts scoped source evidence but rejects bad binding/expiry/geometry bounds", () => {
  const fixture = safetyFixture();
  const accepted = navigationEnvelopeSchema.parse({ success: true, data: fixture });
  assert.equal(accepted.data.safety?.events.length, 1);
  for (const defect of ["binding", "bounds", "expiry", "source", "limit"]) {
    const route = safetyFixture();
    if (defect === "binding") route.safety.routeId = "11000000-0000-4000-8000-000000000099";
    if (defect === "bounds") route.safety.events[0].atMeters = 10000;
    if (defect === "expiry") route.safety.speedZones[0].validUntil = "2026-11-22T00:00:00Z";
    if (defect === "source") route.safety.speedZones[0].source.url = "javascript:alert(1)";
    if (defect === "limit") route.safety.speedZones[0].limitKmh = 0;
    assert.equal(navigationEnvelopeSchema.safeParse({ success: true, data: route }).success, false, defect);
  }
});

test("S2 contract accepts S1 geometry, nullable detail maneuvers and unknown alert data", () => {
  const fixture = navigationFixture();
  assert.equal(navigationEnvelopeSchema.safeParse(fixture).success, true);
  const detail = { ...fixture.data.legs[0].steps[0], maneuver: null };
  const altered = { ...fixture, data: { ...fixture.data, legs: [{ ...fixture.data.legs[0], steps: [detail, ...fixture.data.legs[0].steps.slice(1)] }] } };
  assert.equal(navigationEnvelopeSchema.safeParse(altered).success, true);
});

test("S2 contract rejects bad coordinates, metrics, indexes and invented alert availability", () => {
  for (const defect of ["vehicle", "coordinate", "metric", "index", "leg-count", "availability", "total", "maneuver", "destination"]) {
    const fixture = navigationFixture();
    switch (defect) {
      case "vehicle": fixture.data.vehicle = "BICYCLE"; break;
      case "coordinate": fixture.data.legs[0].geometry[0].latitude = NaN; break;
      case "metric": fixture.data.distanceMeters = -1; break;
      case "index": fixture.data.legs[0].steps[1].toIndex = 500; break;
      case "leg-count": fixture.data.legs = []; break;
      case "availability": fixture.data.dataAvailability.speedLimits = "VERIFIED"; break;
      case "total": fixture.data.durationSeconds = 999; break;
      case "maneuver": fixture.data.legs[0].steps[1].maneuver.type = "InventedTurn"; break;
      case "destination": fixture.data.legs[0].steps.pop(); break;
    }
    assert.equal(navigationEnvelopeSchema.safeParse(fixture).success, false, defect);
  }
});

test("S2 contract keeps repeated waypoints and visit identities", () => {
  const fixture = navigationFixture();
  fixture.data.waypoints.push({ ...fixture.data.waypoints[0] });
  fixture.data.legs.push({ ...fixture.data.legs[0], geometry: [...fixture.data.legs[0].geometry].reverse() });
  fixture.data.distanceMeters *= 2; fixture.data.durationSeconds *= 2;
  const parsed = navigationEnvelopeSchema.safeParse(fixture);
  assert.equal(parsed.success, true);
});

test("provider detail distances can differ by less than half a percent while route totals remain authoritative", () => {
  const fixture = navigationFixture();
  const leg = fixture.data.legs[0];
  leg.distanceMeters = 64857; fixture.data.distanceMeters = 64857;
  leg.steps[0].distanceMeters = 32000; leg.steps[1].distanceMeters = 32779;
  assert.equal(navigationEnvelopeSchema.safeParse(fixture).success, true);
  leg.steps[1].distanceMeters = 32400;
  assert.equal(navigationEnvelopeSchema.safeParse(fixture).success, false);
});
