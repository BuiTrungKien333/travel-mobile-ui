import type { NavigationRoute } from "../types/navigation-contract";
import type { NavigationSafety } from "../types/navigation-safety-contract";
import type { NavigationFix } from "./navigation-location";
import { geometryDistances, navigationGps } from "./navigation-location";
import { formatMeters } from "./vietnamese-maneuver";
type Zone = NavigationSafety["speedZones"][number];
type Event = NavigationSafety["events"][number];
export type NavigationSafetyView = { speedLimit: Zone | null; overspeed: boolean; events: (Event & { distanceMeters: number; text: string })[] };
export const emptyNavigationSafety: NavigationSafetyView = { speedLimit: null, overspeed: false, events: [] };
export const navigationSafetyPolicy = { lateralMeters: 12, headingDegrees: 60, accuracyMeters: 12, cooldownMs: 120000, maximumAnnounced: 256,
  carWarningMeters: 200, motorcycleWarningMeters: 150 } as const;
export const navigationEventLabels: Record<Event["type"], string> = {
  SPEED_LIMIT: "Giới hạn tốc độ", SPEED_LIMIT_END: "Kết thúc đoạn giới hạn đã biết", SPEED_CAMERA: "Camera tốc độ",
  RED_LIGHT_CAMERA: "Camera đèn đỏ", OBSTACLE: "Vật cản", ROADWORKS: "Đường đang sửa",
};
export function evaluateNavigationSafety(route: NavigationRoute, legIndex: number,
    position: { alongMeters: number; distanceFromRoute: number }, fix: NavigationFix, now: number): NavigationSafetyView {
  const safety = route.safety, leg = route.legs[legIndex];
  if (!safety || safety.routeId !== route.routeId || !leg || fix.accuracy > navigationSafetyPolicy.accuracyMeters
      || position.distanceFromRoute + fix.accuracy > navigationSafetyPolicy.lateralMeters || fix.heading === null
      || now - fix.timestamp > navigationGps.maximumAgeMs || fix.timestamp > now + navigationGps.futureToleranceMs) return emptyNavigationSafety;
  const lengths = geometryDistances(leg.geometry);
  const index = Math.max(0, Math.min(leg.geometry.length - 2, lengths.findIndex(value => value > position.alongMeters) - 1));
  const a = leg.geometry[index], b = leg.geometry[index + 1];
  const radians = Math.PI / 180;
  const bearing = (Math.atan2(Math.sin((b.longitude-a.longitude)*radians)*Math.cos(b.latitude*radians),
    Math.cos(a.latitude*radians)*Math.sin(b.latitude*radians)-Math.sin(a.latitude*radians)*Math.cos(b.latitude*radians)*Math.cos((b.longitude-a.longitude)*radians)) / radians + 360) % 360;
  const difference = Math.abs((fix.heading - bearing + 540) % 360 - 180);
  if (difference > navigationSafetyPolicy.headingDegrees) return emptyNavigationSafety;
  const applicable = (item: Zone | Event) => item.legIndex === legIndex && item.vehicle === route.vehicle
    && Date.parse(item.validFrom) <= now && Date.parse(item.validUntil) > now && Date.parse(item.source.verifiedAt) <= now;
  const zones = safety.speedZones.filter(item => applicable(item) && position.alongMeters + fix.accuracy >= item.fromMeters && position.alongMeters - fix.accuracy < item.toMeters);
  // The entire GPS uncertainty interval must be inside one unambiguous known limit.
  const limits = new Set(zones.map(item => item.limitKmh));
  const speedLimit = limits.size === 1 ? zones.find(item => position.alongMeters - fix.accuracy >= item.fromMeters && position.alongMeters + fix.accuracy < item.toMeters) ?? null : null;
  const warning = route.vehicle === "DRIVE" ? navigationSafetyPolicy.carWarningMeters : navigationSafetyPolicy.motorcycleWarningMeters;
  const events = safety.events.filter(item => applicable(item) && item.atMeters >= position.alongMeters + fix.accuracy && item.atMeters - position.alongMeters <= warning)
    .map(item => { const distanceMeters = item.atMeters - position.alongMeters;
      return { ...item, distanceMeters, text: `${navigationEventLabels[item.type]}${item.limitKmh === null ? "" : ` ${item.limitKmh} km/h`}, phía trước khoảng ${formatMeters(distanceMeters)}.` }; })
    .sort((a,b) => a.distanceMeters-b.distanceMeters);
  return { speedLimit, overspeed: speedLimit !== null && fix.speedKmh !== null && fix.speedKmh > speedLimit.limitKmh, events };
}
