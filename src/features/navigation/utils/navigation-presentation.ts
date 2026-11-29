import type { AppIconName } from "@/components/ui/app-icon";
import type { NavigationView } from "../services/foreground-navigation";
import type { NavigationManeuver } from "../types/navigation-contract";

export type NavigationMapType = "default" | "satellite" | "terrain";
export const navigationMapTypes = [
  { id: "default", label: "Mặc định", icon: "map" },
  { id: "satellite", label: "Vệ tinh", icon: "satellite" },
  { id: "terrain", label: "Địa hình", icon: "terrain" },
] as const;
export function navigationStyleURL(type: NavigationMapType, dark: boolean, offline = false) {
  if (offline) return "mapbox://styles/mapbox/streets-v12";
  const style = type === "satellite" ? "satellite-streets-v12" : type === "terrain" ? "outdoors-v12" : dark ? "dark-v11" : "streets-v12";
  return `mapbox://styles/mapbox/${style}`;
}
export function visibleNavigationSpeed(state: NavigationView) {
  const speed = state.fix?.speedKmh;
  return state.phase === "navigating" && state.gps === "ready" && typeof speed === "number" && Number.isFinite(speed) && speed >= 0
    ? Math.round(speed) : null;
}
export function navigationSummary(state: NavigationView) {
  if (!state.route) return null;
  const remaining = state.route.legs.slice(state.legIndex), leg = remaining[0];
  if (!leg) return null;
  const meters = state.phase === "preview" || state.remainingMeters === null ? leg.distanceMeters
    : Math.max(0, Math.min(leg.distanceMeters, state.remainingMeters));
  return { meters, seconds: leg.durationSeconds * Math.min(1, meters / Math.max(1, leg.distanceMeters)) };
}
export function navigationManeuverIcon(maneuver?: NavigationManeuver | null): AppIconName {
  const type = maneuver?.type ?? "Straight";
  if (type.startsWith("DestinationReached")) return "flag";
  if (type.startsWith("TurnAround")) return "uTurn";
  if (type === "Roundabout") return "roundabout";
  if (type.includes("Right")) return "turnRight";
  if (type.includes("Left")) return "turnLeft";
  if (type === "Merge") return "merge";
  return "up";
}
