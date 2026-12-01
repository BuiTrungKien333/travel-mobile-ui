import { ApiError } from "@/services/api/api-error";
import { apiClient } from "@/services/api/client";
import { authSession } from "@/features/auth/services/auth-session";
import { useAuthStore } from "@/store/use-auth-store";
import { mapsApi } from "@/features/trip/api/maps-api";
import type { PlaceSearchResult } from "@/features/trip/api/maps-types";
import { NAVIGATION_ENABLED } from "../navigation-config";
import { navigationEnvelopeSchema, navigationPointSchema, navigationRequestSchema } from "../types/navigation-contract";
import { distanceMeters } from "../utils/navigation-location";
import type { NavigationRequest, NavigationRoute } from "../types/navigation-contract";
function begin(signal?: AbortSignal) {
  if (useAuthStore.getState().status !== "authenticated" || !authSession.getAccessToken()) throw new ApiError("AUTH_001", 401);
  if (!NAVIGATION_ENABLED) throw new ApiError("NAV_001", 503);
  if (signal?.aborted) throw new ApiError("CANCELLED");
  return authSession.getVersion();
}
function current(version: number, signal?: AbortSignal) {
  if (signal?.aborted || version !== authSession.getVersion() || useAuthStore.getState().status !== "authenticated") throw new ApiError("CANCELLED");
}
const invalid = () => new ApiError("INVALID_NAVIGATION");
export const navigationApi = {
  async online(signal: AbortSignal): Promise<boolean> {
    const version = begin(signal);
    try {
      // shortcut: backend reachability is conservative; provider availability is handled by route errors.
      const response = await apiClient.get<unknown>("/actuator/health", { signal, timeout: 5000 });
      current(version, signal);
      return !!response.data && typeof response.data === "object" && "status" in response.data && response.data.status === "UP";
    } catch {
      current(version, signal);
      return false;
    }
  },
  async route(input: NavigationRequest, signal?: AbortSignal): Promise<NavigationRoute> {
    const version = begin(signal);
    const request = navigationRequestSchema.safeParse(input);
    if (!request.success) throw invalid();
    const response = await apiClient.post<unknown>("/api/v1/navigation/routes", request.data, { signal, timeout: 35000 });
    current(version, signal);
    const parsed = navigationEnvelopeSchema.safeParse(response.data);
    if (!parsed.success) throw invalid();
    const route = parsed.data.data;
    if (route.vehicle !== request.data.vehicle || distanceMeters(route.waypoints[0], request.data.origin) > 1) throw invalid();
    if (request.data.destinations) {
      if (route.placeIds.length || route.waypoints.length !== request.data.destinations.length + 1
          || request.data.destinations.some((point, index) => distanceMeters(point, route.waypoints[index + 1]) > 1)) throw invalid();
    } else if (request.data.trip) {
      const expected = request.data.trip.expectedPlaceIds.slice(request.data.trip.nextStopIndex);
      const originLegs = request.data.trip.includeDayOrigin ? 1 : 0;
      if (expected.length !== route.placeIds.length || expected.some((id, index) => route.placeIds[index] !== id)
          || route.waypoints.length < expected.length + originLegs + 1 || route.waypoints.length > expected.length + originLegs + 2) throw invalid();
    }
    if (route.legs.some((leg, index) => distanceMeters(leg.geometry[0], route.waypoints[index]) > 250
        || distanceMeters(leg.geometry[leg.geometry.length - 1], route.waypoints[index + 1]) > 250)) throw invalid();
    return route;
  },
  async search(query: string, signal?: AbortSignal): Promise<PlaceSearchResult[]> {
    const version = begin(signal);
    const text = query.trim();
    if (text.length < 2 || text.length > 200 || /[\u0000-\u001f\u007f]/.test(text)) throw invalid();
    const places = await mapsApi.searchPlaces(text, undefined, undefined, signal);
    current(version, signal);
    return places.filter(place => navigationPointSchema.safeParse(place).success).slice(0, 15);
  },
};
