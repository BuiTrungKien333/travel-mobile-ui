import { z } from "zod";
import { ApiError } from "@/services/api/api-error";
import { navigationRouteSchema, navigationRequestSchema } from "../types/navigation-contract";
import type { NavigationRoute, NavigationVehicle } from "../types/navigation-contract";
import type { NavigationTarget } from "./foreground-navigation";
import { distanceMeters } from "../utils/navigation-location";

export const offlinePolicy = { chunkChars: 1800, routeBytes: 128 * 1024, mapBytes: 25 * 1024 * 1024,
  maxAgeMs: 24 * 60 * 60 * 1000, maxSpan: .12, padding: .005, minZoom: 12, maxZoom: 16 } as const;
export type OfflineBounds = [[number, number], [number, number]];
export type OfflinePorts = {
  owner: () => string | null; identity: () => string | null; now: () => number; mapsAllowed: () => boolean;
  storage: { read: (key: string) => Promise<string | null>; write: (key: string, value: string) => Promise<void>; remove: (key: string) => Promise<void> };
  maps: { download: (name: string, bounds: OfflineBounds, signal: AbortSignal, progress: (percent: number) => void) => Promise<number>;
    ready: (name: string) => Promise<boolean>; remove: (name: string) => Promise<void>; prune?: (keep: string[]) => Promise<void> };
};
export type OfflineView = { phase: "idle" | "saving" | "partial" | "ready" | "failed"; error: string | null;
  routeId: string | null; percent: number; bytes: number };
const empty: OfflineView = { phase: "idle", error: null, routeId: null, percent: 0, bytes: 0 };
const prefix = "tripzy.navigation.offline.v1";
const maxChunks = Math.ceil(offlinePolicy.routeBytes / offlinePolicy.chunkChars);
const manifestSchema = z.object({ bank: z.enum(["a", "b"]), chunks: z.number().int().min(1).max(maxChunks), checksum: z.string().max(20) });
const mapSchema = z.object({ name: z.string().regex(/^nav-s5-[\w-]+$/), bytes: z.number().int().min(1).max(offlinePolicy.mapBytes),
  style: z.literal("mapbox://styles/mapbox/streets-v12"), minZoom: z.literal(12), maxZoom: z.literal(16) });
const packageSchema = z.object({ version: z.literal(1), owner: z.string().min(1).max(100), savedAt: z.number().int(), expiresAt: z.number().int(),
  route: navigationRouteSchema, target: navigationRequestSchema, map: mapSchema.nullable() });
export type OfflinePackage = z.infer<typeof packageSchema>;
function checksum(text: string) {
  // Corruption check only; confidentiality/integrity at rest is provided by SecureStore.
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  return (value >>> 0).toString(16);
}
export function validateOfflineTarget(route: NavigationRoute, target: NavigationTarget) {
  navigationRouteSchema.parse(route);
  const request = navigationRequestSchema.parse({ ...target, origin: route.waypoints[0] });
  const ids = request.trip?.expectedPlaceIds.slice(request.trip.nextStopIndex) ?? [];
  const originLegs = request.trip?.includeDayOrigin ? 1 : 0;
  if (request.vehicle !== route.vehicle || JSON.stringify(ids) !== JSON.stringify(route.placeIds)
      || (request.destinations && (route.waypoints.length !== request.destinations.length + 1
        || request.destinations.some((point, i) => distanceMeters(point, route.waypoints[i + 1]) > 1)))
      || (request.trip && (route.waypoints.length < ids.length + originLegs + 1 || route.waypoints.length > ids.length + originLegs + 2)))
    throw new ApiError("INVALID_NAVIGATION");
  return request;
}
export function offlineBounds(route: NavigationRoute): OfflineBounds {
  const first = route.legs[0].geometry[0], ne: [number, number] = [first.longitude, first.latitude], sw: [number, number] = [...ne];
  for (const leg of route.legs) for (const point of leg.geometry) {
    ne[0] = Math.max(ne[0], point.longitude); ne[1] = Math.max(ne[1], point.latitude);
    sw[0] = Math.min(sw[0], point.longitude); sw[1] = Math.min(sw[1], point.latitude);
  }
  if (ne[0] - sw[0] > offlinePolicy.maxSpan || ne[1] - sw[1] > offlinePolicy.maxSpan) throw new ApiError("OFFLINE_AREA");
  return [[ne[0] + offlinePolicy.padding, ne[1] + offlinePolicy.padding], [sw[0] - offlinePolicy.padding, sw[1] - offlinePolicy.padding]];
}
export class NavigationOffline {
  private state: OfflineView = empty;
  private listeners = new Set<() => void>();
  private controller?: AbortController;
  private session: string | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private sequence = 0;
  private epoch = 0;
  constructor(private ports: OfflinePorts) {}
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private update(patch: Partial<OfflineView>) { this.state = { ...this.state, ...patch }; this.listeners.forEach(fn => fn()); }
  private serial<T>(action: () => Promise<T>): Promise<T> {
    const pending = this.queue.then(action); this.queue = pending.catch(() => {}); return pending;
  }
  cancel() { this.epoch++; this.controller?.abort(); this.controller = undefined; this.update({ ...empty }); }
  reconcile() { if (this.session && this.session !== this.ports.identity()) this.cancel(); }
  private check(identity: string, signal: AbortSignal) {
    if (signal.aborted || this.ports.identity() !== identity || !this.ports.owner()) throw new ApiError("CANCELLED");
  }
  private async manifest() {
    const raw = await this.ports.storage.read(prefix);
    if (raw && raw.length > 2048) throw new ApiError("OFFLINE_CORRUPT");
    return raw ? manifestSchema.parse(JSON.parse(raw)) : null;
  }
  private async stored(): Promise<OfflinePackage | null> {
    const manifest = await this.manifest(); if (!manifest) return null;
    let text = "";
    for (let i = 0; i < manifest.chunks; i++) {
      const part = await this.ports.storage.read(`${prefix}.${manifest.bank}.${i}`);
      if (!part || part.length > offlinePolicy.chunkChars) throw new ApiError("OFFLINE_CORRUPT");
      text += part;
    }
    if (text.length > offlinePolicy.routeBytes || checksum(text) !== manifest.checksum) throw new ApiError("OFFLINE_CORRUPT");
    return packageSchema.parse(JSON.parse(text));
  }
  async read(vehicle: NavigationVehicle, target?: NavigationTarget): Promise<OfflinePackage | null> {
    const epoch = this.epoch;
    const identity = this.ports.identity(), owner = this.ports.owner();
    if (!identity || !owner) { this.cancel(); return null; }
    this.session = identity;
    return this.serial(async () => {
      try {
        const value = await this.stored();
        if (this.ports.identity() !== identity || epoch !== this.epoch) return null;
        if (!value) { this.update(empty); return null; }
        const now = this.ports.now();
        if (value.owner !== owner || value.route.vehicle !== vehicle) { this.update(empty); return null; }
        if (value.savedAt > now || value.expiresAt <= now || value.expiresAt - value.savedAt > offlinePolicy.maxAgeMs)
          throw new ApiError("OFFLINE_EXPIRED");
        validateOfflineTarget(value.route, value.target);
        if (target && JSON.stringify(validateOfflineTarget(value.route, target)) !== JSON.stringify(value.target)) { this.update(empty); return null; }
        let ready = false;
        if (value.map) { try { ready = await this.ports.maps.ready(value.map.name); } catch { /* Keep route/instructions when map resources are unavailable. */ } }
        if (this.ports.identity() !== identity || epoch !== this.epoch) return null;
        this.update({ phase: ready ? "ready" : "partial", routeId: value.route.routeId, error: null, percent: ready ? 100 : 0, bytes: value.map?.bytes ?? 0 });
        return value;
      } catch (error) {
        if (this.ports.identity() === identity && epoch === this.epoch) this.update({ ...empty, phase: "failed", error: error instanceof ApiError ? error.code : "OFFLINE_CORRUPT" });
        return null;
      }
    });
  }
  async save(route: NavigationRoute, target: NavigationTarget, withMap: boolean) {
    if (this.controller) return;
    const identity = this.ports.identity(), owner = this.ports.owner();
    if (!identity || !owner) { this.cancel(); return; }
    const controller = new AbortController(); this.controller = controller; this.session = identity;
    this.update({ phase: "saving", routeId: route.routeId, error: null, percent: 0, bytes: 0 });
    return this.serial(async () => {
      let mapName: string | null = null, committed = false;
      try {
        this.check(identity, controller.signal);
        const verifiedRoute = navigationRouteSchema.parse(route);
        const request = validateOfflineTarget(verifiedRoute, target);
        let oldManifest: z.infer<typeof manifestSchema> | null = null, old: OfflinePackage | null = null;
        try { oldManifest = await this.manifest(); old = await this.stored(); }
        catch { throw new ApiError("OFFLINE_CORRUPT"); }
        const bank = oldManifest?.bank === "a" ? "b" : "a";
        const now = this.ports.now();
        const value: OfflinePackage = { version: 1, owner, savedAt: now, expiresAt: now + offlinePolicy.maxAgeMs, route: verifiedRoute, target: request, map: null };
        if (!withMap && old?.map && old.owner === owner && JSON.stringify(old.route) === JSON.stringify(verifiedRoute)
            && JSON.stringify(old.target) === JSON.stringify(request)) {
          try { if (await this.ports.maps.ready(old.map.name)) value.map = old.map; }
          catch { /* Save route-only when the previous map resources are unavailable. */ }
        }
        const encode = () => JSON.stringify(value).replace(/[\u007f-\uffff]/g, ch => `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`);
        if (encode().length > offlinePolicy.routeBytes) throw new ApiError("OFFLINE_SIZE");
        if (withMap) {
          if (!this.ports.mapsAllowed()) throw new ApiError("OFFLINE_MAPS_BLOCKED");
          const bounds = offlineBounds(route); this.check(identity, controller.signal);
          await this.ports.maps.prune?.(old?.map ? [old.map.name] : []);
          this.check(identity, controller.signal);
          mapName = `nav-s5-${now}-${++this.sequence}`;
          const bytes = await this.ports.maps.download(mapName, bounds, controller.signal, percent => {
            if (!controller.signal.aborted && this.ports.identity() === identity) this.update({ percent: Math.max(0, Math.min(99, percent)) });
          });
          this.check(identity, controller.signal);
          if (!Number.isSafeInteger(bytes) || bytes <= 0 || bytes > offlinePolicy.mapBytes) throw new ApiError("OFFLINE_SIZE");
          if (!await this.ports.maps.ready(mapName)) throw new ApiError("OFFLINE_PARTIAL");
          value.map = { name: mapName, bytes, style: "mapbox://styles/mapbox/streets-v12", minZoom: 12, maxZoom: 16 };
        }
        const text = encode(); if (text.length > offlinePolicy.routeBytes) throw new ApiError("OFFLINE_SIZE");
        const chunks = Math.ceil(text.length / offlinePolicy.chunkChars);
        for (let i = 0; i < chunks; i++) {
          this.check(identity, controller.signal);
          await this.ports.storage.write(`${prefix}.${bank}.${i}`, text.slice(i * offlinePolicy.chunkChars, (i + 1) * offlinePolicy.chunkChars));
        }
        this.check(identity, controller.signal);
        await this.ports.storage.write(prefix, JSON.stringify({ bank, chunks, checksum: checksum(text) }));
        committed = true;
        this.check(identity, controller.signal);
        this.update({ phase: value.map ? "ready" : "partial", error: null, routeId: route.routeId, percent: value.map ? 100 : 0, bytes: value.map?.bytes ?? text.length });
        if (old?.map && old.map.name !== value.map?.name) await this.ports.maps.remove(old.map.name);
      } catch (error) {
        if (!controller.signal.aborted && this.ports.identity() === identity)
          this.update({ phase: "failed", error: error instanceof ApiError ? error.code : "OFFLINE_STORAGE" });
      } finally {
        if (mapName && !committed) {
          try { await this.ports.maps.remove(mapName); }
          catch { if (this.ports.identity() === identity) this.update({ error: "OFFLINE_CLEANUP" }); }
        }
        if (this.controller === controller) this.controller = undefined;
      }
    });
  }
  clear() {
    this.cancel();
    return this.serial(async () => {
      try {
        let value: OfflinePackage | null = null;
        try { value = await this.stored(); } catch { /* Corrupt snapshots must still be deletable. */ }
        await this.ports.storage.remove(prefix);
        for (const bank of ["a", "b"]) for (let i = 0; i < maxChunks; i++) await this.ports.storage.remove(`${prefix}.${bank}.${i}`);
        if (value?.map) await this.ports.maps.remove(value.map.name);
        await this.ports.maps.prune?.([]);
        this.update(empty);
      } catch { this.update({ ...empty, phase: "failed", error: "OFFLINE_CLEANUP" }); }
    });
  }
}
