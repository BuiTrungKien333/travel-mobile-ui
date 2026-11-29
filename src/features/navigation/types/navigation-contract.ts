import { z } from "zod";
import { navigationSafetySchema } from "./navigation-safety-contract.ts";
import { geometryDistances } from "../utils/navigation-location.ts";

export const navigationVehicleSchema = z.enum(["DRIVE", "TWO_WHEELER"]);
export const navigationPointSchema = z.object({
  name: z.string().max(200).nullable().optional(), latitude: z.number().min(7).max(24), longitude: z.number().min(102).max(114),
});
export const maneuverTypes = ["None", "StartAt", "StartAtRight", "StartAtLeft", "DestinationReached", "DestinationReachedRight", "DestinationReachedLeft", "Straight", "SlightRight", "Right", "SharpRight", "TurnAroundRight", "TurnAroundLeft", "SharpLeft", "Left", "SlightLeft", "ExitRight", "ExitLeft", "StayRight", "StayLeft", "Merge", "MergeRight", "MergeLeft", "Roundabout", "FerryEnter", "FerryExit"] as const;
const metric = z.number().nonnegative();
const maneuver = z.object({ type: z.enum(maneuverTypes), streets: z.array(z.string().min(1).max(200)).max(10), roundaboutExit: z.number().int().min(1).max(100).nullable() });
const step = z.object({ fromIndex: z.number().int().nonnegative(), toIndex: z.number().int().nonnegative(), distanceMeters: metric, durationSeconds: metric, maneuver: maneuver.nullable() });
const leg = z.object({
  distanceMeters: metric, durationSeconds: metric,
  geometry: z.array(navigationPointSchema.omit({ name: true })).min(2).max(100000), steps: z.array(step).min(1).max(10000),
}).superRefine((value, context) => {
  let previous = 0;
  for (const item of value.steps) {
    if (item.fromIndex < previous || item.toIndex < item.fromIndex || item.toIndex >= value.geometry.length)
      context.addIssue({ code: "custom", message: "Invalid navigation indexes" });
    previous = item.toIndex;
  }
  const last = value.steps[value.steps.length - 1];
  if (previous !== value.geometry.length - 1 || !last.maneuver?.type.startsWith("DestinationReached")
      || !close(value.distanceMeters, value.steps.reduce((sum, item) => sum + item.distanceMeters, 0), value.steps.length, .005)
      || !close(value.durationSeconds, value.steps.reduce((sum, item) => sum + item.durationSeconds, 0), value.steps.length))
    context.addIssue({ code: "custom", message: "Incomplete navigation leg" });
});
export const navigationRouteSchema = z.object({
  routeId: z.guid(), generatedAt: z.iso.datetime({ offset: true }), vehicle: navigationVehicleSchema,
  waypoints: z.array(navigationPointSchema).min(2).max(25), placeIds: z.array(z.guid()).max(24),
  distanceMeters: metric, durationSeconds: metric, provider: z.literal("geoapify-routing"), preference: z.literal("FASTEST_AVAILABLE"),
  dataAvailability: z.object({ speedLimits: z.enum(["UNKNOWN", "PARTIAL"]), roadAlerts: z.enum(["UNKNOWN", "PARTIAL"]) }),
  safety: navigationSafetySchema.nullable().optional(),
  legs: z.array(leg).min(1).max(24), attributions: z.array(z.string().min(1).max(200)).min(1).max(10),
}).superRefine((value, context) => {
  if (value.safety) {
    const lengths = value.legs.map(item => geometryDistances(item.geometry).at(-1) ?? 0);
    const valid = value.safety.routeId === value.routeId
      && value.safety.speedZones.every(item => item.legIndex < lengths.length && item.toMeters <= lengths[item.legIndex] + 1)
      && value.safety.events.every(item => item.legIndex < lengths.length && item.atMeters <= lengths[item.legIndex] + 1);
    for (const rows of [value.safety.speedZones, value.safety.events]) {
      const ids = rows.map(item => `${item.source.id}:${item.id}:${item.legIndex}`);
      if (new Set(ids).size !== ids.length) context.addIssue({ code: "custom", message: "Duplicate safety identity" });
    }
    if (!valid) context.addIssue({ code: "custom", message: "Safety data does not match route" });
  }
  if (value.legs.length !== value.waypoints.length - 1
      || !close(value.distanceMeters, value.legs.reduce((sum, item) => sum + item.distanceMeters, 0), value.legs.length)
      || !close(value.durationSeconds, value.legs.reduce((sum, item) => sum + item.durationSeconds, 0), value.legs.length))
    context.addIssue({ code: "custom", message: "Inconsistent navigation route" });
});
export const navigationEnvelopeSchema = z.object({ success: z.literal(true), data: navigationRouteSchema });
export const navigationRequestSchema = z.object({
  origin: navigationPointSchema, vehicle: navigationVehicleSchema, destinations: z.array(navigationPointSchema).min(1).max(24).optional(),
  trip: z.object({ tripId: z.guid(), date: z.iso.date(), nextStopIndex: z.number().int().min(0).max(24),
    includeDayOrigin: z.boolean().optional(), expectedPlaceIds: z.array(z.guid()).min(1).max(24) })
    .refine(value => value.nextStopIndex <= value.expectedPlaceIds.length && (!value.includeDayOrigin || value.nextStopIndex === 0), "Invalid day progress").optional(),
}).refine(value => (value.destinations === undefined) !== (value.trip === undefined), "Choose quick or trip mode");
export const navigationSearchSchema = z.object({ success: z.literal(true), data: z.array(z.object({
  providerPlaceId: z.string().max(1000).nullable(), name: z.string().min(1).max(200), address: z.string().max(1000).nullable(),
  latitude: z.number().min(7).max(24).nullable(), longitude: z.number().min(102).max(114).nullable(), category: z.string().nullable(),
}).refine(value => (value.latitude === null) === (value.longitude === null))).max(15) });
function close(total: number, sum: number, count: number, relativeTolerance = 0) { return Math.abs(total - sum) <= Math.max(1, count, total * relativeTolerance); }
export type NavigationVehicle = z.infer<typeof navigationVehicleSchema>;
export type NavigationPoint = z.infer<typeof navigationPointSchema>;
export type NavigationRoute = z.infer<typeof navigationRouteSchema>;
export type NavigationLeg = NavigationRoute["legs"][number];
export type NavigationManeuver = NonNullable<NavigationLeg["steps"][number]["maneuver"]>;
export type NavigationRequest = z.infer<typeof navigationRequestSchema>;
export type NavigationPlace = z.infer<typeof navigationSearchSchema>["data"][number];
