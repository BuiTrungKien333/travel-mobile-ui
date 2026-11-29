import { useEffect, useRef, useState } from "react";
import { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as SecureStore from "expo-secure-store";
import { hideAsync } from "expo-splash-screen";
import { AppText } from "../src/components/ui/app-text";
import { useAppTheme } from "../src/hooks/use-app-theme";
import { NavigationOffline } from "../src/features/navigation/services/navigation-offline";
import { ForegroundNavigation } from "../src/features/navigation/services/foreground-navigation";
import { createNavigationPorts } from "../src/features/navigation/services/native-navigation-ports";
import { navigationRouteSchema } from "../src/features/navigation/types/navigation-contract";
import { navigationFixture } from "./helpers/navigation-fixture";

// Mounted temporarily for native QA only. Test storage is isolated from the user's offline package.
export function S5AndroidHarness() {
  const theme = useAppTheme(), started = useRef(false);
  const [checks, setChecks] = useState<string[]>([]);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const result: string[] = [];
    const check = (name: string, valid: boolean) => { result.push(`${valid ? "PASS" : "FAIL"}: ${name}`); setChecks([...result]); };
    const options = { keychainService: "tripzy.navigation.s5-test", keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
    const storage = {
      read: (key: string) => SecureStore.getItemAsync(key, options),
      write: (key: string, value: string) => SecureStore.setItemAsync(key, value, options),
      remove: (key: string) => SecureStore.deleteItemAsync(key, options),
    };
    let owner = "s5-test-A", identity = "s5-test-A:1", routeCalls = 0;
    const ports = { owner: () => owner, identity: () => identity, now: () => Date.now(), mapsAllowed: () => false, storage,
      maps: { ready: async () => false, remove: async () => {}, download: async () => { throw new Error("No test map downloads"); } } };
    const cache = new NavigationOffline(ports);
    const base = createNavigationPorts();
    const runtime = new ForegroundNavigation({ ...base, enabled: true, identity: () => identity,
      online: async () => false, route: async () => { routeCalls++; throw new Error("No provider requests in native QA"); } });
    runtime.setVoiceEnabled(false);
    const run = async () => {
      await hideAsync(); await cache.clear();
      const route = navigationRouteSchema.parse(navigationFixture().data);
      route.generatedAt = new Date().toISOString();
      const target = { vehicle: "DRIVE" as const, destinations: [route.waypoints[1]] };
      await cache.save(route, target, false);
      check("SecureStore route/instructions saved as PARTIAL", cache.getSnapshot().phase === "partial");
      const reopened = new NavigationOffline(ports), value = await reopened.read("DRIVE", target);
      check("New coordinator reads encrypted native snapshot", value?.route.routeId === route.routeId);
      check("Wrong vehicle cannot restore snapshot", await reopened.read("TWO_WHEELER", target) === null);
      owner = "s5-test-B"; identity = "s5-test-B:2";
      check("Another account cannot restore snapshot", await reopened.read("DRIVE", target) === null);
      owner = "s5-test-A"; identity = "s5-test-A:3";
      const restored = await reopened.read("DRIVE", target);
      if (!restored) throw new Error("restore failed");
      runtime.restore(restored.route, restored.target);
      check("Restored preview has no GPS or provider requests", runtime.getSnapshot().phase === "preview" && !runtime.getSnapshot().fix && routeCalls === 0);
      await runtime.start();
      check("Explicit start uses fresh Android GPS and finite local progress", runtime.getSnapshot().gps === "ready" && Number.isFinite(runtime.getSnapshot().remainingMeters));
      runtime.stop(); runtime.restore(restored.route, restored.target);
      await runtime.preview(target);
      check("Offline preview preserves local route and makes zero provider requests", runtime.getSnapshot().error === "NETWORK" && !!runtime.getSnapshot().route && routeCalls === 0);
      await reopened.save(route, target, true);
      check("Unconfirmed map gate blocks native download", reopened.getSnapshot().error === "OFFLINE_MAPS_BLOCKED");
      await reopened.clear();
      check("Native encrypted snapshot deletion succeeds", await reopened.read("DRIVE", target) === null);
      console.info("S5_ANDROID", JSON.stringify({ checks: result, providerRequests: routeCalls, mapDownloads: 0 }));
    };
    void run().catch(() => { check("Native QA execution", false); console.info("S5_ANDROID", JSON.stringify({ checks: result, error: "NATIVE_QA_FAILED" })); })
      .finally(() => { runtime.stop(); void cache.clear(); });
    return () => { runtime.stop(); cache.cancel(); };
  }, []);
  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
    <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.md }}>
      <AppText variant="heading">{"KIỂM THỬ S5 · TUYẾN GIẢ LẬP"}</AppText>
      <AppText>{"SecureStore và GPS native thật. Không tải tile, không gọi Geoapify. Không nghiệm thu bản đồ offline."}</AppText>
      {checks.map(value => <AppText key={value}>{value}</AppText>)}
    </ScrollView>
  </SafeAreaView>;
}
