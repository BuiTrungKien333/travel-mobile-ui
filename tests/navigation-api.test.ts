import assert from "node:assert/strict";
import { test } from "node:test";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";
import { navigationFixture } from "./helpers/navigation-fixture.ts";

function harness() {
  let version = 1, token: string | null = "test-token";
  const calls: { method: string; url: string; body: unknown; options: { signal?: AbortSignal } }[] = [];
  let reply: () => Promise<unknown> = async () => navigationFixture();
  const load = tripModuleLoader({
    "@/features/auth/services/auth-session": { authSession: { getAccessToken: () => token, getVersion: () => version } },
    "@/store/use-auth-store": { useAuthStore: { getState: () => ({ status: token ? "authenticated" : "anonymous" }) } },
    "../navigation-config": { NAVIGATION_ENABLED: true },
    "@/services/api/client": { apiClient: {
      post: async (url: string, body: unknown, options: { signal?: AbortSignal }) => { calls.push({ method: "POST", url, body, options }); return { data: await reply() }; },
      get: async (url: string, options: { signal?: AbortSignal }) => { calls.push({ method: "GET", url, body: null, options }); return { data: await reply() }; },
    } },
  }, { AbortController });
  const { navigationApi } = load<typeof import("../src/features/navigation/api/navigation-api.ts")>("src/features/navigation/api/navigation-api.ts");
  return { navigationApi, calls, logout() { version++; token = null; }, setReply(next: typeof reply) { reply = next; } };
}
const request = () => ({ origin: { latitude: 16, longitude: 108 }, vehicle: "DRIVE" as const, destinations: [{ latitude: 16.002, longitude: 108 }] });

test("quick search uses the shared place endpoint and omits non-routable results", async () => {
  const h = harness();
  const valid = { providerPlaceId: "place-1", name: "Hà Nội", address: null, latitude: 21, longitude: 105, category: null };
  h.setReply(async () => ({ success: true, data: [valid, { ...valid, latitude: null, longitude: null }] }));
  const controller = new AbortController();
  const results = await h.navigationApi.search(" Hà Nội ", controller.signal);
  assert.equal(h.calls[0].url, "/api/v1/places/search");
  assert.equal(h.calls[0].options.signal, controller.signal);
  assert.equal(results.length, 1);
  assert.equal(results[0].providerPlaceId, valid.providerPlaceId);
});

test("saved day response retains the initial origin and return legs around the saved visits", async () => {
  const h = harness(), fixture = navigationFixture(), id = "11000000-0000-4000-8000-000000000002";
  const hotel = { name: "Khách sạn", latitude: 16.002, longitude: 108 };
  fixture.data.placeIds = [id];
  fixture.data.waypoints = [fixture.data.waypoints[0], hotel, { name: "Điểm tham quan", latitude: 16.004, longitude: 108 }, hotel];
  fixture.data.legs = fixture.data.waypoints.slice(1).map((point, index) => ({ ...fixture.data.legs[0],
    geometry: [fixture.data.waypoints[index], { latitude: (fixture.data.waypoints[index].latitude + point.latitude) / 2, longitude: 108 }, point] }));
  fixture.data.distanceMeters *= 3; fixture.data.durationSeconds *= 3;
  h.setReply(async () => fixture);
  const route = await h.navigationApi.route({ origin: fixture.data.waypoints[0], vehicle: "DRIVE", trip: {
    tripId: id, date: "2026-11-29", expectedPlaceIds: [id], nextStopIndex: 0, includeDayOrigin: true,
  } });
  assert.equal(route.legs.length, 3); assert.equal(route.waypoints[1].name, "Khách sạn");
  assert.equal(route.waypoints.at(-1)?.name, "Khách sạn");
});

test("S3 reachability checks backend health without a routing/provider call", async () => {
  for (const status of ["UP", "DOWN"]) {
    const h = harness(); h.setReply(async () => ({ status }));
    const controller = new AbortController();
    assert.equal(await h.navigationApi.online(controller.signal), status === "UP");
    assert.equal(h.calls.length, 1); assert.equal(h.calls[0].method, "GET");
    assert.equal(h.calls[0].url, "/actuator/health"); assert.equal(h.calls[0].options.signal, controller.signal);
  }
  const offline = harness(); offline.setReply(async () => { throw new Error("offline"); });
  assert.equal(await offline.navigationApi.online(new AbortController().signal), false);
});
test("S3 cancelled or prior-account health results never permit routing", async () => {
  const h = harness(); const controller = new AbortController(); let release: (value: unknown) => void = () => {};
  h.setReply(() => new Promise(resolve => { release = resolve; }));
  const pending = h.navigationApi.online(controller.signal); h.logout(); release({ status: "UP" });
  await assert.rejects(pending, { code: "CANCELLED" });
});

test("S2 client calls authenticated S1 endpoint with the cancellation signal", async () => {
  const h = harness(); const controller = new AbortController();
  const route = await h.navigationApi.route(request(), controller.signal);
  assert.equal(route.vehicle, "DRIVE");
  assert.equal(h.calls[0].url, "/api/v1/navigation/routes");
  assert.equal(h.calls[0].options.signal, controller.signal);
});
test("AUTH-01/S2 client rejects anonymous or invalid input before HTTP", async () => {
  const h = harness(); h.logout();
  await assert.rejects(h.navigationApi.route(request()), { code: "AUTH_001" });
  await assert.rejects(h.navigationApi.search("Hà Nội"), { code: "AUTH_001" });
  assert.equal(h.calls.length, 0);
  const logged = harness();
  await assert.rejects(logged.navigationApi.route({ ...request(), destinations: [] }), { code: "INVALID_NAVIGATION" });
  assert.equal(logged.calls.length, 0);
});
test("FLOW-04/S2 client refuses another vehicle, order or route geometry", async () => {
  for (const change of ["mode", "order", "geometry"]) {
    const h = harness(); const fixture = navigationFixture();
    if (change === "mode") fixture.data.vehicle = "TWO_WHEELER";
    if (change === "order") fixture.data.waypoints.reverse();
    if (change === "geometry") fixture.data.legs[0].geometry[2].longitude = 109;
    h.setReply(async () => fixture);
    await assert.rejects(h.navigationApi.route(request()), { code: "INVALID_NAVIGATION" });
  }
});
test("LIFE-03/S2 ignores a successful response from a prior account or cancelled request", async () => {
  for (const change of ["logout", "cancel"]) {
    const h = harness(); const controller = new AbortController();
    let release: (value: unknown) => void = () => {};
    h.setReply(() => new Promise(resolve => { release = resolve; }));
    const pending = h.navigationApi.route(request(), controller.signal);
    if (change === "logout") h.logout(); else controller.abort();
    release(navigationFixture());
    await assert.rejects(pending, { code: "CANCELLED" });
  }
});
