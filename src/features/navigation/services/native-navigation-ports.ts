import { AppState, Vibration } from "react-native";
import { authSession } from "@/features/auth/services/auth-session";
import { authQueryKeys } from "@/features/auth/api/auth-query-keys";
import type { AuthUser } from "@/features/auth/types/auth-types";
import { useAuthStore } from "@/store/use-auth-store";
import { queryClient } from "@/services/api/query-client";
import { ApiError } from "@/services/api/api-error";
import { NAVIGATION_ENABLED } from "../navigation-config";
import { navigationApi } from "../api/navigation-api";
import type { NavigationPorts } from "./foreground-navigation";
import { readNavigationFix } from "../utils/navigation-location";

async function locationModule() {
  try { return await import("expo-location"); }
  catch { throw new ApiError("GPS_NATIVE_UNAVAILABLE"); }
}

export function navigationIdentity(): string | null {
  const owner = queryClient.getQueryData<AuthUser>(authQueryKeys.profile)?.id;
  return owner && useAuthStore.getState().status === "authenticated" && authSession.getAccessToken()
    ? `${owner}:${authSession.getVersion()}` : null;
}

export function createVietnameseSpeech(): NavigationPorts["speech"] {
  let speech: typeof import("expo-speech") | undefined;
  let voice: string | undefined;
  let generation = 0;
  return {
    async available() {
      try {
        // Older installed binaries may not contain ExpoSpeech yet.
        const module = await import("expo-speech");
        speech = module;
        const voices = await module.getAvailableVoicesAsync();
        voice = voices.find(item => /^vi(?:[-_]|$)/i.test(item.language))?.identifier;
        return !!voice;
      } catch { voice = undefined; return false; }
    },
    speak(text, fail, done) {
      const current = ++generation;
      if (!speech || !voice) { fail(); return; }
      const module = speech, identifier = voice;
      void module.stop().then(() => {
        if (generation !== current) return;
        module.speak(text, { language: "vi-VN", voice: identifier,
          onDone: () => { if (generation === current) done?.(); },
          onError: () => { if (generation === current) fail(); } });
      }).catch(() => { if (generation === current) fail(); });
    },
    stop() { generation++; return speech?.stop() ?? Promise.resolve(); },
  };
}

export function createNavigationPorts(): NavigationPorts {
  return {
    enabled: NAVIGATION_ENABLED, identity: navigationIdentity,
    foreground: () => AppState.currentState === "active", now: () => Date.now(),
    async permission() {
      const Location = await locationModule();
      let permission = await Location.getForegroundPermissionsAsync();
      if (!permission.granted && permission.canAskAgain) permission = await Location.requestForegroundPermissionsAsync();
      return permission.granted ? "granted" : permission.canAskAgain ? "denied" : "blocked";
    },
    services: async () => (await locationModule()).hasServicesEnabledAsync(),
    async currentFix(signal) {
      if (signal.aborted) throw new ApiError("CANCELLED");
      const Location = await locationModule();
      if (signal.aborted) throw new ApiError("CANCELLED");
      return new Promise((resolve, reject) => {
        let settled = false;
        let poorSample = false;
        let watch: import("expo-location").LocationSubscription | undefined;
        const finish = (error: ApiError | null, value?: unknown) => {
          if (settled) return;
          settled = true; clearTimeout(timer); signal.removeEventListener("abort", cancel);
          watch?.remove();
          if (error) reject(error); else resolve(value);
        };
        const cancel = () => finish(new ApiError("CANCELLED"));
        const timer = setTimeout(() => finish(new ApiError(poorSample ? "GPS_WEAK" : "GPS_UNAVAILABLE")), 15000);
        signal.addEventListener("abort", cancel, { once: true });
        if (signal.aborted) { cancel(); return; }
        // A one-shot getCurrentPositionAsync cannot be cancelled when the app backgrounds.
        void Location.watchPositionAsync({ accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 },
          value => { if (readNavigationFix(value, Date.now())) finish(null, value); else poorSample = true; },
          () => finish(new ApiError("GPS_UNAVAILABLE")))
          .then(subscription => { if (settled) subscription.remove(); else watch = subscription; }, () => finish(new ApiError("GPS_UNAVAILABLE")));
      });
    },
    async watch(receive, fail) {
      const Location = await locationModule();
      return Location.watchPositionAsync({
        // Arrival dwell also needs fresh fixes while the rider is stopped.
        accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0,
      }, receive, fail);
    },
    online: navigationApi.online, route: navigationApi.route, speech: createVietnameseSpeech(),
    haptics: { alert: () => Vibration.vibrate(180), cancel: () => Vibration.cancel() },
  };
}
