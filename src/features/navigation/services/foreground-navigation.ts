import type { NavigationRequest, NavigationRoute, NavigationManeuver } from "../types/navigation-contract";
import type { NavigationFix } from "../utils/navigation-location";
import { distanceMeters, geometryDistances, projectOnLeg, navigationGps, readNavigationFix } from "../utils/navigation-location";
import { formatManeuver } from "../utils/vietnamese-maneuver";
import { ApiError } from "@/services/api/api-error";
import { emptyNavigationSafety, evaluateNavigationSafety, navigationSafetyPolicy } from "../utils/navigation-safety";
import type { NavigationSafetyView } from "../utils/navigation-safety";
import { validateOfflineTarget } from "./navigation-offline";
export type NavigationTarget = Omit<NavigationRequest, "origin">;
export type NavigationView = {
  phase: "idle" | "locating" | "loading" | "preview" | "navigating" | "paused" | "arrived" | "error";
  identity: string | null; route: NavigationRoute | null; fix: NavigationFix | null;
  gps: "waiting" | "ready" | "weak" | "stale" | "uncertain";
  voice: "checking" | "ready" | "unavailable" | "muted";
  error: string | null; instruction: string | null; remainingMeters: number | null;
  maneuverMeters?: number | null;
  maneuver?: NavigationManeuver | null; nextManeuver?: NavigationManeuver | null;
  legIndex: number; advancing: boolean;
  safety: NavigationSafetyView;
  reroute: "idle" | "loading" | "offline" | "failed"; rerouteError: string | null; canRetryReroute: boolean;
};
export type NavigationPorts = {
  enabled: boolean; identity: () => string | null; foreground: () => boolean; now: () => number;
  permission: () => Promise<"granted" | "denied" | "blocked">; services: () => Promise<boolean>;
  currentFix: (signal: AbortSignal) => Promise<unknown>;
  watch: (receive: (fix: unknown) => void, fail: () => void) => Promise<{ remove: () => void }>;
  route: (request: NavigationRequest, signal: AbortSignal) => Promise<NavigationRoute>;
  online: (signal: AbortSignal) => Promise<boolean>;
  speech: { available: () => Promise<boolean>; speak: (text: string, fail: () => void, done?: () => void) => void; stop: () => Promise<void> };
  haptics?: { alert: () => void; cancel: () => void };
};
export const emptyNavigationView: NavigationView = { phase: "idle", identity: null, route: null, fix: null, gps: "waiting", voice: "checking", error: null, instruction: null, remainingMeters: null,
  legIndex: 0, advancing: false, reroute: "idle", rerouteError: null, canRetryReroute: false, safety: emptyNavigationSafety };
export const navigationReroute = { distanceMeters: 55, samples: 3, dwellMs: 5000, cooldownMs: 30000 } as const;
export class ForegroundNavigation {
  private state: NavigationView = emptyNavigationView;
  private readonly ports: NavigationPorts;
  private listeners = new Set<() => void>();
  private generation = 0;
  private abort?: AbortController;
  private watcher?: { remove: () => void };
  private resumeNavigation = false;
  private voiceEnabled = true;
  private announced = new Set<number>();
  private currentInstruction = -1;
  private along = 0;
  private arrivalSince: number | null = null;
  private movedFix: NavigationFix | null = null;
  private lengths: number[] = [];
  private target?: NavigationTarget;
  private completedStops = 0;
  private routeAbort?: AbortController;
  private offRoute: { since: number; last: number; samples: number } | null = null;
  private lastReroute = -Infinity;
  private automaticReroute = true;
  private vibrationEnabled = true;
  private eventAnnouncements = new Map<string, number>();
  private speechUntil = 0;
  private utterance = 0;
  private maneuverMeters = Infinity;
  constructor(ports: NavigationPorts) { this.ports = ports; }
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private update(patch: Partial<NavigationView>) {
    this.state = { ...this.state, ...patch };
    if (this.state.phase !== "navigating" || this.state.gps !== "ready" || this.state.reroute === "loading")
      this.state = { ...this.state, safety: emptyNavigationSafety };
    this.listeners.forEach(listener => listener());
  }
  private stopResources() {
    const generation = ++this.generation; this.abort?.abort(); this.abort = undefined;
    this.cancelReroute(); this.offRoute = null;
    this.watcher?.remove(); this.watcher = undefined;
    this.utterance++; this.speechUntil = 0; this.ports.haptics?.cancel();
    void this.ports.speech.stop().catch(() => { if (generation === this.generation) this.update({ voice: "unavailable" }); });
  }
  private cancelReroute() { this.routeAbort?.abort(); this.routeAbort = undefined; }
  private resetLeg(fix: NavigationFix) {
    if (!this.state.route) return;
    this.lengths = geometryDistances(this.state.route.legs[this.state.legIndex].geometry);
    this.along = 0; this.movedFix = fix; this.arrivalSince = null; this.offRoute = null;
    this.currentInstruction = -1; this.announced.clear();
    this.maneuverMeters = Infinity;
  }
  private remainingTarget(completed = this.completedStops): NavigationTarget {
    if (!this.target) throw new ApiError("INVALID_NAVIGATION");
    if (this.target.trip) {
      const originLegs = this.target.trip.includeDayOrigin ? 1 : 0;
      return { vehicle: this.target.vehicle, trip: { ...this.target.trip,
        ...(originLegs ? { includeDayOrigin: completed === 0 } : {}),
        nextStopIndex: this.target.trip.nextStopIndex + Math.max(0, completed - originLegs) } };
    }
    return { vehicle: this.target.vehicle, destinations: this.target.destinations?.slice(completed) };
  }
  private fatalRoute(error: unknown) {
    return error instanceof ApiError && (error.status === 401 || error.status === 403 || error.code === "NAV_003" || error.code.startsWith("AUTH_"));
  }
  private begin() {
    this.stopResources();
    const identity = this.ports.identity();
    if (!identity) throw new ApiError("AUTH_001", 401);
    if (this.state.identity && this.state.identity !== identity) this.state = { ...emptyNavigationView };
    if (!this.ports.enabled) throw new ApiError("NAV_001", 503);
    if (!this.ports.foreground()) throw new ApiError("CANCELLED");
    this.abort = new AbortController();
    this.update({ identity, fix: null, gps: "waiting", phase: "locating", error: null });
    return this.generation;
  }
  private active(generation: number) {
    return generation === this.generation && this.state.identity !== null && this.ports.identity() === this.state.identity && this.ports.foreground();
  }
  private check(generation: number) { if (!this.active(generation)) throw new ApiError("CANCELLED"); }
  private async fresh(generation: number) {
    const permission = await this.ports.permission(); this.check(generation);
    if (permission !== "granted") throw new ApiError(permission === "blocked" ? "GPS_PERMISSION_BLOCKED" : "GPS_PERMISSION");
    const services = await this.ports.services(); this.check(generation);
    if (!services) throw new ApiError("GPS_DISABLED");
    if (!this.abort) throw new ApiError("CANCELLED");
    const raw = await this.ports.currentFix(this.abort.signal); this.check(generation);
    const fix = readNavigationFix(raw, this.ports.now());
    if (!fix) throw new ApiError("GPS_WEAK");
    return fix;
  }
  private failure(error: unknown, generation: number) {
    if (generation !== this.generation) return;
    const code = error instanceof ApiError ? error.code : "GPS_UNAVAILABLE";
    if (code === "CANCELLED") return;
    this.stopResources();
    this.update({ phase: "error", error: code, fix: null, instruction: null,
      advancing: false, reroute: "idle", canRetryReroute: false,
      ...(this.fatalRoute(error) ? { route: null, identity: null } : {}) });
  }
  async preview(target: NavigationTarget) {
    const previousTarget = this.target;
    this.target = JSON.parse(JSON.stringify(target)) as NavigationTarget;
    this.completedStops = 0; this.lastReroute = -Infinity; this.automaticReroute = true;
    this.eventAnnouncements.clear();
    this.update({ instruction: null, remainingMeters: null, legIndex: 0, advancing: false,
      reroute: "idle", rerouteError: null, canRetryReroute: false });
    this.along = 0; this.arrivalSince = null; this.movedFix = null; this.announced.clear();
    let generation = this.generation;
    try {
      generation = this.generation + 1; this.begin();
      if (!this.abort) throw new ApiError("CANCELLED");
      const online = await this.ports.online(this.abort.signal); this.check(generation);
      if (!online) throw new ApiError("NETWORK");
      const fix = await this.fresh(generation);
      if (!this.abort) throw new ApiError("CANCELLED");
      this.update({ phase: "loading", fix, gps: "ready" });
      const route = await this.ports.route({ ...this.remainingTarget(), origin: { latitude: fix.latitude, longitude: fix.longitude } }, this.abort.signal);
      this.check(generation);
      this.update({ phase: "preview", route, error: null });
      this.resetLeg(fix);
    } catch (error) { if (generation === this.generation) this.target = previousTarget; this.failure(error, generation); }
  }
  offlineSnapshot() {
    return this.state.route && this.target && this.state.phase === "preview"
      ? { route: this.state.route, target: this.remainingTarget() } : null;
  }
  restore(route: NavigationRoute, target: NavigationTarget) {
    if (!this.ports.identity() || !this.ports.enabled || !this.ports.foreground()) return;
    try { validateOfflineTarget(route, target); } catch { this.update({ error: "INVALID_NAVIGATION" }); return; }
    this.stop();
    this.target = JSON.parse(JSON.stringify(target)) as NavigationTarget;
    this.completedStops = 0; this.lastReroute = -Infinity; this.automaticReroute = true;
    this.eventAnnouncements.clear();
    this.update({ ...emptyNavigationView, phase: "preview", identity: this.ports.identity(), route });
    this.lengths = geometryDistances(route.legs[0].geometry);
    this.along = 0; this.movedFix = null; this.arrivalSince = null; this.offRoute = null;
    this.currentInstruction = -1; this.announced.clear(); this.maneuverMeters = Infinity;
  }
  async start() {
    if (!this.state.route || ["locating", "loading", "navigating", "arrived"].includes(this.state.phase)) return;
    let generation = this.generation;
    try {
      generation = this.generation + 1; this.begin();
      const fix = await this.fresh(generation);
      await this.track(fix, generation);
    } catch (error) { this.failure(error, generation); }
  }
  private async track(fix: NavigationFix, generation: number) {
    this.announced.clear(); this.arrivalSince = null;
    this.update({ phase: "navigating", advancing: false, voice: this.voiceEnabled ? "checking" : "muted" });
    this.receiveFix(fix, generation);
    const watch = await this.ports.watch(raw => {
      if (!this.active(generation)) return;
      const next = readNavigationFix(raw, this.ports.now());
      if (next) this.receiveFix(next, generation);
      else { this.offRoute = null; this.arrivalSince = null; this.update({ fix: null, gps: "weak", instruction: null }); this.cancelAudio(); }
    }, () => {
      if (!this.active(generation)) return;
      this.offRoute = null; this.arrivalSince = null;
      this.update({ fix: null, gps: "weak", instruction: null, remainingMeters: null });
      this.cancelAudio();
    });
    if (!this.active(generation) || this.state.phase !== "navigating") { watch.remove(); return; }
    this.watcher = watch;
    await this.configureVoice(generation);
  }
  async next() {
    const route = this.state.route, nextIndex = this.state.legIndex + 1;
    if (!route || this.state.phase !== "arrived" || this.state.advancing || nextIndex >= route.legs.length) return;
    let generation = this.generation, advanced = false;
    try {
      generation = this.generation + 1; this.begin();
      this.update({ phase: "arrived", advancing: true, error: null });
      const fix = await this.fresh(generation);
      if (!this.abort) throw new ApiError("CANCELLED");
      if (distanceMeters(fix, route.legs[nextIndex].geometry[0]) > navigationGps.maximumRouteDistance) {
        const online = await this.ports.online(this.abort.signal); this.check(generation);
        if (!online) throw new ApiError("NETWORK");
        // Re-read freshness after the connectivity probe, before spending a provider request.
        if (this.ports.now() - fix.timestamp > navigationGps.maximumAgeMs) throw new ApiError("GPS_WEAK");
        const remaining = await this.ports.route({ ...this.remainingTarget(this.completedStops + 1),
          origin: { latitude: fix.latitude, longitude: fix.longitude } }, this.abort.signal);
        this.check(generation);
        this.update({ route: remaining, legIndex: 0 });
      } else this.update({ legIndex: nextIndex });
      this.completedStops++;
      advanced = true;
      this.automaticReroute = true;
      this.update({ reroute: "idle", rerouteError: null, canRetryReroute: false });
      this.resetLeg(fix);
      await this.track(fix, generation);
    } catch (error) {
      if (!this.active(generation)) return;
      if (advanced || this.fatalRoute(error)) { this.failure(error, generation); return; }
      this.update({ phase: "arrived", advancing: false, error: error instanceof ApiError ? error.code : "NETWORK" });
    }
  }
  async retryReroute() {
    if (!this.state.canRetryReroute) return;
    await this.reroute(true);
  }
  private async reroute(manual: boolean) {
    const generation = this.generation;
    if (!this.active(generation) || this.state.phase !== "navigating" || !this.state.route || !this.state.fix || this.routeAbort
        || this.ports.now() - this.lastReroute < navigationReroute.cooldownMs || (!manual && !this.automaticReroute)) return;
    const controller = new AbortController(); this.routeAbort = controller;
    this.lastReroute = this.ports.now(); this.automaticReroute = false;
    this.update({ reroute: "loading", rerouteError: null, canRetryReroute: false });
    this.cancelAudio();
    const current = () => this.active(generation) && this.routeAbort === controller && !controller.signal.aborted;
    try {
      const online = await this.ports.online(controller.signal);
      if (!current()) return;
      if (!online) { this.update({ reroute: "offline", rerouteError: "NETWORK" }); return; }
      const fix = this.state.fix;
      if (!fix || this.ports.now() - fix.timestamp > navigationGps.maximumAgeMs) throw new ApiError("GPS_WEAK");
      const route = await this.ports.route({ ...this.remainingTarget(), origin: { latitude: fix.latitude, longitude: fix.longitude } }, controller.signal);
      if (!current()) return;
      this.update({ route, legIndex: 0, reroute: "idle", rerouteError: null, instruction: null, remainingMeters: null });
      this.resetLeg(fix); this.automaticReroute = true;
      // A newer GPS fix may have arrived while routing; never rewind the marker.
      const latest = this.state.fix;
      if (latest && this.ports.now() - latest.timestamp <= navigationGps.maximumAgeMs) this.receiveFix(latest, generation, true);
    } catch (error) {
      if (!current()) return;
      if (this.fatalRoute(error)) { this.failure(error, generation); return; }
      this.update({ reroute: "failed", rerouteError: error instanceof ApiError ? error.code : "NETWORK" });
    } finally { if (this.routeAbort === controller) this.routeAbort = undefined; }
  }
  private deviation(fix: NavigationFix, distance: number, ambiguous: boolean) {
    if (ambiguous || distance - fix.accuracy <= navigationReroute.distanceMeters) { this.offRoute = null; return; }
    if (!this.offRoute || fix.timestamp - this.offRoute.last > navigationGps.maximumAgeMs)
      this.offRoute = { since: fix.timestamp, last: fix.timestamp, samples: 1 };
    else if (fix.timestamp > this.offRoute.last) { this.offRoute.last = fix.timestamp; this.offRoute.samples++; }
    if (this.offRoute.samples >= navigationReroute.samples && fix.timestamp - this.offRoute.since >= navigationReroute.dwellMs)
      void this.reroute(false);
  }
  private async configureVoice(generation: number) {
    if (!this.voiceEnabled) return;
    try {
      const available = await this.ports.speech.available();
      if (!this.active(generation) || !this.voiceEnabled) return;
      this.update({ voice: available ? "ready" : "unavailable" });
      this.announce(generation);
      this.announceEvent(generation);
    } catch { if (this.active(generation)) this.update({ voice: "unavailable" }); }
  }
  private announce(generation: number) {
    if (!this.active(generation) || this.state.voice !== "ready" || !this.voiceEnabled || !this.state.instruction
        || this.announced.has(this.currentInstruction) || this.state.gps !== "ready" || this.maneuverMeters > 150) return;
    this.announced.add(this.currentInstruction);
    this.speak(this.state.instruction, generation);
  }
  private speak(text: string, generation: number) {
    const utterance = ++this.utterance;
    // No growing queue: turns preempt; events wait for completion (or a bounded native-callback timeout).
    this.speechUntil = this.ports.now() + Math.min(12000, Math.max(3000, text.length * 100));
    this.ports.speech.speak(text, () => {
      if (this.active(generation) && utterance === this.utterance) { this.speechUntil = 0; this.update({ voice: "unavailable" }); }
    }, () => { if (this.active(generation) && utterance === this.utterance) this.speechUntil = 0; });
  }
  private cancelAudio() {
    this.utterance++; this.speechUntil = 0; this.ports.haptics?.cancel();
    const generation = this.generation;
    void this.ports.speech.stop().catch(() => { if (this.active(generation)) this.update({ voice: "unavailable" }); });
  }
  private announceEvent(generation: number) {
    if (!this.active(generation) || this.state.phase !== "navigating" || this.state.gps !== "ready"
        || this.state.voice === "checking" || this.ports.now() < this.speechUntil || this.state.reroute === "loading") return;
    const event = this.state.safety.events.find(item => {
      const last = this.eventAnnouncements.get(`${item.source.id}:${item.id}:${item.vehicle}`);
      return last === undefined || this.ports.now() - last >= navigationSafetyPolicy.cooldownMs;
    });
    if (!event || (!this.vibrationEnabled && (!this.voiceEnabled || this.state.voice !== "ready"))) return;
    const key = `${event.source.id}:${event.id}:${event.vehicle}`;
    this.eventAnnouncements.delete(key); this.eventAnnouncements.set(key, this.ports.now());
    if (this.eventAnnouncements.size > navigationSafetyPolicy.maximumAnnounced) {
      const oldest = this.eventAnnouncements.keys().next().value;
      if (oldest !== undefined) this.eventAnnouncements.delete(oldest);
    }
    if (this.vibrationEnabled) this.ports.haptics?.alert();
    if (this.voiceEnabled && this.state.voice === "ready") this.speak(event.text, generation);
  }
  private receiveFix(fix: NavigationFix, generation: number, reproject = false) {
    if (!this.active(generation) || this.state.phase !== "navigating" || !this.state.route) return;
    if (!reproject && this.state.fix && fix.timestamp <= this.state.fix.timestamp) return;
    const leg = this.state.route.legs[this.state.legIndex];
    const projection = projectOnLeg(leg, fix, this.lengths);
    const position = projection && !projection.ambiguous && projection.nearest.distanceFromRoute <= navigationGps.maximumRouteDistance ? projection.nearest : null;
    if (!position) {
      this.arrivalSince = null;
      this.update({ fix, gps: "uncertain", instruction: null, remainingMeters: null });
      this.cancelAudio();
      if (projection) this.deviation(fix, projection.nearest.distanceFromRoute, projection.ambiguous);
      return;
    }
    this.offRoute = null;
    const elapsed = this.movedFix ? Math.max(0, fix.timestamp - this.movedFix.timestamp) / 1000 : 0;
    const plausible = Math.max(25, elapsed * Math.max(15, (fix.speedKmh ?? 0) / 3.6 * 1.5) + fix.accuracy * 2);
    if (this.movedFix && position.alongMeters - this.along > plausible) {
      this.arrivalSince = null;
      this.update({ fix, gps: "uncertain", instruction: null, remainingMeters: null });
      this.cancelAudio();
      return;
    }
    if (!reproject && (this.routeAbort || this.state.reroute !== "idle")) {
      this.cancelReroute(); this.automaticReroute = true;
      this.update({ reroute: "idle", rerouteError: null, canRetryReroute: false });
    }
    const movementThreshold = fix.speedKmh !== null && fix.speedKmh >= navigationGps.minimumHeadingSpeed * 3.6
      ? navigationGps.stationaryMovementMeters : Math.max(15, fix.accuracy * 2);
    const moved = !this.movedFix || distanceMeters(this.movedFix, fix) >= movementThreshold;
    if (moved) { this.movedFix = fix; this.along = Math.max(this.along, position.alongMeters); }
    const lengths = this.lengths;
    const remainingMeters = Math.max(0, position.totalMeters - this.along);
    const index = leg.steps.findIndex(item => item.maneuver && item.maneuver.type !== "None" && lengths[item.fromIndex] >= this.along - 10);
    const step = leg.steps[index]; this.currentInstruction = index;
    const meters = step ? Math.max(0, lengths[step.fromIndex] - this.along) : remainingMeters;
    this.maneuverMeters = meters;
    this.update({ fix, gps: "ready", remainingMeters, maneuverMeters: meters,
      safety: evaluateNavigationSafety(this.state.route, this.state.legIndex, position, fix, this.ports.now()),
      instruction: step?.maneuver ? formatManeuver(step.maneuver, meters) : null,
      maneuver: step?.maneuver ?? null, nextManeuver: index >= 0 ? leg.steps.slice(index + 1).find(item => item.maneuver && item.maneuver.type !== "None")?.maneuver ?? null : null });
    if (meters <= 150) this.announce(generation);
    this.announceEvent(generation);
    const destination = leg.geometry[leg.geometry.length - 1];
    // shortcut: a narrow corridor reduces false arrivals; close parallel roads still need device calibration/road data.
    if (remainingMeters <= navigationGps.arrivalDistanceMeters && distanceMeters(fix, destination) <= navigationGps.arrivalDistanceMeters
        && position.distanceFromRoute <= navigationGps.arrivalRouteDistanceMeters) {
      this.arrivalSince ??= fix.timestamp;
      if (fix.timestamp - this.arrivalSince >= navigationGps.arrivalDwellMs) {
        const text = "Bạn đã đến điểm dừng.";
        this.cancelReroute();
        this.watcher?.remove(); this.watcher = undefined;
        this.update({ phase: "arrived", instruction: text, remainingMeters: 0, reroute: "idle", canRetryReroute: false });
        this.ports.haptics?.cancel();
        if (this.voiceEnabled && this.state.voice === "ready") this.speak(text, generation);
      }
    } else this.arrivalSince = null;
  }
  pause() {
    if (this.state.phase !== "paused") this.resumeNavigation = this.state.phase === "navigating";
    this.stopResources(); this.arrivalSince = null;
    if (this.state.reroute === "loading") { this.automaticReroute = true; this.update({ reroute: "idle" }); }
    this.update({ phase: this.state.phase === "arrived" ? "arrived" : this.state.route ? "paused" : "idle", advancing: false, fix: null, instruction: null, gps: "waiting" });
  }
  async resume() {
    this.reconcile();
    if (this.state.phase !== "paused") return;
    if (this.resumeNavigation) await this.start();
    else this.update({ phase: "preview" });
  }
  stop() { this.stopResources(); this.target = undefined; this.resumeNavigation = false; this.state = { ...emptyNavigationView }; this.listeners.forEach(listener => listener()); }
  reconcile() { if (this.state.identity && this.state.identity !== this.ports.identity()) this.stop(); }
  tick() {
    this.reconcile();
    const canRetryReroute = this.state.phase === "navigating" && ["failed", "offline"].includes(this.state.reroute)
      && this.ports.now() - this.lastReroute >= navigationReroute.cooldownMs;
    if (canRetryReroute !== this.state.canRetryReroute) this.update({ canRetryReroute });
    if (this.state.fix && this.ports.now() - this.state.fix.timestamp > navigationGps.maximumAgeMs) {
      this.offRoute = null; this.arrivalSince = null; this.update({ fix: null, gps: "stale", instruction: null });
      this.cancelAudio();
    }
    if (this.state.phase === "navigating" && this.state.gps === "ready" && this.state.route && this.state.fix) {
      const projection = projectOnLeg(this.state.route.legs[this.state.legIndex], this.state.fix, this.lengths);
      this.update({ safety: projection && !projection.ambiguous ? evaluateNavigationSafety(this.state.route, this.state.legIndex,
        projection.nearest, this.state.fix, this.ports.now()) : emptyNavigationSafety });
      this.announceEvent(this.generation);
    }
  }
  setVoiceEnabled(enabled: boolean) {
    this.voiceEnabled = enabled;
    if (!enabled) { this.cancelAudio(); this.update({ voice: "muted" }); }
    else if (this.state.phase === "navigating") { this.announced.clear(); void this.configureVoice(this.generation); }
  }
  setVibrationEnabled(enabled: boolean) { this.vibrationEnabled = enabled; if (!enabled) this.ports.haptics?.cancel(); }
}
