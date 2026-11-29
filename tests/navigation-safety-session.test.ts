import assert from "node:assert/strict";
import { test } from "node:test";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";
import { safetyFixture } from "./helpers/navigation-safety-fixture.ts";
import type { NavigationRoute } from "../src/features/navigation/types/navigation-contract.ts";
function harness(camera = true, voice = true) {
  let now = Date.parse("2026-11-23T12:00:00Z"), identity: string | null = "owner:1", foreground = true;
  let receive: (value: unknown) => void = () => {}, done: () => void = () => {}, vibrations = 0, cancels = 0;
  const spoken: string[] = [], route = safetyFixture(); route.vehicle = "TWO_WHEELER";
  if (!camera) route.safety.events = [];
  const fix = (latitude = 16.0007, speed = 10) => ({ timestamp: now, coords: { latitude, longitude: 108, accuracy: 5, speed, heading: 0 } });
  const { ForegroundNavigation } = tripModuleLoader({}, { AbortController })<typeof import("../src/features/navigation/services/foreground-navigation.ts")>("src/features/navigation/services/foreground-navigation.ts");
  const runtime = new ForegroundNavigation({ enabled: true, identity: () => identity, foreground: () => foreground, now: () => now,
    permission: async () => "granted", services: async () => true, currentFix: async () => fix(16), online: async () => true,
    watch: async callback => { receive = callback; return { remove() {} }; }, route: async () => route as NavigationRoute,
    speech: { available: async () => voice, stop: async () => {}, speak(text, _fail, complete) { spoken.push(text); done = complete ?? (() => {}); } },
    haptics: { alert() { vibrations++; }, cancel() { cancels++; } },
  });
  return { runtime, route, spoken, counters: () => ({ vibrations, cancels }), complete: () => done(),
    async start() { await runtime.preview({ vehicle: "TWO_WHEELER", destinations: [{ latitude: 16.002, longitude: 108 }] }); await runtime.start(); done(); spoken.length = 0; now += 6000; receive(fix()); },
    send(latitude = 16.0007, speed = 10) { now += 1000; receive(fix(latitude, speed)); },
    tick(ms: number) { now += ms; runtime.tick(); },
    advanceClock(ms: number) { now += ms; },
    background() { foreground = false; runtime.pause(); }, logout() { identity = null; runtime.reconcile(); },
  };
}
test("SPEED-02 raw overspeed changes state only, with zero extra speech/vibration calls", async () => {
  const h = harness(false); await h.start(); h.complete(); h.spoken.length = 0;
  const before = h.counters().vibrations;
  h.send(undefined, 40 / 3.6); assert.equal(h.runtime.getSnapshot().safety.overspeed, false);
  h.send(undefined, 40.01 / 3.6); assert.equal(h.runtime.getSnapshot().safety.overspeed, true);
  h.send(undefined, 39 / 3.6); assert.equal(h.runtime.getSnapshot().safety.overspeed, false);
  assert.equal(h.spoken.length, 0); assert.equal(h.counters().vibrations, before);
});
test("EVENT-05/06 turn wins, camera waits until speech ends and is never repeated on GPS jitter", async () => {
  const h = harness(); await h.start();
  assert.equal(h.spoken.length, 1); assert.match(h.spoken[0], /Rẽ|rẽ/);
  h.send(); assert.equal(h.spoken.length, 1); assert.equal(h.counters().vibrations, 0);
  h.complete(); h.send(); assert.equal(h.spoken.length, 2); assert.match(h.spoken[1], /Camera tốc độ/);
  h.complete(); for (let i=0;i<8;i++) h.send();
  assert.equal(h.spoken.filter(value => /Camera/.test(value)).length, 1); assert.equal(h.counters().vibrations, 1);
});
test("EVENT-08 missing Vietnamese voice preserves visual/haptic alert and vibration can be disabled", async () => {
  const h = harness(true, false); h.runtime.setVibrationEnabled(false); await h.start(); h.send();
  assert.equal(h.runtime.getSnapshot().voice, "unavailable"); assert.equal(h.runtime.getSnapshot().safety.events.length, 1);
  assert.equal(h.spoken.length, 0); assert.equal(h.counters().vibrations, 0);
});
test("EVENT-09 PRIV-01 stale GPS, background and logout discard safety and late speech callbacks", async () => {
  for (const action of ["stale", "background", "logout"]) {
    const h = harness(); await h.start();
    if (action === "stale") h.tick(15001); else if (action === "background") h.background(); else h.logout();
    assert.equal(h.runtime.getSnapshot().safety.speedLimit, null); assert.equal(h.runtime.getSnapshot().safety.events.length, 0);
    const before = h.spoken.length; h.complete(); h.send();
    if (action !== "stale") assert.equal(h.spoken.length, before);
    assert.ok(h.counters().cancels > 0);
  }
});
test("EVENT-07 expiration is reevaluated on tick without new GPS", async () => {
  const h = harness(); await h.start();
  h.route.safety.speedZones[0].validUntil = "2026-11-23T12:00:07Z";
  h.route.safety.events[0].validUntil = "2026-11-23T12:00:07Z";
  h.tick(1001); assert.equal(h.runtime.getSnapshot().safety.speedLimit, null); assert.equal(h.runtime.getSnapshot().safety.events.length, 0);
});
test("EVENT-01 each of five categories speaks and vibrates once, respecting mute independently", async () => {
  for (const type of ["SPEED_LIMIT", "SPEED_CAMERA", "RED_LIGHT_CAMERA", "OBSTACLE", "ROADWORKS"]) {
    const h = harness(); h.route.safety.events[0].type = type;
    h.route.safety.events[0].limitKmh = type === "SPEED_LIMIT" ? 40 : null;
    await h.start(); h.complete(); h.send();
    assert.equal(h.spoken.length, 2, type); assert.equal(h.counters().vibrations, 1, type);
    h.complete(); h.send(); assert.equal(h.spoken.length, 2, type);
  }
  const muted = harness(); muted.runtime.setVoiceEnabled(false); await muted.start(); muted.send();
  assert.equal(muted.spoken.length, 0); assert.equal(muted.counters().vibrations, 1);
});
test("EVENT-06/09 a pending camera is discarded after passing it, stop or vehicle change", async () => {
  for (const mode of ["passed", "stop", "vehicle"]) {
    const h=harness(); await h.start();
    if (mode==='passed') { h.advanceClock(6000); h.send(16.0015); }
    else if(mode==='vehicle') { h.runtime.stop(); h.route.vehicle='DRIVE'; }
    else h.runtime.stop();
    h.complete(); h.tick(5000);
    assert.equal(h.spoken.filter(text=>/Camera/.test(text)).length,0);
    assert.equal(h.runtime.getSnapshot().safety.events.length,0);
  }
});
