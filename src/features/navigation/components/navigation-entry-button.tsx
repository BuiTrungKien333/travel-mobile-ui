import { router } from "expo-router";
import { Platform } from "react-native";
import { AppButton } from "@/components/ui/app-button";
import { useAuthStore } from "@/store/use-auth-store";
import { NAVIGATION_ENABLED } from "../navigation-config";
import { navigationCopy } from "../i18n/navigation-copy";
import { parseNavigationEntry } from "../utils/navigation-entry";
export function NavigationEntryButton({ tripId, date, disabled = false }: { tripId?: string; date?: string; disabled?: boolean }) {
  const authenticated = useAuthStore(state => state.status === "authenticated");
  if (!NAVIGATION_ENABLED || Platform.OS !== "android" || !authenticated) return null;
  const valid = parseNavigationEntry({ tripId, date }) !== null;
  return <AppButton variant="primary" disabled={disabled || !valid} onPress={() => router.push({
    pathname: "/navigation", params: tripId && date ? { tripId, date } : {},
  })}>{tripId ? navigationCopy.trip : navigationCopy.quick}</AppButton>;
}
