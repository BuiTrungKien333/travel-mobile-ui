// Contract fixture only: public sample coordinates, no account or provider traffic.
const http = require("node:http");
const { Buffer } = require("node:buffer");
const fixture = require("./route.json");
const tripId = "11000000-0000-4000-8000-000000000001";
const placeId = "11000000-0000-4000-8000-000000000002";
const start = fixture.waypoints[0], visit = fixture.waypoints[1];
const hotel = { name: "Khách sạn kiểm thử", latitude: (start.latitude + visit.latitude) / 2, longitude: (start.longitude + visit.longitude) / 2 };
const send = (res, status, body) => {
  console.log(JSON.stringify({ kind: "response", status }));
  res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(body));
};
http.createServer(async (req, res) => {
  if (req.url === "/actuator/health") return send(res, 200, { status: "UP" });
  if (req.url !== "/api/v1/navigation/routes" || req.method !== "POST") return send(res, 501, { code: "UNMODELED_REQUEST" });
  if (req.headers.authorization !== "Bearer navigation-native-test") return send(res, 401, { code: "AUTH_001" });
  try {
    let raw = req.body;
    if (raw === undefined) {
      raw = "";
      for await (const chunk of req) {
        raw += String(chunk);
        if (raw.length > 16384) return send(res, 413, { code: "INVALID_ITINERARY" });
      }
    }
    const body = typeof raw === "string" || Buffer.isBuffer(raw) ? JSON.parse(String(raw)) : raw;
    const trip = body?.trip;
    if (trip?.tripId !== tripId || trip.date !== "2026-11-29" || JSON.stringify(trip.expectedPlaceIds) !== JSON.stringify([placeId]))
      return send(res, 409, { code: "NAV_003" });
    if (!["DRIVE", "TWO_WHEELER"].includes(body.vehicle) || ![0, 1].includes(trip.nextStopIndex)
        || trip.includeDayOrigin && trip.nextStopIndex !== 0 || !Number.isFinite(body.origin?.latitude) || !Number.isFinite(body.origin?.longitude))
      return send(res, 400, { code: "INVALID_ITINERARY" });
    const waypoints = [body.origin, ...(trip.includeDayOrigin ? [hotel] : []), ...(trip.nextStopIndex === 0 ? [visit] : []), hotel];
    const legs = waypoints.slice(1).map((point, index) => ({ distanceMeters: 1000, durationSeconds: 60,
      geometry: [waypoints[index], point], steps: [
        { fromIndex: 0, toIndex: 1, distanceMeters: 1000, durationSeconds: 60, maneuver: { type: "Straight", streets: [], roundaboutExit: null } },
        { fromIndex: 1, toIndex: 1, distanceMeters: 0, durationSeconds: 0, maneuver: { type: "DestinationReached", streets: [], roundaboutExit: null } },
      ] }));
    return send(res, 200, { success: true, data: { ...fixture, generatedAt: new Date().toISOString(), vehicle: body.vehicle,
      waypoints, placeIds: trip.nextStopIndex === 0 ? [placeId] : [], legs,
      distanceMeters: legs.length * 1000, durationSeconds: legs.length * 60 } });
  } catch { return send(res, 400, { code: "INVALID_ITINERARY" }); }
}).listen(Number(process.env.PORT || 18766), "127.0.0.1");
