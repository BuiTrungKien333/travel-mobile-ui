import { useLocalSearchParams } from "expo-router";
import { NavigationScreen } from "@/features/navigation/screens/navigation-screen";
import { parseNavigationEntry } from "@/features/navigation/utils/navigation-entry";
export default function NavigationRoute() {
  const params = useLocalSearchParams<{ tripId?: string | string[]; date?: string | string[]; placeId?: string | string[] }>();
  return <NavigationScreen entry={parseNavigationEntry(params)} />;
}
