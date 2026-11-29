export function navigationFixture() {
  return {
    success: true,
    data: {
      routeId: "11000000-0000-4000-8000-000000000001",
      generatedAt: "2026-11-23T10:00:00Z",
      vehicle: "DRIVE",
      waypoints: [
        { name: null, latitude: 16, longitude: 108 },
        { name: "Điểm đến", latitude: 16.002, longitude: 108 },
      ],
      placeIds: [],
      distanceMeters: 220,
      durationSeconds: 60,
      provider: "geoapify-routing",
      preference: "FASTEST_AVAILABLE",
      dataAvailability: { speedLimits: "UNKNOWN", roadAlerts: "UNKNOWN" },
      attributions: ["Powered by Geoapify", "© OpenStreetMap contributors"],
      legs: [{
        distanceMeters: 220,
        durationSeconds: 60,
        geometry: [
          { latitude: 16, longitude: 108 },
          { latitude: 16.001, longitude: 108 },
          { latitude: 16.002, longitude: 108 },
        ],
        steps: [
          { fromIndex: 0, toIndex: 1, distanceMeters: 110, durationSeconds: 30,
            maneuver: { type: "StartAt", streets: ["Đường thử"], roundaboutExit: null } },
          { fromIndex: 1, toIndex: 2, distanceMeters: 110, durationSeconds: 30,
            maneuver: { type: "Right", streets: ["Đường thử"], roundaboutExit: null } },
          { fromIndex: 2, toIndex: 2, distanceMeters: 0, durationSeconds: 0,
            maneuver: { type: "DestinationReached", streets: [], roundaboutExit: null } },
        ],
      }],
    },
  };
}
