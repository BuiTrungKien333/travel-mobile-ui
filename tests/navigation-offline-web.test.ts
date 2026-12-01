import assert from "node:assert/strict";
import { test } from "node:test";

import { tripModuleLoader } from "./helpers/load-trip-module.ts";

test("web offline maps report unsupported without loading the native Mapbox SDK", async () => {
  const load = tripModuleLoader({
    "@rnmapbox/maps": new Proxy({}, { get() { assert.fail("Web must not load the native SDK"); } }),
  });
  const { loadOfflineMapSdk } = load<typeof import("../src/features/navigation/services/navigation-offline-sdk.web.ts")>(
    "src/features/navigation/services/navigation-offline-sdk.web.ts",
  );
  await assert.rejects(loadOfflineMapSdk(), { code: "OFFLINE_NATIVE" });
});
