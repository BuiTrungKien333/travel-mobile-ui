import assert from "node:assert/strict";
import { test } from "node:test";
import { tripModuleLoader } from "./helpers/load-trip-module.ts";
import { navigationFixture } from "./helpers/navigation-fixture.ts";
import type { NavigationRequest, NavigationRoute } from "../src/features/navigation/types/navigation-contract.ts";

function routeFor(request: NavigationRequest): NavigationRoute {
  const fixture = navigationFixture().data;
  const stops = [{ name: "B", latitude: 16.002, longitude: 108 }, { name: "C", latitude: 16.004, longitude: 108 }].slice(request.trip?.nextStopIndex ?? 0);
  const points = request.destinations ?? [...(request.trip?.includeDayOrigin ? [{ name: "Khách sạn", latitude: 16.001, longitude: 108 }] : []), ...stops];
  const waypoints = [request.origin, ...points];
  return { ...fixture, vehicle: request.vehicle, waypoints,
    placeIds: request.trip?.expectedPlaceIds.slice(request.trip.nextStopIndex) ?? [],
    distanceMeters: points.length * 220, durationSeconds: points.length * 60,
    legs: points.map((point, index) => ({ ...fixture.legs[0], geometry: [waypoints[index],
      { latitude: (waypoints[index].latitude + point.latitude) / 2, longitude: (waypoints[index].longitude + point.longitude) / 2 }, point] })),
  } as NavigationRoute;
}
const target = { vehicle: "TWO_WHEELER" as const, destinations: [
  { name: "B", latitude: 16.002, longitude: 108 }, { name: "C", latitude: 16.004, longitude: 108 },
] };
const tripTarget = { vehicle: "DRIVE" as const, trip: { tripId: "11000000-0000-4000-8000-000000000001", date: "2026-11-23", nextStopIndex: 0,
  expectedPlaceIds: ["11000000-0000-4000-8000-000000000002", "11000000-0000-4000-8000-000000000003"] } };
function harness() {
  let now = 1000000, online = true, foreground = true, identity: string | null = "A:1";
  let currentLatitude = 16, currentLongitude = 108, probes = 0, failWatch = false;
  const requests: { request: NavigationRequest; signal: AbortSignal }[] = [];
  const watches: { receive: (value: unknown) => void; removed: boolean }[] = [];
  const speech: string[] = [];
  const load = tripModuleLoader({}, { AbortController });
  const { ForegroundNavigation } = load<typeof import("../src/features/navigation/services/foreground-navigation.ts")>("src/features/navigation/services/foreground-navigation.ts");
  const { ApiError } = load<typeof import("../src/services/api/api-error.ts")>("src/services/api/api-error.ts");
  let response = async (request: NavigationRequest) => routeFor(request);
  const raw = (latitude = currentLatitude, longitude = currentLongitude, accuracy = 8) => ({ timestamp: now, coords: { latitude, longitude, accuracy, speed: 10, heading: 0 } });
  const runtime = new ForegroundNavigation({ enabled: true, identity: () => identity, foreground: () => foreground, now: () => now,
    permission: async () => "granted", services: async () => true, currentFix: async () => raw(),
    watch: async receive => { if (failWatch) { failWatch = false; throw new Error("native watch failed"); } const watch = { receive, removed: false }; watches.push(watch); return { remove() { watch.removed = true; } }; },
    online: async () => { probes++; return online; },
    route: async (request, signal) => { requests.push({ request: JSON.parse(JSON.stringify(request)) as NavigationRequest, signal }); return response(request); },
    speech: { available: async () => true, speak: text => { speech.push(text); }, stop: async () => {} },
  });
  const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
  return { runtime, requests, watches, speech, ApiError, flush,
    async start(input = target as import("../src/features/navigation/services/foreground-navigation.ts").NavigationTarget) { await runtime.preview(input); await runtime.start(); },
    async send(latitude: number, longitude = 108, elapsed = 3000, accuracy = 8) {
      now += elapsed; currentLatitude = latitude; currentLongitude = longitude;
      runtime.tick();
      watches[watches.length - 1].receive(raw(latitude, longitude, accuracy)); await flush();
    },
    async offRoute() { await this.send(16.0002, 108.002); await this.send(16.0003, 108.002); await this.send(16.0004, 108.002); },
    async arrive(latitude = 16.002) { await this.send(latitude, 108, 20000); await this.send(latitude, 108, 5000); },
    setOnline(value: boolean) { online = value; }, probes: () => probes,
    failNextWatch() { failWatch = true; },
    setResponse(value: typeof response) { response = value; },
    setCurrent(latitude: number, longitude = 108) { currentLatitude = latitude; currentLongitude = longitude; },
    advance(ms: number) { now += ms; runtime.tick(); },
    logout() { identity = null; runtime.reconcile(); }, background() { foreground = false; runtime.pause(); },
  };
}

test("REROUTE-01 persistent reliable deviation reroutes from latest GPS, retaining B,C and vehicle", async () => {
  const h = harness(); await h.start(); await h.offRoute();
  assert.equal(h.requests.length, 2);
  assert.equal(h.requests[1].request.origin.latitude, 16.0004);
  assert.equal(h.requests[1].request.origin.longitude, 108.002);
  assert.equal(h.requests[1].request.vehicle, "TWO_WHEELER");
  assert.deepEqual(h.requests[1].request.destinations, target.destinations);
  assert.equal(h.watches.length, 1); assert.equal(h.watches[0].removed, false);
});

test("live GPS publishes distance to the next turn independently of the remaining leg", async () => {
  const h = harness(); await h.start(); await h.send(16.0006, 108, 6000);
  const state = h.runtime.getSnapshot();
  assert.equal(state.gps, "ready");
  assert.ok(state.maneuverMeters != null && state.maneuverMeters > 40 && state.maneuverMeters < 50);
  assert.ok(state.remainingMeters != null && state.remainingMeters > state.maneuverMeters);
});
test("REROUTE-02 a lone outlier, weak GPS and ambiguous parallel geometry do not request a new route", async () => {
  const h = harness(); await h.start();
  await h.send(16.0001, 108.002); await h.send(16.0002);
  await h.send(16.0002, 108.002, 3000, 60); await h.send(16.0003, 108.002); await h.send(16.0004);
  assert.equal(h.requests.length, 1);
  const parallel = harness(); parallel.setResponse(async request => {
    const route = routeFor(request);
    route.legs[0].geometry = [{ latitude: 16, longitude: 108 }, { latitude: 16.002, longitude: 108 },
      { latitude: 16.002, longitude: 108.0001 }, { latitude: 16, longitude: 108.0001 }];
    return route;
  });
  await parallel.start();
  for (let i = 0; i < 4; i++) await parallel.send(16.001, 108.00005);
  assert.equal(parallel.requests.length, 1); assert.equal(parallel.runtime.getSnapshot().phase, "navigating");
});
test("REROUTE-03 one in-flight request and cooldown prevent request storms", async () => {
  const h = harness(); await h.start();
  let release: (value: NavigationRoute) => void = () => {};
  h.setResponse(() => new Promise(resolve => { release = resolve; }));
  await h.offRoute();
  for (let i = 0; i < 8; i++) await h.send(16.0004, 108.003, 1000);
  assert.equal(h.requests.length, 2);
  release(routeFor(h.requests[1].request)); await h.flush();
  await h.offRoute(); assert.equal(h.requests.length, 2);
});
test("REROUTE-04 old mode/target response cannot replace a newer preview", async () => {
  const h = harness(); await h.start(); let release: (value: NavigationRoute) => void = () => {};
  h.setResponse(() => new Promise(resolve => { release = resolve; })); await h.offRoute();
  const old = h.requests[1]; h.runtime.stop(); h.setCurrent(16); h.setResponse(async request => routeFor(request));
  await h.runtime.preview({ ...target, vehicle: "DRIVE", destinations: [target.destinations[1]] });
  release(routeFor(old.request)); await h.flush();
  assert.equal(old.signal.aborted, true); assert.equal(h.runtime.getSnapshot().route?.vehicle, "DRIVE");
  assert.equal(h.runtime.getSnapshot().route?.waypoints[1].name, "C");
});
test("REROUTE-05 unreachable backend keeps cached route and live GPS, without routing or retry loops", async () => {
  const h = harness(); await h.start(); const old = h.runtime.getSnapshot().route;
  h.setOnline(false); await h.offRoute();
  assert.equal(h.requests.length, 1); assert.equal(h.runtime.getSnapshot().route, old);
  assert.equal(h.runtime.getSnapshot().reroute, "offline"); assert.equal(h.runtime.getSnapshot().fix?.longitude, 108.002);
  for (let i = 0; i < 10; i++) await h.send(16.0004, 108.002, 5000);
  assert.equal(h.probes(), 2); assert.equal(h.requests.length, 1);
  h.setOnline(true); await h.runtime.retryReroute(); assert.equal(h.requests.length, 2);
});
test("REROUTE-06 transient errors keep old route; only an explicit, cooled-down retry is allowed", async () => {
  for (const code of ["TIMEOUT", "NETWORK", "NAV_002", "PLACE_004", "PLACE_005"]) {
    const h = harness(); await h.start(); const old = h.runtime.getSnapshot().route;
    h.setResponse(async () => { throw new h.ApiError(code, code === "NAV_002" ? 429 : 503); });
    await h.offRoute(); assert.equal(h.runtime.getSnapshot().route, old, code);
    assert.equal(h.runtime.getSnapshot().reroute, "failed", code);
    await h.runtime.retryReroute(); assert.equal(h.requests.length, 2, code);
    for (let i = 0; i < 12; i++) await h.send(16.0004, 108.002);
    assert.equal(h.requests.length, 2, code);
    h.setResponse(async request => routeFor(request)); await h.runtime.retryReroute();
    assert.equal(h.requests.length, 3, code);
  }
});
test("REROUTE-06 auth, forbidden and changed-itinerary failures stop guidance instead of retrying", async () => {
  for (const [code, status] of [["AUTH_001", 401], ["COMMON_002", 403], ["NAV_003", 409]] as const) {
    const h = harness(); await h.start(); h.setResponse(async () => { throw new h.ApiError(code, status); });
    await h.offRoute(); assert.equal(h.runtime.getSnapshot().phase, "error", code);
    assert.equal(h.runtime.getSnapshot().route, null, code); assert.equal(h.watches[0].removed, true, code);
    h.advance(60000); await h.runtime.retryReroute(); assert.equal(h.requests.length, 2);
  }
});
test("REROUTE-04 background, logout and returning to cached route discard pending reroutes", async () => {
  for (const action of ["background", "logout", "rejoin"] as const) {
    const h = harness(); await h.start(); const oldRoute = h.runtime.getSnapshot().route;
    let release: (value: NavigationRoute) => void = () => {};
    h.setResponse(() => new Promise(resolve => { release = resolve; })); await h.offRoute();
    const old = h.requests[1];
    if (action === "background") h.background(); else if (action === "logout") h.logout(); else await h.send(16.0005);
    release(routeFor(old.request)); await h.flush();
    assert.equal(old.signal.aborted, true, action);
    assert.equal(h.runtime.getSnapshot().route, action === "logout" ? null : oldRoute, action);
  }
});
test("ARRIVE-01/02/03 arrival waits for one explicit next action and follows cached next leg offline", async () => {
  const h = harness(); await h.start(); await h.arrive();
  assert.equal(h.runtime.getSnapshot().phase, "arrived"); assert.equal(h.runtime.getSnapshot().legIndex, 0);
  assert.equal(h.requests.length, 1); h.setOnline(false);
  await Promise.all([h.runtime.next(), h.runtime.next()]);
  assert.equal(h.runtime.getSnapshot().phase, "navigating"); assert.equal(h.runtime.getSnapshot().legIndex, 1);
  assert.equal(h.requests.length, 1); assert.equal(h.probes(), 1); assert.equal(h.watches.length, 2);
  await h.arrive(16.004); assert.equal(h.runtime.getSnapshot().phase, "arrived");
  await h.runtime.next(); assert.equal(h.runtime.getSnapshot().legIndex, 1);
  h.runtime.stop(); assert.equal(h.runtime.getSnapshot().phase, "idle"); assert.equal(h.requests.length, 1);
});
test("ARRIVE-03 next from a changed location uses fresh origin and only uncompleted destinations", async () => {
  const h = harness(); await h.start(); await h.arrive(); h.setCurrent(16.002, 108.002);
  await Promise.all([h.runtime.next(), h.runtime.next()]);
  assert.equal(h.requests.length, 2); assert.equal(h.requests[1].request.origin.longitude, 108.002);
  assert.deepEqual(h.requests[1].request.destinations, [target.destinations[1]]);
  assert.equal(h.runtime.getSnapshot().route?.waypoints[1].name, "C");
});
test("REROUTE-01 saved itinerary suffix preserves the entire order snapshot after a completed stop", async () => {
  const h = harness(); await h.start(tripTarget); await h.arrive(); await h.runtime.next();
  await h.offRoute(); assert.equal(h.requests.length, 2);
  assert.deepEqual(h.requests[1].request.trip, { ...tripTarget.trip, nextStopIndex: 1 });
  assert.equal(h.requests[1].request.destinations, undefined);
});
test("ARRIVE-04 a large instantaneous GPS jump cannot complete a leg", async () => {
  const h = harness(); await h.start(); await h.send(16.002, 108, 1); await h.send(16.002, 108, 5000);
  assert.notEqual(h.runtime.getSnapshot().phase, "arrived");
  assert.equal(h.runtime.getSnapshot().gps, "uncertain");
});

test("arriving at the saved day origin does not consume the first itinerary stop during rerouting", async () => {
  const h = harness(); await h.start({ ...tripTarget, trip: { ...tripTarget.trip, includeDayOrigin: true } });
  assert.equal(h.runtime.getSnapshot().route?.waypoints[1].name, "Khách sạn");
  await h.arrive(16.001); assert.equal(h.runtime.getSnapshot().phase, "arrived");
  await h.runtime.next(); await h.offRoute();
  assert.equal(h.requests.length, 2);
  assert.deepEqual(h.requests[1].request.trip, { ...tripTarget.trip, nextStopIndex: 0, includeDayOrigin: false });
  assert.equal(h.runtime.getSnapshot().route?.waypoints[1].name, "B");
});
test("ARRIVE-04 driving nearby on a parallel road outside the arrival corridor does not arrive", async () => {
  const h = harness(); await h.start();
  await h.send(16.002, 108.00018, 20000); await h.send(16.002, 108.00018, 5000);
  assert.notEqual(h.runtime.getSnapshot().phase, "arrived");
});

test("ARRIVE-03 offline next from elsewhere leaves the current stop waiting, without consuming it", async () => {
  const h = harness(); await h.start(); await h.arrive(); h.setCurrent(16.002, 108.002); h.setOnline(false);
  await h.runtime.next(); assert.equal(h.runtime.getSnapshot().phase, "arrived"); assert.equal(h.runtime.getSnapshot().legIndex, 0);
  assert.equal(h.requests.length, 1); assert.equal(h.runtime.getSnapshot().error, "NETWORK");
  h.setOnline(true); await h.runtime.next(); assert.equal(h.requests.length, 2);
  assert.deepEqual(h.requests[1].request.destinations, [target.destinations[1]]);
});
test("ARRIVE-03 native watch failure after advancing does not label the next stop already arrived", async () => {
  const h = harness(); await h.start(); await h.arrive(); h.failNextWatch();
  await h.runtime.next(); assert.equal(h.runtime.getSnapshot().phase, "error"); assert.equal(h.runtime.getSnapshot().legIndex, 1);
  await h.runtime.start(); assert.equal(h.runtime.getSnapshot().phase, "navigating");
  await h.arrive(16.004); assert.equal(h.runtime.getSnapshot().phase, "arrived"); assert.equal(h.requests.length, 1);
});
test("ARRIVE-03 stops at identical coordinates still need separate next actions and arrival dwell", async () => {
  const h = harness(); await h.start({ ...target, destinations: [target.destinations[0], { ...target.destinations[0], name: "C" }] });
  await h.arrive(); await h.runtime.next();
  assert.equal(h.runtime.getSnapshot().phase, "navigating"); assert.equal(h.runtime.getSnapshot().legIndex, 1);
  await h.send(16.002, 108, 1000); assert.equal(h.runtime.getSnapshot().phase, "navigating");
  await h.send(16.002, 108, 5000); assert.equal(h.runtime.getSnapshot().phase, "arrived"); assert.equal(h.requests.length, 1);
});
test("REROUTE-01 itinerary return leg remains routable after all saved places are completed", async () => {
  const h = harness(); const home = { name: "Điểm xuất phát", latitude: 16, longitude: 108 };
  h.setResponse(async request => {
    const route = routeFor(request), start = route.waypoints[route.waypoints.length - 1];
    const template = navigationFixture().data.legs[0];
    route.waypoints.push(home); route.legs.push({ ...template, geometry: [start, { latitude: (start.latitude + home.latitude) / 2, longitude: (start.longitude + home.longitude) / 2 }, home] });
    route.distanceMeters += 220; route.durationSeconds += 60;
    return route;
  });
  await h.start(tripTarget); await h.arrive(); await h.runtime.next(); await h.arrive(16.004); await h.runtime.next();
  assert.equal(h.runtime.getSnapshot().legIndex, 2); await h.offRoute();
  assert.equal(h.requests.length, 2); assert.deepEqual(h.requests[1].request.trip, { ...tripTarget.trip, nextStopIndex: 2 });
  assert.equal(h.runtime.getSnapshot().route?.waypoints[1].name, "Điểm xuất phát");
  assert.equal(h.runtime.getSnapshot().route?.legs.length, 1);
});
test("REROUTE-02 duplicate timestamps and large GPS gaps do not count as sustained deviation", async () => {
  const h = harness(); await h.start(); await h.send(16.0002, 108.002);
  for (let i = 0; i < 4; i++) await h.send(16.0002, 108.002, 0);
  await h.send(16.0003, 108.002, 20000); await h.send(16.0004, 108.002, 1000);
  assert.equal(h.requests.length, 1);
});
test("REROUTE-04 accepted response retains the newest raw GPS marker", async () => {
  const h = harness(); await h.start(); let release: (value: NavigationRoute) => void = () => {};
  h.setResponse(() => new Promise(resolve => { release = resolve; })); await h.offRoute();
  await h.send(16.0006, 108.003); release(routeFor(h.requests[1].request)); await h.flush();
  assert.equal(h.runtime.getSnapshot().fix?.longitude, 108.003); assert.equal(h.runtime.getSnapshot().fix?.latitude, 16.0006);
});
test("REROUTE-05 rejoining cached route clears the offline warning without a network request", async () => {
  const h = harness(); await h.start(); h.setOnline(false); await h.offRoute();
  assert.equal(h.runtime.getSnapshot().reroute, "offline");
  await h.send(16.0005); assert.equal(h.runtime.getSnapshot().reroute, "idle");
  assert.equal(h.requests.length, 1); assert.equal(h.runtime.getSnapshot().canRetryReroute, false);
});
