import { z } from "zod";
const text = z.string().trim().min(1).max(200).refine(value => !/[\u0000-\u001f\u007f]/.test(value));
const date = z.iso.datetime({ offset: true });
const source = z.object({ id: text, title: text, url: z.url({ protocol: /^https$/ }).max(200).refine(value => !/^https:\/\/[^/?#]*@/i.test(value)),
  license: text, attribution: text, verifiedAt: date });
const common = z.object({ id: text, legIndex: z.number().int().min(0).max(23), vehicle: z.enum(["DRIVE", "TWO_WHEELER"]),
  validFrom: date, validUntil: date, source });
const windowValid = (value: { validFrom: string; validUntil: string; source: { verifiedAt: string } }) =>
  Date.parse(value.validUntil) > Date.parse(value.validFrom) && Date.parse(value.validUntil) <= Date.parse(value.source.verifiedAt) + 30 * 86400000;
const zone = common.extend({ fromMeters: z.number().nonnegative(), toMeters: z.number().nonnegative(), limitKmh: z.number().int().min(1).max(150) })
  .refine(value => value.toMeters > value.fromMeters && windowValid(value), "Invalid speed zone");
export const navigationEventTypes = ["SPEED_LIMIT", "SPEED_LIMIT_END", "SPEED_CAMERA", "RED_LIGHT_CAMERA", "OBSTACLE", "ROADWORKS"] as const;
const event = common.extend({ type: z.enum(navigationEventTypes), atMeters: z.number().nonnegative(), limitKmh: z.number().int().min(1).max(150).nullable() })
  .refine(value => windowValid(value) && (value.type === "SPEED_LIMIT" ? value.limitKmh !== null : value.limitKmh === null)
    && (!["OBSTACLE", "ROADWORKS"].includes(value.type) || Date.parse(value.validUntil) <= Date.parse(value.source.verifiedAt) + 86400000), "Invalid road event");
export const navigationSafetySchema = z.object({ routeId: z.guid(), speedZones: z.array(zone).max(5000), events: z.array(event).max(10000) });
export type NavigationSafety = z.infer<typeof navigationSafetySchema>;
