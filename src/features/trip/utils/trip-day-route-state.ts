import type { DaySettings } from "../api/itinerary-types";
import type { DayRoute } from "../api/trip-day-route";

type RouteDay = { stops: { placeId: string; latitude: number | null; longitude: number | null }[]; settings?: DaySettings | null };
export function tripDayWaypointKey(day: RouteDay | undefined) {
  return (day?.stops ?? []).map(stop => `${stop.placeId}:${stop.latitude},${stop.longitude}`).join(";")
    + JSON.stringify({ origin: day?.settings?.origin ? [day.settings.origin.latitude, day.settings.origin.longitude] : null,
      returnToStart: day?.settings?.returnToStart ?? false });
}
export function matchingTripDayRoute(day: Pick<RouteDay, "stops"> | undefined,
  result: { status: string; route: DayRoute | null; placeIds?: string[] } | undefined): DayRoute | undefined {
  return day && result?.status === "READY" && result.placeIds?.length === day.stops.length
    && result.placeIds.every((id, index) => id === day.stops[index].placeId) ? result.route ?? undefined : undefined;
}
