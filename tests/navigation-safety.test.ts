import assert from "node:assert/strict";
import { test } from "node:test";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";
import { safetyFixture } from "./helpers/navigation-safety-fixture.ts";
const load = tripModuleLoader();
const { evaluateNavigationSafety } = load<typeof import("../src/features/navigation/utils/navigation-safety.ts")>("src/features/navigation/utils/navigation-safety.ts");
const { projectOnLeg, geometryDistances, distanceMeters } = load<typeof import("../src/features/navigation/utils/navigation-location.ts")>("src/features/navigation/utils/navigation-location.ts");
const now = Date.parse("2026-11-23T12:00:00Z");
function evaluate(meters = 100, speedKmh: number | null = 36, change: (route: ReturnType<typeof safetyFixture>) => void = () => {}) {
  const route = safetyFixture(); route.vehicle = "TWO_WHEELER"; change(route);
  return evaluateNavigationSafety(route as import("../src/features/navigation/types/navigation-contract.ts").NavigationRoute, 0,
    { alongMeters: meters, distanceFromRoute: 0 }, { timestamp: now, latitude: 16.001, longitude: 108, accuracy: 5, speedKmh, heading: 0 }, now);
}
test("SPEED-01/02/03 compare raw km/h, red only strictly above the verified current limit", () => {
  assert.equal(evaluate(100, 36).overspeed, false);
  assert.equal(evaluate(100, 40).overspeed, false);
  assert.equal(evaluate(100, 40.01).overspeed, true);
  assert.equal(evaluate(100, 39.99).overspeed, false);
});
test("SPEED-05 distinct motorbike/car limits and vehicle mismatch never carry over", () => {
  assert.equal(evaluate(100, 50).overspeed, true);
  const car = evaluate(100, 50, route => { route.vehicle = "DRIVE"; route.safety.speedZones[0].vehicle = "DRIVE"; route.safety.speedZones[0].limitKmh = 60; });
  assert.equal(car.speedLimit?.limitKmh, 60); assert.equal(car.overspeed, false);
  assert.equal(evaluate(100, 50, route => { route.vehicle = "DRIVE"; }).speedLimit, null);
});
test("SPEED-06/07 GPS uncertainty does not apply early, expire late or imply unlimited speed", () => {
  for (const at of [40, 50, 53, 177, 180, 190]) assert.equal(evaluate(at, 50).speedLimit, null, String(at));
  assert.equal(evaluate(56, 50).speedLimit?.limitKmh, 40);
  assert.equal(evaluate(174, 50).speedLimit?.limitKmh, 40);
});
test("SPEED-04/08/09/10 unknown, expired, future, conflicting or old-route data stays unknown", () => {
  for (const change of [
    (route: ReturnType<typeof safetyFixture>) => { route.safety.speedZones = []; },
    (route: ReturnType<typeof safetyFixture>) => { route.safety.speedZones[0].validUntil = "2026-11-23T01:00:00Z"; },
    (route: ReturnType<typeof safetyFixture>) => { route.safety.speedZones[0].validFrom = "2026-11-23T13:00:00Z"; },
    (route: ReturnType<typeof safetyFixture>) => { route.safety.routeId = "11000000-0000-4000-8000-000000000099"; },
    (route: ReturnType<typeof safetyFixture>) => { route.safety.speedZones.push({ ...route.safety.speedZones[0], id: "conflict", limitKmh: 30 }); },
  ]) { const result = evaluate(100, 50, change); assert.equal(result.speedLimit, null); assert.equal(result.overspeed, false); }
});
test("EVENT-01 five event categories retain Vietnamese copy and approximate along-route distance", () => {
  for (const [type, label] of [["SPEED_LIMIT", "Giới hạn tốc độ"], ["SPEED_CAMERA", "Camera tốc độ"], ["RED_LIGHT_CAMERA", "Camera đèn đỏ"], ["OBSTACLE", "Vật cản"], ["ROADWORKS", "Đường đang sửa"]]) {
    const result = evaluate(100, 36, route => { route.safety.events[0].type = type; route.safety.events[0].limitKmh = type === "SPEED_LIMIT" ? 40 : null; });
    assert.equal(result.events.length, 1); assert.match(result.events[0].text, new RegExp(label));
    assert.match(result.events[0].text, /khoảng .* m/); assert.equal(result.events[0].distanceMeters, 60);
  }
});
test("EVENT-02/03/07 behind, wrong-leg/vehicle, expired and unresolved data is not active", () => {
  for (const change of [
    (route: ReturnType<typeof safetyFixture>) => { route.safety.events[0].atMeters = 90; },
    (route: ReturnType<typeof safetyFixture>) => { route.safety.events[0].legIndex = 1; },
    (route: ReturnType<typeof safetyFixture>) => { route.safety.events[0].vehicle = "DRIVE"; },
    (route: ReturnType<typeof safetyFixture>) => { route.safety.events[0].validUntil = "2026-11-23T01:00:00Z"; },
  ]) assert.equal(evaluate(100, 36, change).events.length, 0);
});
test("SPEED-09/EVENT-02 opposite heading, stale GPS and lateral uncertainty suppress all safety claims", () => {
  const route = safetyFixture(); route.vehicle = "TWO_WHEELER";
  for (const [heading, timestamp, lateral] of [[180, now, 0], [0, now - 16000, 0], [0, now, 20]]) {
    const result = evaluateNavigationSafety(route as import("../src/features/navigation/types/navigation-contract.ts").NavigationRoute, 0,
      { alongMeters: 100, distanceFromRoute: lateral }, { timestamp, latitude: 16.001, longitude: 108, accuracy: 5, speedKmh: 50, heading }, now);
    assert.equal(result.speedLimit, null); assert.equal(result.overspeed, false); assert.equal(result.events.length, 0);
  }
});
test("EVENT-04 distance follows a curved route rather than the straight line to the camera", () => {
  const route=safetyFixture(); route.vehicle='DRIVE';
  const geometry=[{latitude:16,longitude:108},{latitude:16.001,longitude:108},{latitude:16.001,longitude:108.001}];
  route.legs[0].geometry=geometry; route.safety.events[0].vehicle='DRIVE';
  const lengths=geometryDistances(geometry); route.safety.events[0].atMeters=lengths[2];
  const fix={latitude:16.0005,longitude:108,accuracy:5,heading:0,speedKmh:36,timestamp:now};
  const position=projectOnLeg({geometry},fix)?.nearest; assert.ok(position);
  const event=evaluateNavigationSafety(route as import('../src/features/navigation/types/navigation-contract.ts').NavigationRoute,0,position,fix,now).events[0];
  assert.equal(event.distanceMeters,lengths[2]-position.alongMeters);
  assert.ok(event.distanceMeters>distanceMeters(fix,geometry[2])+30);
});
