import assert from "node:assert/strict";
import { test } from "node:test";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";
import { navigationFixture } from "./helpers/navigation-fixture.ts";

function harness(allowed = true) {
  let authChange: (state: { status: string }) => void = () => {}, appChange: (state: string) => void = () => {};
  let authRemoved = 0, appRemoved = 0;
  let receive: (pack: unknown, status: unknown) => void = () => {}, fail = () => {}, created = 0, deleted = 0, paused = 0;
  let timeout = () => {}, creation: Promise<void> = Promise.resolve(), release = () => {};
  const packs: { name: string; pause: () => Promise<void>; status: () => Promise<unknown> }[] = [];
  const status = { name: "nav-s5-test", state: "complete", percentage: 100, completedResourceSize: 100,
    completedResourceCount: 3, requiredResourceCount: 3 };
  const calls: { bounds?: unknown; styleURL?: string; minZoom?: number; maxZoom?: number }[] = [];
  const storage = new Map<string, string>();
  const load = tripModuleLoader({
    "expo-secure-store": { getItemAsync: async (key: string) => storage.get(key) ?? null,
      setItemAsync: async (key: string, value: string) => { storage.set(key, value); }, deleteItemAsync: async (key: string) => { storage.delete(key); } },
    "react-native": { Platform: { OS: "android" }, AppState: { currentState: "active", addEventListener: (_name: string, fn: typeof appChange) => { appChange = fn; return { remove() { appRemoved++; } }; } }, NativeModules: { RNMBXOfflineModule: {} } },
    "@/store/use-auth-store": { useAuthStore: { subscribe(fn: typeof authChange) { authChange = fn; return () => { authRemoved++; }; } } }, "@/services/api/query-client": { queryClient: {} },
    "./native-navigation-ports": { navigationIdentity: () => null },
    "../navigation-config": { NAVIGATION_OFFLINE_MAPS_CONFIRMED: allowed },
    "@rnmapbox/maps": { setAccessToken: async () => {}, offlineManager: {
      getPacks: async () => packs, unsubscribe() {}, deletePack: async () => { deleted++; },
      createPack: async (options: typeof calls[number], progress: typeof receive, error: typeof fail) => {
        calls.push(options); created++; receive = progress; fail = error;
        await creation;
        packs.push({ name: "nav-s5-test", pause: async () => { paused++; }, status: async () => status });
      },
    } },
  }, { AbortController, setTimeout: (fn: () => void) => { timeout = fn; return 1; }, clearTimeout() {},
    process: { env: { EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN: "pk.test" } } });
  const { nativeOfflineMaps, navigationOffline, startOfflinePrivacyGuard } = load<typeof import("../src/features/navigation/services/native-navigation-offline.ts")>("src/features/navigation/services/native-navigation-offline.ts");
  return { maps: nativeOfflineMaps, navigationOffline, startOfflinePrivacyGuard, status, calls, storage, counts: () => ({ created, deleted, paused }),
    authChange: (status: string) => authChange({ status }), appChange: (value: string) => appChange(value), removed: () => ({ authRemoved, appRemoved }),
    emit: (patch: Record<string, unknown> = {}) => receive({}, { ...status, ...patch }), fail: () => fail(), timeout: () => timeout(),
    holdCreation() { creation = new Promise(resolve => { release = resolve; }); return () => release(); },
    async flush() { for (let i = 0; i < 20; i++) await Promise.resolve(); } };
}
const bounds: [[number, number], [number, number]] = [[108.01, 16.01], [107.99, 15.99]];
test("OFF-01 native maps waits for complete resources and creation, with the same style and bounded zoom", async () => {
  const h = harness(), controller = new AbortController(); const release = h.holdCreation();
  let done = false;
  const downloading = h.maps.download("nav-s5-test", bounds, controller.signal, () => {}).then(value => { done = true; return value; });
  await h.flush(); h.emit({ state: "active", percentage: 100 }); await h.flush(); assert.equal(done, false);
  h.emit(); await h.flush(); assert.equal(done, false);
  release(); assert.equal(await downloading, 100);
  assert.equal(await h.maps.ready("nav-s5-test"), true);
  assert.deepEqual(h.calls[0].bounds, bounds); assert.equal(h.calls[0].minZoom, 12); assert.equal(h.calls[0].maxZoom, 16);
  assert.equal(h.calls[0].styleURL, "mapbox://styles/mapbox/streets-v12");
});
test("OFF-05 native map errors, timeout and oversized progress never complete a package", async () => {
  for (const action of ["error", "timeout", "size"] as const) {
    const h = harness(); const pending = h.maps.download("nav-s5-test", bounds, new AbortController().signal, () => {});
    await h.flush();
    const rejected = assert.rejects(pending, { code: action === "size" ? "OFFLINE_SIZE" : "OFFLINE_PARTIAL" });
    if (action === "error") h.fail(); else if (action === "timeout") h.timeout(); else h.emit({ completedResourceSize: 26 * 1024 * 1024 });
    await rejected;
  }
});
test("LIFE-01 cancelled native creation cleans the late pack instead of resuming it", async () => {
  const h = harness(), controller = new AbortController(), release = h.holdCreation();
  const downloading = h.maps.download("nav-s5-test", bounds, controller.signal, () => {});
  await h.flush(); const rejected = assert.rejects(downloading, { code: "CANCELLED" }); controller.abort(); await rejected;
  release(); await h.flush(); assert.equal(h.counts().paused, 1); assert.equal(h.counts().deleted, 1);
});
test("COST-06 unset billing gate or cancelled operation performs zero native downloads", async () => {
  const blocked = harness(false);
  await assert.rejects(blocked.maps.download("nav-s5-test", bounds, new AbortController().signal, () => {}), { code: "OFFLINE_MAPS_BLOCKED" });
  assert.equal(blocked.counts().created, 0);
  const h = harness(), controller = new AbortController(); controller.abort();
  await assert.rejects(h.maps.download("nav-s5-test", bounds, controller.signal, () => {}), { code: "CANCELLED" });
  assert.equal(h.counts().created, 0);
});
test("OFF-02 UI never labels route-only data as a full map download", () => {
  const load = tripModuleLoader({ "react/jsx-runtime": {}, "react-native": {}, "@/components/ui/app-text": {},
    "@/components/ui/app-button": {}, "@/hooks/use-app-theme": {} });
  const { offlineMessage } = load<typeof import("../src/features/navigation/components/navigation-offline-card.tsx")>("src/features/navigation/components/navigation-offline-card.tsx");
  const base = { routeId: navigationFixture().data.routeId, error: null, bytes: 0, percent: 0 };
  assert.match(offlineMessage({ ...base, phase: "partial" }), /Chưa tải đầy đủ bản đồ/);
  assert.match(offlineMessage({ ...base, phase: "ready" }), /Đã tải tuyến, hướng dẫn và bản đồ/);
  assert.match(offlineMessage({ ...base, phase: "failed", error: "OFFLINE_MAPS_BLOCKED" }), /chưa xác minh/);
});
test("PRIV-01/LIFE-01 root guard clears on logout, reconciles account changes and cancels background downloads", () => {
  const h = harness(); let clears = 0, cancels = 0, reconciles = 0;
  h.navigationOffline.clear = async () => { clears++; };
  h.navigationOffline.cancel = () => { cancels++; };
  h.navigationOffline.reconcile = () => { reconciles++; };
  const stop = h.startOfflinePrivacyGuard();
  h.authChange("restoring"); h.authChange("authenticated"); assert.equal(clears, 0);
  h.authChange("anonymous"); assert.equal(clears, 1); assert.equal(reconciles, 2);
  h.appChange("background"); assert.equal(cancels, 1);
  stop(); assert.deepEqual(h.removed(), { authRemoved: 1, appRemoved: 1 }); assert.equal(cancels, 2);
});
