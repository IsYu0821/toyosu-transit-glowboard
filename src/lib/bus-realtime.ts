import type { transit_realtime } from "gtfs-realtime-bindings";

export interface BusRealtimeSummary {
  total: number;
  poles: Readonly<Record<string, number>>;
}

const TOYOSU_STOP_PREFIX = "1025-";

function poleFromStopId(stopId: string): string | null {
  if (!stopId.startsWith(TOYOSU_STOP_PREFIX)) {
    return null;
  }
  const suffix = stopId.slice(TOYOSU_STOP_PREFIX.length).split("-")[0] ?? "";
  const pole = Number(suffix);
  return Number.isInteger(pole) && pole > 0 ? String(pole) : null;
}

export function summarizeBusVehicles(
  entities: ReadonlyArray<transit_realtime.IFeedEntity>,
): BusRealtimeSummary {
  const poles: Record<string, number> = {};
  let total = 0;
  for (const entity of entities) {
    const stopId = entity.vehicle?.stopId ?? "";
    if (!stopId.startsWith(TOYOSU_STOP_PREFIX)) {
      continue;
    }
    total += 1;
    const pole = poleFromStopId(stopId);
    if (pole !== null) {
      poles[pole] = (poles[pole] ?? 0) + 1;
    }
  }
  return { total, poles };
}
