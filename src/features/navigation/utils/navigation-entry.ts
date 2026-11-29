import type { NavigationVehicle } from "../types/navigation-contract.ts";
import type { NavigationTarget } from "../services/foreground-navigation.ts";
import { z } from "zod";
import { navigationPointSchema } from "../types/navigation-contract.ts";
export type NavigationEntry =
  | { kind: "quick" }
  | { kind: "trip"; tripId: string; date: string }
  | { kind: "place"; tripId: string; placeId: string };
export function parseNavigationEntry(params: {
  tripId?: string | string[];
  date?: string | string[];
  placeId?: string | string[];
}): NavigationEntry | null {
  if (params.tripId === undefined && params.date === undefined && params.placeId === undefined) return { kind: "quick" };
  if (params.placeId !== undefined) {
    if (params.date !== undefined) return null;
    const parsed = z.object({ tripId: z.guid(), placeId: z.guid() }).safeParse(params);
    return parsed.success ? { kind: "place", tripId: parsed.data.tripId, placeId: parsed.data.placeId } : null;
  }
  const parsed = z.object({ tripId: z.guid(), date: z.iso.date() }).safeParse(params);
  return parsed.success ? { kind: "trip", ...parsed.data } : null;
}
export function buildTripTarget(entry: Extract<NavigationEntry, { kind: "trip" }>, day: {
  stops: { placeId: string; latitude: number | null; longitude: number | null }[];
  settings?: { returnToStart: boolean; origin: { latitude: number | null; longitude: number | null } | null } | null;
}, vehicle: NavigationVehicle, nextStopIndex = 0): NavigationTarget | null {
  if (!day.stops.length || nextStopIndex < 0 || nextStopIndex > day.stops.length
      || nextStopIndex === day.stops.length && !day.settings?.returnToStart || !Number.isInteger(nextStopIndex)
      || day.stops.length - nextStopIndex + Number(day.settings?.returnToStart ?? false) > 24
      || day.stops.some(stop => !z.guid().safeParse(stop.placeId).success || !navigationPointSchema.safeParse(stop).success)
      || day.settings?.returnToStart && !navigationPointSchema.safeParse(day.settings.origin).success) return null;
  return { vehicle, trip: { tripId: entry.tripId, date: entry.date, nextStopIndex,
    expectedPlaceIds: day.stops.map(stop => stop.placeId) } };
}
