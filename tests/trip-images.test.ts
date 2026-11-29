import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";

test("bundled itinerary photos stay below Android's bitmap drawing limit", () => {
  const directory = new URL("../assets/images/examples/", import.meta.url);
  for (const file of readdirSync(directory).filter(name => name.endsWith(".webp"))) {
    const data = readFileSync(new URL(file, directory));
    const chunk = data.toString("ascii", 12, 16);
    let width: number, height: number;
    if (chunk === "VP8X") { width = data.readUIntLE(24, 3) + 1; height = data.readUIntLE(27, 3) + 1; }
    else if (chunk === "VP8L") { const bits = data.readUInt32LE(21); width = (bits & 16383) + 1; height = (bits >>> 14 & 16383) + 1; }
    else { assert.equal(chunk, "VP8 "); width = data.readUInt16LE(26) & 16383; height = data.readUInt16LE(28) & 16383; }
    assert.ok(width * height * 4 <= 64 * 1024 * 1024, `${file}: ${width}x${height} exceeds the 64 MiB bitmap budget`);
  }
});

test("the image that caused the crash remains available through the itinerary's normal photo selection", () => {
  const load = tripModuleLoader();
  const { getSampleImage } = load<typeof import("../src/features/trip/utils/trip-images.ts")>("src/features/trip/utils/trip-images.ts");
  assert.equal(getSampleImage("bitmap-0"), "@/assets/images/examples/IMG20260222172729.webp");
});
