import { navigationFixture } from "./navigation-fixture.ts";
export function safetyFixture() {
  const route = navigationFixture().data;
  return { ...route, safety: { routeId: route.routeId,
    speedZones: [{ id: "zone", legIndex: 0, fromMeters: 50, toMeters: 180, limitKmh: 40, vehicle: "TWO_WHEELER",
      validFrom: "2026-11-23T00:00:00Z", validUntil: "2026-11-24T00:00:00Z",
      source: { id: "survey", title: "Nguồn thử nghiệm", url: "https://example.test/evidence", license: "Test fixture only", attribution: "Fixture", verifiedAt: "2026-11-23T00:00:00Z" } }],
    events: [{ id: "camera", type: "SPEED_CAMERA", legIndex: 0, atMeters: 160, limitKmh: null, vehicle: "TWO_WHEELER",
      validFrom: "2026-11-23T00:00:00Z", validUntil: "2026-11-24T00:00:00Z",
      source: { id: "survey", title: "Nguồn thử nghiệm", url: "https://example.test/evidence", license: "Test fixture only", attribution: "Fixture", verifiedAt: "2026-11-23T00:00:00Z" } }],
  } };
}
