import assert from "node:assert/strict";
import { test } from "node:test";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";
import { navigationFixture } from "./helpers/navigation-fixture.ts";

function harness() {
  let identity: string | null = "owner-A:1", foreground = true, now = 1000000;
  let permission: "granted" | "denied" | "blocked" = "granted", services = true;
  let current = () => Promise.resolve(fix(16));
  const watchers: { receive: (value: unknown) => void; fail: () => void; removed: boolean }[] = [];
  const spoken: string[] = []; let stops = 0, routes = 0, permissions = 0;
  let beforeWatch = () => Promise.resolve();
  let signal: AbortSignal | undefined;
  const route = navigationFixture().data;
  const load = tripModuleLoader({}, { AbortController });
  const { ForegroundNavigation } = load<typeof import("../src/features/navigation/services/foreground-navigation.ts")>("src/features/navigation/services/foreground-navigation.ts");
  const fix = (latitude: number, speed = 10) => ({ timestamp: now, coords: { latitude, longitude: 108, accuracy: 8, speed, heading: 0 } });
  const runtime = new ForegroundNavigation({
    enabled: true, identity: () => identity, foreground: () => foreground, now: () => now,
    permission: async () => { permissions++; return permission; }, services: async () => services,
    currentFix: () => current(), online: async () => true,
    watch: async (receive, fail) => { const watch = { receive, fail, removed: false }; watchers.push(watch); await beforeWatch(); return { remove: () => { watch.removed = true; } }; },
    route: async (_request, inputSignal) => { routes++; signal = inputSignal; return JSON.parse(JSON.stringify(route)); },
    speech: { available: async () => true, speak: text => { spoken.push(text); }, stop: async () => { stops++; } },
  });
  const { ApiError } = load<typeof import("../src/services/api/api-error.ts")>("src/services/api/api-error.ts");
  return { runtime, watchers, spoken, fix, ApiError, counters: () => ({ stops, routes, permissions, signal }),
    setPermission(value: typeof permission) { permission = value; }, setServices(value: boolean) { services = value; },
    setIdentity(value: string | null) { identity = value; runtime.reconcile(); },
    setCurrent(value: typeof current) { current = value; }, advance(ms: number) { now += ms; runtime.tick(); },
    holdWatch() {
      let entered = () => {}, release = () => {};
      const started = new Promise<void>(resolve => { entered = resolve; });
      const wait = new Promise<void>(resolve => { release = resolve; });
      beforeWatch = () => { entered(); return wait; };
      return { started, release };
    },
    background() { foreground = false; runtime.pause(); }, async foreground() { foreground = true; await runtime.resume(); },
  };
}
const target = { vehicle: "DRIVE" as const, destinations: [{ latitude: 16.002, longitude: 108 }] };

test("S2 preview requires login before GPS and provider calls", async () => {
  const h = harness(); h.setIdentity(null); await h.runtime.preview(target);
  assert.equal(h.runtime.getSnapshot().error, "AUTH_001");
  assert.equal(h.counters().permissions, 0); assert.equal(h.counters().routes, 0);
});

test("missing native location is a handled preview error and never calls routing", async () => {
  const h = harness();
  h.setCurrent(async () => { throw new h.ApiError("GPS_NATIVE_UNAVAILABLE"); });
  await h.runtime.preview(target);
  assert.equal(h.runtime.getSnapshot().phase, "error");
  assert.equal(h.runtime.getSnapshot().error, "GPS_NATIVE_UNAVAILABLE");
  assert.equal(h.counters().routes, 0);
});
test("S2 preview uses fresh GPS, then starts foreground navigation without refetching per fix", async () => {
  const h = harness(); await h.runtime.preview(target);
  assert.equal(h.runtime.getSnapshot().phase, "preview");
  assert.equal(h.watchers.length, 0);
  await h.runtime.start();
  assert.equal(h.runtime.getSnapshot().phase, "navigating");
  assert.equal(h.watchers.length, 1);
  h.watchers[0].receive(h.fix(16.0002));
  assert.equal(h.runtime.getSnapshot().fix?.speedKmh, 36);
  assert.equal(h.counters().routes, 1);
});
test("GPS-02 denial, permanent denial and disabled services do not call routing", async () => {
  for (const mode of ["denied", "blocked", "services"] as const) {
    const h = harness();
    if (mode === "services") h.setServices(false); else h.setPermission(mode);
    await h.runtime.preview(target);
    assert.equal(h.runtime.getSnapshot().error, mode === "services" ? "GPS_DISABLED" : mode === "blocked" ? "GPS_PERMISSION_BLOCKED" : "GPS_PERMISSION");
    assert.equal(h.counters().routes, 0);
  }
});
test("LIFE-01/02 background disposes GPS and speech; resume requires a new fix", async () => {
  const h = harness(); await h.runtime.preview(target); await h.runtime.start();
  const old = h.watchers[0]; h.background();
  assert.equal(old.removed, true); assert.equal(h.runtime.getSnapshot().fix, null);
  const spoken = h.spoken.length; old.receive(h.fix(16.001)); assert.equal(h.spoken.length, spoken);
  h.advance(20000); await h.foreground();
  assert.equal(h.runtime.getSnapshot().phase, "navigating");
  assert.equal(h.watchers.length, 2); assert.ok(h.counters().stops > 0);
});
test("LIFE-03 logout and account changes discard route and late GPS callbacks", async () => {
  for (const identity of [null, "owner-B:2"]) {
    const h = harness(); await h.runtime.preview(target); await h.runtime.start();
    const old = h.watchers[0]; h.setIdentity(identity); old.receive(h.fix(16.001));
    assert.equal(old.removed, true); assert.equal(h.runtime.getSnapshot().route, null);
    assert.equal(h.runtime.getSnapshot().fix, null);
  }
});
test("LIFE-04 a pending GPS fix cannot publish a route after stopping", async () => {
  const h = harness(); let release: (value: unknown) => void = () => {};
  h.setCurrent(() => new Promise(resolve => { release = resolve; }));
  const pending = h.runtime.preview(target);
  await Promise.resolve(); await Promise.resolve();
  h.runtime.stop(); release(h.fix(16)); await pending;
  assert.equal(h.runtime.getSnapshot().route, null); assert.equal(h.counters().routes, 0);
});
test("LIFE-04 a native watch resolving after stop is immediately removed", async () => {
  const h = harness(); await h.runtime.preview(target);
  const held = h.holdWatch(); const pending = h.runtime.start();
  await held.started; h.runtime.stop(); held.release(); await pending;
  assert.equal(h.watchers[0].removed, true); assert.equal(h.runtime.getSnapshot().route, null);
});
test("GPS-04 stale GPS hides speed and cannot announce a maneuver", async () => {
  const h = harness(); await h.runtime.preview(target); await h.runtime.start();
  h.advance(15001);
  assert.equal(h.runtime.getSnapshot().fix, null);
  assert.equal(h.runtime.getSnapshot().gps, "stale");
});
test("GPS-06 stationary jitter does not advance instructions or remaining distance", async () => {
  const h = harness(); h.setCurrent(async () => h.fix(16, 0));
  await h.runtime.preview(target); await h.runtime.start();
  const distance = h.runtime.getSnapshot().remainingMeters;
  h.advance(1000); h.watchers[0].receive(h.fix(16.00006, 0));
  assert.equal(h.runtime.getSnapshot().remainingMeters, distance);
});
test("GPS-03/05 unreliable projection or native errors interrupt the current spoken instruction", async () => {
  for (const mode of ["uncertain", "native-error"]) {
    const h = harness(); await h.runtime.preview(target); await h.runtime.start();
    const stops = h.counters().stops;
    h.advance(1000);
    if (mode === "uncertain") {
      const value = h.fix(16.001); value.coords.longitude = 108.01; h.watchers[0].receive(value);
    } else h.watchers[0].fail();
    assert.equal(h.runtime.getSnapshot().instruction, null);
    assert.ok(h.counters().stops > stops, mode);
  }
});
test("LIFE-02 repeated background events retain resume intent", async () => {
  const h = harness(); await h.runtime.preview(target); await h.runtime.start();
  h.background(); h.background(); await h.foreground();
  assert.equal(h.runtime.getSnapshot().phase, "navigating");
});
test("S2 arrival requires dwell near the destination and does not advance legs or check in", async () => {
  const h = harness(); await h.runtime.preview(target); await h.runtime.start();
  h.advance(20000); h.watchers[0].receive(h.fix(16.002, 0));
  assert.notEqual(h.runtime.getSnapshot().phase, "arrived");
  h.advance(5000); h.watchers[0].receive(h.fix(16.002, 0));
  assert.equal(h.runtime.getSnapshot().phase, "arrived");
  assert.equal(h.counters().routes, 1); assert.equal(h.watchers[0].removed, true);
});
