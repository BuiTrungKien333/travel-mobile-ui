import { ForegroundNavigation } from "../../src/features/navigation/services/foreground-navigation";
import type { NavigationPorts } from "../../src/features/navigation/services/foreground-navigation";
import { navigationRouteSchema } from "../../src/features/navigation/types/navigation-contract";
import { navigationFixture } from "./navigation-fixture";
import { safetyFixture } from "./navigation-safety-fixture";

/** QA only: synthetic position/time/catalog, real injected speech and haptics. */
export function createS6Feedback(base: NavigationPorts) {
  let offset = 0, latitude = 16, speed = 0, receive: (value: unknown) => void = () => {};
  const now = () => Date.now() + offset;
  const raw = () => ({ timestamp: now(), coords: { latitude, longitude: 108, accuracy: 5, speed, heading: 0 } });
  const metrics = { watches: 0, removed: 0, active: 0, providerRequests: 0, speech: 0, done: 0, failed: 0, vibration: 0, cancel: 0 };
  const runtime = new ForegroundNavigation({ ...base, enabled: true, identity: () => "s6-feedback:fixture", now,
    permission: async () => "granted", services: async () => true, currentFix: async () => raw(), online: async () => false,
    route: async () => { metrics.providerRequests++; throw new Error("S6 feedback must not request providers"); },
    watch: async callback => { receive = callback; metrics.watches++; metrics.active++; let removed = false;
      return { remove() { if (!removed) { removed = true; metrics.removed++; metrics.active--; receive = () => {}; } } }; },
    speech: { available: base.speech.available, stop: base.speech.stop,
      speak(text, fail, done) { metrics.speech++; base.speech.speak(text, () => { metrics.failed++; fail(); }, () => { metrics.done++; done?.(); }); } },
    haptics: { alert() { metrics.vibration++; base.haptics?.alert(); }, cancel() { metrics.cancel++; base.haptics?.cancel(); } },
  });
  function prepare(mode: "alerts" | "unknown" | "expired" = "alerts") {
    runtime.stop(); offset = 0; latitude = 16; speed = 0;
    const route = safetyFixture(), stamp = new Date(now()).toISOString();
    const source = { id: "s6-feedback", title: "NGUỒN GIẢ LẬP S6", url: "https://example.test/s6", license: "Test fixture only", attribution: "QA only", verifiedAt: stamp };
    route.vehicle = "TWO_WHEELER"; route.generatedAt = stamp;
    for (const item of [...route.safety.speedZones, ...route.safety.events]) {
      item.source = source; item.validFrom = new Date(now() - 60000).toISOString();
      item.validUntil = new Date(now() + (mode === "expired" ? -1000 : 3600000)).toISOString();
    }
    const second = navigationFixture().data.legs[0];
    const parsed = navigationRouteSchema.parse({ ...route, safety: mode === "unknown" ? null : route.safety,
      waypoints: [...route.waypoints, { name: "Điểm cuối giả lập", latitude: 16.004, longitude: 108 }],
      distanceMeters: 440, durationSeconds: 120,
      legs: [...route.legs, { ...second, geometry: second.geometry.map(point => ({ ...point, latitude: point.latitude + .002 })) }],
    });
    runtime.restore(parsed, { vehicle: "TWO_WHEELER", destinations: parsed.waypoints.slice(1) });
  }
  function send(nextLatitude = latitude, nextSpeed = speed, milliseconds = 1000) {
    offset += milliseconds; latitude = nextLatitude; speed = nextSpeed; receive(raw());
  }
  return { runtime, metrics, prepare, send,
    stale() { offset += 16000; runtime.tick(); },
    arrive(destination = 16.002) { send(destination, 0, 20000); send(destination, 0, 5000); },
  };
}
