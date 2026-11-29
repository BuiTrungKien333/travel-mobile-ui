import { QueryClientProvider } from "@tanstack/react-query";
import { View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { ConnectedNavigationScreen } from "../../../src/features/navigation/screens/navigation-screen";
import { queryClient } from "../../../src/services/api/query-client";
import { apiClient } from "../../../src/services/api/client";
import { authQueryKeys } from "../../../src/features/auth/api/auth-query-keys";
import { tripDayWaypointKey } from "../../../src/features/trip/utils/trip-day-route-state";
import { AppText } from "../../../src/components/ui/app-text";
import type { ItineraryResponse } from "../../../src/features/trip/api/itinerary-types";

// QA entry only: cached trip geometry, no account token or backend requests.
const owner = "55000000-0000-4000-8000-000000000001", tripId = "55000000-0000-4000-8000-000000000002";
const day: ItineraryResponse["days"][number] = { date: "2026-11-25", stops: [
  { id: owner, placeId: owner, name: "Điểm A QA", latitude: 16, longitude: 108, sequence: 0 },
  { id: tripId, placeId: tripId, name: "Điểm B QA", latitude: 16.002, longitude: 108, sequence: 1 },
].map(stop => ({ ...stop, address: null, category: null, arrivalTime: null, durationMinutes: 60,
  note: null, distanceFromPreviousKm: null, travelMinutesFromPrevious: null })) };
apiClient.interceptors.request.use(() => { throw new Error("S6_SAVED_TRIP_API_BLOCKED"); });
queryClient.setQueryData(authQueryKeys.profile, { id: owner });
queryClient.setQueryData(["trip-day-routes", owner, tripId, day.date, "DRIVE", tripDayWaypointKey(day)], {
  status: "READY", placeIds: day.stops.map(stop => stop.placeId),
  route: { encodedPolyline: "__t`B_wdrSgE?gE?", distanceMeters: 220, durationSeconds: 60,
    legs: [{ distanceMeters: 220, durationSeconds: 60 }] },
});
export default function SavedTrip() {
  return <QueryClientProvider client={queryClient}><View style={{ flex: 1 }}>
    <StatusBar style="dark" />
    <AppText variant="caption">{"QA · TUYẾN LỊCH TRÌNH ĐÃ VẼ GIẢ LẬP"}</AppText>
    <ConnectedNavigationScreen entry={{ kind: "trip", tripId, date: day.date }} day={day} />
  </View></QueryClientProvider>;
}
