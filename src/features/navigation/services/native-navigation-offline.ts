import * as SecureStore from "expo-secure-store";
import { AppState, NativeModules, Platform } from "react-native";
import { useAuthStore } from "@/store/use-auth-store";
import { queryClient } from "@/services/api/query-client";
import { authQueryKeys } from "@/features/auth/api/auth-query-keys";
import type { AuthUser } from "@/features/auth/types/auth-types";
import { ApiError } from "@/services/api/api-error";
import { navigationIdentity } from "./native-navigation-ports";
import { NavigationOffline, offlinePolicy } from "./navigation-offline";
import type { OfflinePorts } from "./navigation-offline";
import { loadOfflineMapSdk } from "./navigation-offline-sdk";
import { NAVIGATION_OFFLINE_MAPS_CONFIRMED } from "../navigation-config";

const token = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ?? "";
const options: SecureStore.SecureStoreOptions = { keychainService: "tripzy.navigation.offline", keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
async function maps() {
  if (Platform.OS !== "android" || !NativeModules.RNMBXOfflineModule || !token.startsWith("pk.")) throw new ApiError("OFFLINE_NATIVE");
  const sdk = await loadOfflineMapSdk();
  await sdk.setAccessToken(token);
  return sdk.offlineManager;
}
export const nativeOfflineMaps: OfflinePorts["maps"] = {
  async prune(keep) {
    if (!NativeModules.RNMBXOfflineModule) return;
    const manager = await maps();
    for (const pack of await manager.getPacks()) if (pack.name?.startsWith("nav-s5-") && !keep.includes(pack.name))
      await nativeOfflineMaps.remove(pack.name);
  },
  async ready(name) {
    const manager = await maps(), packs = await manager.getPacks();
    const pack = packs.find(value => value.name === name); if (!pack) return false;
    const status = await pack.status();
    return status.percentage === 100 && status.requiredResourceCount > 0 && status.completedResourceCount >= status.requiredResourceCount
      && status.completedResourceSize > 0 && status.completedResourceSize <= offlinePolicy.mapBytes;
  },
  async remove(name) {
    const manager = await maps();
    const pack = (await manager.getPacks()).find(value => value.name === name);
    if (pack) await pack.pause();
    manager.unsubscribe(name); await manager.deletePack(name);
  },
  async download(name, bounds, signal, progress) {
    if (!NAVIGATION_OFFLINE_MAPS_CONFIRMED) throw new ApiError("OFFLINE_MAPS_BLOCKED");
    if (signal.aborted || AppState.currentState !== "active") throw new ApiError("CANCELLED");
    const manager = await maps();
    if (signal.aborted) throw new ApiError("CANCELLED");
    return new Promise<number>((resolve, reject) => {
      let settled = false, created = false, completedBytes: number | null = null, failed = false;
      const finish = (error: ApiError | null, bytes = 0) => {
        if (settled) return; settled = true;
        failed = !!error;
        clearTimeout(timer); signal.removeEventListener("abort", cancel); manager.unsubscribe(name);
        if (error) reject(error); else resolve(bytes);
      };
      const cancel = () => finish(new ApiError("CANCELLED"));
      const timer = setTimeout(() => finish(new ApiError("OFFLINE_PARTIAL")), 180000);
      signal.addEventListener("abort", cancel, { once: true });
      if (signal.aborted) { cancel(); return; }
      void manager.createPack({ name, styleURL: "mapbox://styles/mapbox/streets-v12", bounds,
        minZoom: offlinePolicy.minZoom, maxZoom: offlinePolicy.maxZoom }, (_pack, status) => {
        if (settled) return;
        if (signal.aborted) { cancel(); return; }
        if ("completedResourceSize" in status && status.completedResourceSize > offlinePolicy.mapBytes) { finish(new ApiError("OFFLINE_SIZE")); return; }
        if (status.percentage !== null) progress(status.percentage);
        // A percentage alone cannot certify style, glyphs and tiles as downloaded.
        if (status.state === "complete" && "completedResourceSize" in status && status.percentage === 100
            && status.requiredResourceCount > 0 && status.completedResourceCount >= status.requiredResourceCount && status.completedResourceSize > 0)
          { completedBytes = status.completedResourceSize; if (created) finish(null, completedBytes); }
      }, () => finish(new ApiError("OFFLINE_PARTIAL"))).then(async () => {
        created = true;
        // Native creation can finish after cancellation/error; always pause that late pack.
        if (settled && failed) await nativeOfflineMaps.remove(name);
        else if (!settled && completedBytes !== null) finish(null, completedBytes);
      }).catch(() => finish(new ApiError("OFFLINE_PARTIAL")));
    });
  },
};
export const navigationOffline = new NavigationOffline({
  owner: () => navigationIdentity() ? queryClient.getQueryData<AuthUser>(authQueryKeys.profile)?.id ?? null : null,
  identity: navigationIdentity, now: () => Date.now(), mapsAllowed: () => NAVIGATION_OFFLINE_MAPS_CONFIRMED,
  storage: { read: key => SecureStore.getItemAsync(key, options), write: (key, value) => SecureStore.setItemAsync(key, value, options),
    remove: key => SecureStore.deleteItemAsync(key, options) }, maps: nativeOfflineMaps,
});
export function startOfflinePrivacyGuard() {
  if (Platform.OS !== "android") return () => {};
  const unsubscribe = useAuthStore.subscribe(state => {
    if (state.status === "anonymous") void navigationOffline.clear(); else navigationOffline.reconcile();
  });
  const lifecycle = AppState.addEventListener("change", next => { if (next !== "active") navigationOffline.cancel(); });
  return () => { unsubscribe(); lifecycle.remove(); navigationOffline.cancel(); };
}
