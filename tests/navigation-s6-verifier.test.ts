import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";

const { verifyTelemetry, readTelemetry } = createRequire(import.meta.url)("../scripts/verify-navigation-s6.mjs") as {
  verifyTelemetry: (records: Record<string, unknown>[]) => { passed: boolean; errors: string[] };
  readTelemetry: (text: string) => unknown[];
};
function fixture() {
  const metrics = { starts: 41, watches: 41, removed: 41, active: 0, peak: 1, nativeFixes: 900, providerRequests: 0, readySamples: 60 };
  const checks = Object.fromEntries(["release", "hermes", "previewOrderVehicle", "ttsUnavailableFallback", "arrivalWaits", "offlineNextOnce", "ownerAndLateCallback", "restorePreviewOnly", "offlineRetainsRoute", "cleanup"].map(name => [name, true]));
  const base = { runId: "s6-test", mode: "QA_FIXTURE", dev: false, hermes: true, metrics };
  return [{ ...base, kind: "checks", checks }, ...Array.from({ length: 60 }, (_, i) => ({ ...base, kind: "sample", elapsedMs: (i + 1) * 30000 })),
    { ...base, kind: "complete", elapsedMs: 1801000 }];
}
test("DEVICE-05 verifier rejects absent/truncated telemetry instead of treating a short run as thirty minutes", () => {
  assert.equal(verifyTelemetry([]).passed, false);
  assert.equal(verifyTelemetry(fixture().slice(0, 5)).passed, false);
  const short = fixture(); short.at(-1)!.elapsedMs = 1000; assert.equal(verifyTelemetry(short).passed, false);
});
test("DEVICE-05 verifier rejects a leaked watcher, unexpected provider traffic and missing GPS evidence", () => {
  for (const patch of [{ active: 1 }, { peak: 2 }, { providerRequests: 1 }, { removed: 0 }, { nativeFixes: 0 }, { readySamples: 0 }]) {
    const records = fixture(); records.at(-1)!.metrics = { ...(records.at(-1)!.metrics as object), ...patch };
    assert.equal(verifyTelemetry(records).passed, false, JSON.stringify(patch));
  }
  const missing = fixture(); missing.at(-1)!.metrics = { active: 0, peak: 1, providerRequests: 0 };
  assert.equal(verifyTelemetry(missing).passed, false, "Missing counters must fail closed");
});
test("DEVICE-01 verifier requires release flags and every named fixture assertion", () => {
  const debug = fixture(); debug[0].dev = true; assert.equal(verifyTelemetry(debug).passed, false);
  const failed = fixture(); failed[0].checks = { release: true }; assert.equal(verifyTelemetry(failed).passed, false);
  const mixed = fixture(); mixed[1].runId = "s6-other"; assert.equal(verifyTelemetry(mixed).passed, false);
  assert.equal(verifyTelemetry(fixture()).passed, true);
});
test("PRIV-02 telemetry reader extracts S6 JSON and rejects a malformed record", () => {
  assert.equal(readTelemetry("unrelated log\nS6_RELEASE {\"kind\":\"sample\"}").length, 1);
  assert.throws(() => readTelemetry("S6_RELEASE broken"));
});
