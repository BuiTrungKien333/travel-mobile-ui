// Local UI stand-in only. No production authentication, database, or provider calls.
const http = require("node:http");
const fixture = require("./route.json");
const user = { id: "10000000-0000-4000-8000-000000000001", email: "navigation@example.invalid", fullName: "Kiểm thử S2", role: "USER" };
const token = "navigation-native-test";
const auth = { accessToken: token, refreshToken: "navigation-native-refresh-test", tokenType: "Bearer", expiresIn: 1800000, user };
const counts = {};
const envelope = data => ({ success: true, data });
const context = () => ({ serverTime: new Date().toISOString(), evaluatedDate: "2026-11-23" });
const close = (a, b) => a && typeof a.latitude === "number" && typeof a.longitude === "number"
  && Math.abs(a.latitude - b.latitude) < .0005 && Math.abs(a.longitude - b.longitude) < .0005;
const send = (res, status, body) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
http.createServer((req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    counts[url.pathname] = (counts[url.pathname] || 0) + 1;
    if (url.pathname === "/__stats") return send(res, 200, counts);
    if (url.pathname === "/actuator/health") return send(res, 200, { status: "UP" });
    let body = req.body;
    if (Buffer.isBuffer(body) || typeof body === "string") body = JSON.parse(String(body));
    if (url.pathname === "/api/v1/auth/login" && req.method === "POST")
      return body?.email === user.email && body?.password === "NavigationTest123@"
        ? send(res, 200, envelope(auth)) : send(res, 401, { code: "AUTH_001" });
    if (url.pathname === "/api/v1/auth/refresh" && req.method === "POST")
      return body?.refreshToken === auth.refreshToken ? send(res, 200, envelope(auth)) : send(res, 401, { code: "AUTH_001" });
    if (url.pathname === "/api/v1/auth/logout") return send(res, 200, envelope(null));
    if (req.headers.authorization !== `Bearer ${token}`) return send(res, 401, { code: "AUTH_001" });
    if (url.pathname === "/api/v1/users/me" && req.method === "GET") return send(res, 200, envelope(user));
    if (url.pathname === "/api/v1/home/dashboard") return send(res, 200, envelope({ state: "NEW", selectedTrip: null,
      dayIndex: null, todayStopCount: 0, nextStop: null, firstEmptyDay: null, footprint: { provinces: 0, places: 0, hasHistory: false }, recentPhotos: [], context: context() }));
    if (url.pathname === "/api/v1/trips" && req.method === "GET") return send(res, 200, envelope({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0, context: context() }));
    if (url.pathname === "/api/v1/navigation/places" && req.method === "GET") {
      const query = (url.searchParams.get("query") || "").trim().toLowerCase();
      if (query.length < 2 || query.length > 200) return send(res, 400, { code: "COMMON_003" });
      const point = fixture.waypoints[1];
      const result = /h[aà]\s*n[oộ]i|hanoi/.test(query) ? [{ providerPlaceId: "s2-public-fixture", name: point.name,
        address: "Mẫu tuyến công khai Hà Nội", latitude: point.latitude, longitude: point.longitude, category: "test-fixture" }] : [];
      return send(res, 200, envelope(result));
    }
    if (url.pathname === "/api/v1/navigation/routes" && req.method === "POST") {
      if (!body || !["DRIVE", "TWO_WHEELER"].includes(body.vehicle) || !close(body.origin, fixture.waypoints[0])
          || body.trip || !Array.isArray(body.destinations) || body.destinations.length !== 1 || !close(body.destinations[0], fixture.waypoints[1]))
        return send(res, 400, { code: "COMMON_003" });
      if (body.vehicle !== "DRIVE") return send(res, 503, { code: "NAV_001" });
      const route = JSON.parse(JSON.stringify(fixture)); route.generatedAt = new Date().toISOString();
      route.waypoints[0] = body.origin; route.waypoints[1] = body.destinations[0];
      return send(res, 200, envelope(route));
    }
    return send(res, 404, { code: "COMMON_004" });
  } catch { return send(res, 400, { code: "COMMON_003" }); }
}).listen(Number(process.env.PORT || 18766), "127.0.0.1");
