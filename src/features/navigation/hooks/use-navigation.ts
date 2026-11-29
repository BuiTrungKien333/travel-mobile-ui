import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useProfile } from "@/features/auth/hooks/use-auth";
import { useAuthStore } from "@/store/use-auth-store";
import { queryClient } from "@/services/api/query-client";
import { NAVIGATION_ENABLED } from "../navigation-config";
import { navigationApi } from "../api/navigation-api";
import { navigationQueryKeys } from "../api/navigation-query-keys";
import { ForegroundNavigation, emptyNavigationView } from "../services/foreground-navigation";
import { createNavigationPorts, navigationIdentity } from "../services/native-navigation-ports";
import { navigationOffline } from "../services/native-navigation-offline";
import { ApiError } from "@/services/api/api-error";

export function useNavigationSession() {
  useProfile();
  useAuthStore(state => state.status);
  const [runtime] = useState(() => new ForegroundNavigation(createNavigationPorts()));
  const state = useSyncExternalStore(runtime.subscribe, runtime.getSnapshot, runtime.getSnapshot);
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  const [focused, setFocused] = useState(true);
  useEffect(() => {
    const auth = useAuthStore.subscribe(() => runtime.reconcile());
    const subscription = AppState.addEventListener("change", next => {
      const active = next === "active"; setForeground(active);
      if (active) void runtime.resume(); else {
        runtime.pause();
        void queryClient.cancelQueries({ queryKey: navigationQueryKeys.session(navigationIdentity()) });
      }
    });
    const timer = setInterval(() => runtime.tick(), 1000);
    return () => { auth(); subscription.remove(); clearInterval(timer); runtime.stop(); };
  }, [runtime]);
  useFocusEffect(useCallback(() => {
    const identity = navigationIdentity(); setFocused(true);
    return () => { setFocused(false); navigationOffline.cancel(); runtime.stop(); void queryClient.cancelQueries({ queryKey: navigationQueryKeys.session(identity) }); };
  }, [runtime]));
  const identity = navigationIdentity();
  return { runtime, foreground: foreground && focused, identity, state: state.identity === identity ? state : emptyNavigationView };
}

export function useNavigationSearch(text: string, identity: string | null, enabled: boolean) {
  const normalized = text.trim();
  const [debounced, setDebounced] = useState("");
  useEffect(() => { const timer = setTimeout(() => setDebounced(normalized), 350); return () => clearTimeout(timer); }, [normalized]);
  const query = useQuery({
    queryKey: navigationQueryKeys.search(identity, debounced),
    queryFn: async ({ signal }) => {
      if (!await navigationApi.online(signal)) throw new ApiError("NETWORK");
      return navigationApi.search(debounced, signal);
    },
    enabled: NAVIGATION_ENABLED && !!identity && enabled && debounced === normalized && normalized.length >= 2 && normalized.length <= 200,
    retry: false, gcTime: 0, staleTime: 30000, refetchOnWindowFocus: false, refetchOnReconnect: false,
  });
  const current = normalized === debounced && enabled;
  return { ...query, data: current ? query.data : undefined, isError: current && query.isError, isFetching: current && query.isFetching };
}
