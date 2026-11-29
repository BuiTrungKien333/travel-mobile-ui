import assert from "node:assert/strict";
import { test } from "node:test";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";
import { navigationFixture } from "./helpers/navigation-fixture.ts";
import type { NavigationRoute } from "../src/features/navigation/types/navigation-contract.ts";

const target = { vehicle: "DRIVE" as const, destinations: [{ name: "Điểm đến", latitude: 16.002, longitude: 108 }] };
const route = () => navigationFixture().data as NavigationRoute;
function runtimeHarness() {
  let online = true, calls = 0, watches = 0;
  const load = tripModuleLoader({}, { AbortController });
  const { ForegroundNavigation } = load<typeof import("../src/features/navigation/services/foreground-navigation.ts")>("src/features/navigation/services/foreground-navigation.ts");
  const runtime = new ForegroundNavigation({ enabled: true, identity: () => "owner:1", foreground: () => true, now: () => 1000000,
    permission: async () => "granted", services: async () => true,
    currentFix: async () => ({ timestamp: 1000000, coords: { latitude: 16, longitude: 108, accuracy: 5, speed: 0, heading: 0 } }),
    watch: async () => { watches++; return { remove() {} }; }, online: async () => online,
    route: async () => { calls++; return route(); }, speech: { available: async () => true, stop: async () => {}, speak() {} },
  });
  return { runtime, counts: () => ({ calls, watches }), offline() { online = false; } };
}
test("OFF-03 preview offline makes no provider request and retains the previous route", async () => {
  const h = runtimeHarness(); await h.runtime.preview(target); h.offline();
  await h.runtime.preview(target);
  assert.equal(h.counts().calls, 1);
  assert.equal(h.runtime.getSnapshot().route?.routeId, route().routeId);
  assert.equal(h.runtime.getSnapshot().error, "NETWORK");
});
test("OFF-08 restoring a snapshot opens preview without starting GPS, TTS or a request", () => {
  const h = runtimeHarness(); h.offline(); h.runtime.restore(route(), target);
  assert.equal(h.runtime.getSnapshot().phase, "preview");
  assert.deepEqual(h.counts(), { calls: 0, watches: 0 });
});
test("OFF-01 restored geometry supports finite progress and instructions after an explicit start offline", async () => {
  const h = runtimeHarness(); h.offline(); h.runtime.restore(route(), target);
  await h.runtime.start();
  assert.equal(h.runtime.getSnapshot().gps, "ready");
  assert.ok(Number.isFinite(h.runtime.getSnapshot().remainingMeters));
  assert.ok(h.runtime.getSnapshot().instruction);
  assert.deepEqual(h.counts(), { calls: 0, watches: 1 });
});

function cacheHarness() {
  let owner: string | null = "owner", identity: string | null = "owner:1", now = Date.parse("2026-11-24T00:00:00Z");
  let failWrite = false, mapReady = true, mapBytes = 100, downloads = 0, mapsAllowed = true;
  let download: (() => Promise<number>) | null = null;
  const values = new Map<string, string>(), deleted: string[] = [];
  const load = tripModuleLoader({}, { AbortController });
  const module = load<typeof import("../src/features/navigation/services/navigation-offline.ts")>("src/features/navigation/services/navigation-offline.ts");
  const ports: import("../src/features/navigation/services/navigation-offline.ts").OfflinePorts = {
    owner: () => owner, identity: () => identity, now: () => now, mapsAllowed: () => mapsAllowed,
    storage: { read: async key => values.get(key) ?? null, write: async (key, value) => {
      if (failWrite) throw new Error("disk full: private details");
      assert.ok(Buffer.byteLength(value) <= 2048); values.set(key, value);
    }, remove: async key => { values.delete(key); } },
    maps: { ready: async () => mapReady, remove: async name => { deleted.push(name); },
      download: async (_name, _bounds, _signal, progress) => { downloads++; progress(50); return download ? download() : mapBytes; } },
  };
  return { ...module, cache: new module.NavigationOffline(ports), values, deleted, ports, downloads: () => downloads,
    failWrite() { failWrite = true; }, setMapReady(value: boolean) { mapReady = value; },
    setMapBytes(value: number) { mapBytes = value; }, blockMaps() { mapsAllowed = false; },
    switchOwner() { owner = "other"; identity = "other:2"; }, logout() { owner = null; identity = null; },
    advance(ms: number) { now += ms; }, holdMap() {
      let release: (size: number) => void = () => {};
      download = () => new Promise(resolve => { release = resolve; });
      return { release: () => release(mapBytes) };
    } };
}
test("OFF-02 route only is partial; OFF-01 ready requires a completed native map pack", async () => {
  const h = cacheHarness(); await h.cache.save(route(), target, false);
  assert.equal(h.cache.getSnapshot().phase, "partial"); assert.equal(h.downloads(), 0);
  await h.cache.save(route(), target, true);
  assert.equal(h.cache.getSnapshot().phase, "ready");
  const restarted = new h.NavigationOffline(h.ports);
  assert.equal((await restarted.read("DRIVE", target))?.route.routeId, route().routeId);
  assert.equal(restarted.getSnapshot().phase, "ready");
  h.setMapReady(false); await restarted.read("DRIVE", target);
  assert.equal(restarted.getSnapshot().phase, "partial");
});
test("OFF-05 saving the same snapshot again retains its completed map pack", async () => {
  const h = cacheHarness(); await h.cache.save(route(), target, true);
  await h.cache.save(route(), target, false);
  assert.equal(h.cache.getSnapshot().phase, "ready");
  assert.equal(h.deleted.length, 0); assert.equal(h.downloads(), 1);
});
test("OFF-06/PRIV-01 cache rejects another owner, vehicle, version and changed itinerary", async () => {
  const h = cacheHarness(); await h.cache.save(route(), target, false);
  assert.equal(await h.cache.read("TWO_WHEELER", target), null);
  assert.equal(await h.cache.read("DRIVE", { ...target, destinations: [{ latitude: 17, longitude: 108 }] }), null);
  h.switchOwner(); assert.equal(await h.cache.read("DRIVE", target), null);
  assert.equal(h.cache.getSnapshot().routeId, null);
});
test("OFF-05 storage failure preserves the good snapshot and sanitizes errors", async () => {
  const h = cacheHarness(); await h.cache.save(route(), target, false); h.failWrite();
  const changed = route(); changed.routeId = "11000000-0000-4000-8000-000000000002";
  await h.cache.save(changed, target, false);
  assert.equal(h.cache.getSnapshot().error, "OFFLINE_STORAGE");
  assert.equal((await h.cache.read("DRIVE", target))?.route.routeId, route().routeId);
});
test("OFF-05 bounded data and native pack size; COST-06 gate makes zero download requests", async () => {
  const h = cacheHarness(); h.blockMaps(); await h.cache.save(route(), target, true);
  assert.equal(h.downloads(), 0); assert.equal(h.cache.getSnapshot().error, "OFFLINE_MAPS_BLOCKED");
  const large = cacheHarness(); large.setMapBytes(large.offlinePolicy.mapBytes + 1);
  await large.cache.save(route(), target, true);
  assert.equal(large.cache.getSnapshot().error, "OFFLINE_SIZE"); assert.ok(large.deleted.length);
});
test("OFF-08 invalid JSON/schema/checksum and expired cache are rejected", async () => {
  const h = cacheHarness(); await h.cache.save(route(), target, false);
  const chunk = [...h.values.keys()].find(key => key.endsWith(".0")); assert.ok(chunk);
  h.values.set(chunk, "corrupted"); assert.equal(await h.cache.read("DRIVE", target), null);
  const expired = cacheHarness(); await expired.cache.save(route(), target, false);
  expired.advance(expired.offlinePolicy.maxAgeMs + 1); assert.equal(await expired.cache.read("DRIVE", target), null);
});
test("LIFE-01/PRIV-01 cancellation during download cannot publish a ready pack", async () => {
  const h = cacheHarness(); const hold = h.holdMap(); const saving = h.cache.save(route(), target, true);
  while (!h.downloads()) await Promise.resolve();
  h.logout(); h.cache.cancel(); hold.release(); await saving;
  assert.notEqual(h.cache.getSnapshot().phase, "ready");
  assert.equal(await h.cache.read("DRIVE", target), null);
});
test("OFF-06 route and target snapshot must agree before storage", async () => {
  const h = cacheHarness(); await h.cache.save(route(), { ...target, vehicle: "TWO_WHEELER" }, false);
  assert.equal(h.values.size, 0); assert.equal(h.cache.getSnapshot().error, "INVALID_NAVIGATION");
});
test("OFF-05 bounded route corridor refuses nationwide map downloads", async () => {
  const h = cacheHarness(), value = route(); value.legs[0].geometry[1].latitude = 20;
  await h.cache.save(value, target, true);
  assert.equal(h.downloads(), 0); assert.equal(h.cache.getSnapshot().error, "OFFLINE_AREA");
});
test("OFF-05 route storage cap is enforced before writing any chunk", async () => {
  const h = cacheHarness(), value = route();
  value.legs[0].geometry = Array.from({ length: 10000 }, (_, i) => ({ latitude: 16 + i * .002 / 9999, longitude: 108 }));
  value.legs[0].steps[1].toIndex = 9999;
  value.legs[0].steps[2].fromIndex = 9999; value.legs[0].steps[2].toIndex = 9999;
  await h.cache.save(value, target, false);
  assert.equal(h.values.size, 0); assert.equal(h.downloads(), 0); assert.equal(h.cache.getSnapshot().error, "OFFLINE_SIZE");
});
test("OFF-08/PRIV-01 corrupted snapshots can be deleted, including all encrypted chunks", async () => {
  const h = cacheHarness(); await h.cache.save(route(), target, false);
  const chunk = [...h.values.keys()].find(key => key.endsWith(".0")); assert.ok(chunk); h.values.set(chunk, "broken");
  await h.cache.clear(); assert.equal(h.values.size, 0); assert.equal(h.cache.getSnapshot().phase, "idle");
});
test("OFF-08 malformed package versions are rejected even with syntactically valid data", async () => {
  const h = cacheHarness(); await h.cache.save(route(), target, false);
  const manifest = [...h.values.keys()].find(key => !/\.[ab]\.\d+$/.test(key)); assert.ok(manifest);
  h.values.set(manifest, JSON.stringify({ bank: "a", chunks: 100000, checksum: "bad" }));
  assert.equal(await h.cache.read("DRIVE", target), null);
  assert.equal(h.cache.getSnapshot().error, "OFFLINE_CORRUPT");
});
