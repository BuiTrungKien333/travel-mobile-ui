import assert from "node:assert/strict";
import { test } from "node:test";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";
import type { NavigationPorts } from "../src/features/navigation/services/foreground-navigation.ts";

test("S6 feedback fixture isolates GPS/provider while preserving native feedback ports and cleanup", async () => {
  const load = tripModuleLoader({}, { AbortController });
  const { createS6Feedback } = load<typeof import("./helpers/navigation-s6-feedback.ts")>("tests/helpers/navigation-s6-feedback.ts");
  let speech = 0, vibration = 0;
  const forbidden = async () => { throw new Error("External GPS/provider must not run"); };
  const base: NavigationPorts = { enabled: false, identity: () => null, foreground: () => true, now: Date.now,
    permission: forbidden, services: forbidden, currentFix: forbidden, watch: forbidden, online: forbidden, route: forbidden,
    speech: { available: async () => true, speak(_text, _fail, done) { speech++; done?.(); }, stop: async () => {} },
    haptics: { alert() { vibration++; }, cancel() {} } };
  const h = createS6Feedback(base);
  h.prepare(); assert.equal(h.runtime.getSnapshot().phase, "preview");
  await h.runtime.start(); h.send(16.0007, 20, 6000);
  assert.equal(h.runtime.getSnapshot().safety.overspeed, true);
  assert.equal(h.runtime.getSnapshot().maneuver?.type, "Right");
  assert.ok(speech > 0); assert.equal(vibration, 1);
  h.stale(); assert.equal(h.runtime.getSnapshot().gps, "stale");
  h.send(); assert.equal(h.runtime.getSnapshot().gps, "ready");
  h.arrive(); assert.equal(h.runtime.getSnapshot().phase, "arrived");
  await h.runtime.next(); assert.equal(h.runtime.getSnapshot().legIndex, 1);
  h.arrive(16.004); assert.equal(h.runtime.getSnapshot().phase, "arrived");
  h.runtime.stop(); assert.equal(h.metrics.watches, h.metrics.removed);
  assert.equal(h.metrics.providerRequests, 0); assert.equal(h.metrics.active, 0);
});
