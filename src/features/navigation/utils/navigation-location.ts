import { z } from "zod";
export const navigationGps = { maximumAgeMs: 15000, futureToleranceMs: 2000, maximumAccuracyMeters: 30,
  minimumHeadingSpeed: 2, maximumSpeedMetersPerSecond: 100, maximumRouteDistance: 35, ambiguityDistance: 50,
  stationaryMovementMeters: 5, arrivalDistanceMeters: 25, arrivalRouteDistanceMeters: 12, arrivalDwellMs: 5000 } as const;
const rawFix = z.object({ timestamp: z.number().nonnegative(), coords: z.object({
  latitude: z.number().min(7).max(24), longitude: z.number().min(102).max(114), accuracy: z.number().min(0).max(navigationGps.maximumAccuracyMeters),
  speed: z.unknown().optional(), heading: z.unknown().optional(),
}) });
export type NavigationFix = { timestamp: number; latitude: number; longitude: number; accuracy: number; speedKmh: number | null; heading: number | null };
type Position = { latitude: number; longitude: number };
const earthRadius = 6371000, radians = Math.PI / 180;
export function distanceMeters(a: Position, b: Position): number {
  const lat = Math.sin((b.latitude - a.latitude) * radians / 2), lon = Math.sin((b.longitude - a.longitude) * radians / 2);
  return 2 * earthRadius * Math.asin(Math.min(1, Math.sqrt(lat * lat + Math.cos(a.latitude * radians) * Math.cos(b.latitude * radians) * lon * lon)));
}
export function readNavigationFix(input: unknown, now: number): NavigationFix | null {
  const parsed = rawFix.safeParse(input);
  if (!parsed.success || now - parsed.data.timestamp > navigationGps.maximumAgeMs || parsed.data.timestamp - now > navigationGps.futureToleranceMs) return null;
  const { timestamp, coords } = parsed.data;
  const speed = typeof coords.speed === "number" && Number.isFinite(coords.speed) && coords.speed >= 0 && coords.speed <= navigationGps.maximumSpeedMetersPerSecond ? coords.speed : null;
  const heading = speed !== null && speed >= navigationGps.minimumHeadingSpeed && typeof coords.heading === "number" && Number.isFinite(coords.heading) && coords.heading >= 0 && coords.heading < 360 ? coords.heading : null;
  return { timestamp, latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy, speedKmh: speed === null ? null : speed * 3.6, heading };
}
export function geometryDistances(geometry: Position[]): number[] {
  const lengths = [0];
  for (let index = 1; index < geometry.length; index++) lengths.push(lengths[index - 1] + distanceMeters(geometry[index - 1], geometry[index]));
  return lengths;
}
/** Projection estimates instruction distance; the displayed GPS marker is never snapped. */
export function projectOnLeg(leg: { geometry: Position[] }, fix: Position & { accuracy?: number }, lengths = geometryDistances(leg.geometry)) {
  const candidates: { alongMeters: number; totalMeters: number; distanceFromRoute: number; geometryIndex: number }[] = [];
  const scale = Math.cos(fix.latitude * radians) * earthRadius * radians;
  for (let index = 0; index < leg.geometry.length - 1; index++) {
    const a = leg.geometry[index], b = leg.geometry[index + 1];
    const ax = (a.longitude - fix.longitude) * scale, ay = (a.latitude - fix.latitude) * earthRadius * radians;
    const bx = (b.longitude - fix.longitude) * scale, by = (b.latitude - fix.latitude) * earthRadius * radians;
    const dx = bx - ax, dy = by - ay, squared = dx * dx + dy * dy;
    const fraction = squared === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / squared));
    candidates.push({ alongMeters: lengths[index] + fraction * (lengths[index + 1] - lengths[index]), totalMeters: lengths[lengths.length - 1],
      distanceFromRoute: Math.hypot(ax + fraction * dx, ay + fraction * dy), geometryIndex: index + fraction });
  }
  let nearest = candidates[0];
  for (const candidate of candidates) if (candidate.distanceFromRoute < nearest.distanceFromRoute) nearest = candidate;
  if (!nearest) return null;
  const ambiguous = candidates.some(item => Math.abs(item.geometryIndex - nearest.geometryIndex) > 1.1
      && item.distanceFromRoute <= nearest.distanceFromRoute + Math.max(8, fix.accuracy ?? 8)
      && Math.abs(item.alongMeters - nearest.alongMeters) > navigationGps.ambiguityDistance);
  return { nearest, ambiguous };
}
export function locateOnLeg(leg: { geometry: Position[] }, fix: Position & { accuracy?: number }, lengths = geometryDistances(leg.geometry)) {
  const projection = projectOnLeg(leg, fix, lengths);
  return projection && !projection.ambiguous && projection.nearest.distanceFromRoute <= navigationGps.maximumRouteDistance ? projection.nearest : null;
}
