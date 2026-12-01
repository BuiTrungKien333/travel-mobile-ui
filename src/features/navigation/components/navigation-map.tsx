import { View } from "react-native";
import { AppText } from "@/components/ui/app-text";
import { navigationCopy } from "../i18n/navigation-copy";
import type { NavigationPoint, NavigationRoute } from "../types/navigation-contract";
import type { NavigationFix } from "../utils/navigation-location";
import type { NavigationMapType } from "../utils/navigation-presentation";
export type NavigationMapProps = {
  route: NavigationRoute | null; fix: NavigationFix | null; following: boolean;
  destination?: NavigationPoint | null;
  previewGeometry?: NavigationPoint[]; previewStops?: NavigationPoint[];
  offlineMap?: boolean;
  mapType?: NavigationMapType; recenterKey?: number; overviewKey?: number;
  activeLegIndex?: number; bearingRequest?: { heading: number; key: number } | null;
  insets?: { top: number; bottom: number };
  onSelect?: (point: NavigationPoint) => void; onReady: (ready: boolean) => void;
  onInteraction?: () => void; onHeadingChange?: (heading: number) => void;
};
export function NavigationMap(_props: NavigationMapProps) {
  return <View><AppText>{navigationCopy.androidOnly}</AppText></View>;
}
