import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const requiredChecks = ["release", "hermes", "previewOrderVehicle", "ttsUnavailableFallback", "arrivalWaits", "offlineNextOnce", "ownerAndLateCallback", "restorePreviewOnly", "offlineRetainsRoute", "cleanup"];
const requiredCounters = ["starts", "watches", "removed", "active", "peak", "nativeFixes", "providerRequests", "readySamples"];
export function readTelemetry(text) {
  return text.split(/\r?\n/).filter(line => line.includes("S6_RELEASE")).map(line => {
    const start = line.indexOf("{"), end = line.lastIndexOf("}");
    if (start < 0 || end < start) throw new Error("Malformed S6 telemetry");
    return JSON.parse(line.slice(start, end + 1));
  });
}
export function verifyTelemetry(records, minimumMs = 30 * 60 * 1000) {
  const errors = [];
  const checks = records.find(value => value.kind === "checks")?.checks;
  if (!records.length) errors.push("No S6 telemetry");
  if (records.some(value => typeof value.runId !== "string" || !/^s6-[\w]+$/.test(value.runId))
      || new Set(records.map(value => value.runId)).size !== 1) errors.push("Missing or mixed run identities");
  if (records.some(value => value.dev !== false || value.hermes !== true || value.mode !== "QA_FIXTURE")) errors.push("Not a Hermes release fixture run");
  if (requiredChecks.some(name => checks?.[name] !== true)) errors.push("Missing or failed fixture checks");
  const samples = records.filter(value => value.kind === "sample");
  const last = records.findLast(value => value.kind === "complete");
  if (!last || !Number.isFinite(last.elapsedMs) || last.elapsedMs < minimumMs) errors.push("Incomplete soak duration");
  if (samples.length < Math.floor(minimumMs / 30000) || samples.some((value, i) => !Number.isFinite(value.elapsedMs) || value.elapsedMs <= 0
      || i > 0 && value.elapsedMs <= samples[i - 1].elapsedMs)) errors.push("Incomplete or unordered samples");
  if (records.some(value => requiredCounters.some(name => !Number.isSafeInteger(value.metrics?.[name]) || value.metrics[name] < 0))) errors.push("Missing or invalid counters");
  if (records.some(value => !value.metrics || value.metrics.providerRequests !== 0 || value.metrics.active < 0 || value.metrics.active > 1 || value.metrics.peak > 1)) errors.push("Provider traffic or watcher limit violated");
  if (!last?.metrics || last.metrics.active !== 0 || last.metrics.watches !== last.metrics.removed
      || last.metrics.starts < Math.floor(minimumMs / 60000) || last.metrics.nativeFixes < Math.floor(minimumMs / 15000)
      || last.metrics.readySamples < Math.floor(minimumMs / 30000 * .7)) errors.push("Missing native progress or cleanup evidence");
  return { passed: errors.length === 0, scope: "QA release fixture and native GPS; no map/provider/physical-device acceptance", errors,
    fixtureChecks: checks ?? {}, samples: samples.length, elapsedMs: last?.elapsedMs ?? samples.at(-1)?.elapsedMs ?? 0, finalMetrics: last?.metrics ?? null };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const input = process.argv[2], output = process.argv[3];
  if (!input) throw new Error("Usage: node scripts/verify-navigation-s6.mjs telemetry.log [result.json]");
  const result = verifyTelemetry(readTelemetry(readFileSync(input, "utf8")));
  const json = JSON.stringify(result, null, 2);
  if (output) writeFileSync(output, `${json}\n`);
  console.log(json); process.exitCode = result.passed ? 0 : 1;
}
