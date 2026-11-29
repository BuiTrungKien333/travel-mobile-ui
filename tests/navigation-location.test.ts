import assert from "node:assert/strict";
import { test } from "node:test";
import { readNavigationFix, locateOnLeg } from "../src/features/navigation/utils/navigation-location.ts";
import { navigationFixture } from "./helpers/navigation-fixture.ts";
const now = 1_000_000;
const sample = (changes = {}) => ({ timestamp: now, coords: { latitude: 16.001, longitude: 108, accuracy: 8, speed: 10, heading: 90, ...changes } });

test("GPS-03/04 converts valid speed and rejects stale, inaccurate and impossible locations", () => {
  assert.equal(readNavigationFix(sample(), now)?.speedKmh, 36);
  for (const fix of [sample({ accuracy: 31 }), sample({ latitude: NaN }), { ...sample(), timestamp: now - 15_001 }, { ...sample(), timestamp: now + 2_001 }])
    assert.equal(readNavigationFix(fix, now), null);
  for (const speed of [-1, null, NaN, Infinity])
    assert.equal(readNavigationFix(sample({ speed }), now)?.speedKmh, null);
  assert.equal(readNavigationFix(sample({ speed: 0, heading: 90 }), now)?.heading, null);
});

test("GPS-01 projects progress along geometry without using a straight route between stops", () => {
  const fix = readNavigationFix(sample(), now);
  assert.ok(fix);
  const located = locateOnLeg(navigationFixture().data.legs[0], fix);
  assert.ok(located);
  assert.ok(Math.abs(located.alongMeters - 111) < 3);
  assert.ok(located.distanceFromRoute < 1);
});

test("GPS-05 refuses off-route and ambiguous parallel/crossing geometry", () => {
  const fix = readNavigationFix(sample(), now);
  assert.ok(fix);
  const leg = navigationFixture().data.legs[0];
  assert.equal(locateOnLeg(leg, { ...fix, longitude: 108.01 }), null);
  const parallel = { ...leg, geometry: [
    { latitude: 16, longitude: 108 }, { latitude: 16.002, longitude: 108 },
    { latitude: 16.002, longitude: 108.0001 }, { latitude: 16, longitude: 108.0001 },
  ] };
  assert.equal(locateOnLeg(parallel, { ...fix, longitude: 108.00005 }), null);
});
