import { ApiError } from "@/services/api/api-error";

export async function loadOfflineMapSdk(): Promise<typeof import("@rnmapbox/maps")> {
  throw new ApiError("OFFLINE_NATIVE");
}
