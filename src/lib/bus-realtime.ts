export interface BusRealtimeSummary {
  total: number;
  poles: Readonly<Record<string, number>>;
}

export interface ToeiBusRealtime {
  "odpt:fromBusstopPole"?: string | undefined;
  "odpt:toBusstopPole"?: string | undefined;
}

const TOYOSU_POLE_PREFIX = "odpt.BusstopPole:Toei.ToyosuStation.1025.";

function isToyosuPole(id: string | undefined): boolean {
  return id?.startsWith(TOYOSU_POLE_PREFIX) ?? false;
}

function poleFromBusstopPole(id: string | undefined): string | null {
  if (id === undefined || !id.startsWith(TOYOSU_POLE_PREFIX)) {
    return null;
  }
  const suffix = id.slice(TOYOSU_POLE_PREFIX.length);
  const pole = Number(suffix);
  return Number.isInteger(pole) && pole > 0 ? String(pole) : null;
}

export function summarizeBuses(buses: ReadonlyArray<ToeiBusRealtime>): BusRealtimeSummary {
  const poles: Record<string, number> = {};
  let total = 0;
  for (const bus of buses) {
    const from = bus["odpt:fromBusstopPole"];
    const to = bus["odpt:toBusstopPole"];
    if (!isToyosuPole(from) && !isToyosuPole(to)) {
      continue;
    }
    total += 1;
    const busPoles = new Set([poleFromBusstopPole(from), poleFromBusstopPole(to)]);
    for (const pole of busPoles) {
      if (pole !== null) {
        poles[pole] = (poles[pole] ?? 0) + 1;
      }
    }
  }
  return { total, poles };
}
