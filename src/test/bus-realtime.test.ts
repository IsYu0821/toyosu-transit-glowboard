import { describe, expect, it } from "vitest";

import { summarizeBuses } from "../lib/bus-realtime";
import type { ToeiBusRealtime } from "../lib/bus-realtime";

const TOYOSU = "odpt.BusstopPole:Toei.ToyosuStation.1025.";

describe("summarizeBuses", () => {
  it("counts buses departing from and approaching Toyosu poles", () => {
    const buses: Array<ToeiBusRealtime> = [
      { "odpt:fromBusstopPole": `${TOYOSU}11` },
      { "odpt:toBusstopPole": `${TOYOSU}11` },
      { "odpt:fromBusstopPole": `${TOYOSU}05` },
      { "odpt:toBusstopPole": `${TOYOSU}05` },
      { "odpt:fromBusstopPole": "odpt.BusstopPole:Toei.Other.9999.1" },
      {},
    ];

    expect(summarizeBuses(buses)).toEqual({
      total: 4,
      poles: { "11": 2, "5": 2 },
    });
  });

  it("counts malformed Toyosu poles in the total but not the breakdown", () => {
    const buses: Array<ToeiBusRealtime> = [
      { "odpt:fromBusstopPole": TOYOSU },
      { "odpt:toBusstopPole": `${TOYOSU}xx` },
    ];

    expect(summarizeBuses(buses)).toEqual({ total: 2, poles: {} });
  });

  it("does not double-count one bus that touches multiple Toyosu poles", () => {
    const buses: Array<ToeiBusRealtime> = [
      { "odpt:fromBusstopPole": `${TOYOSU}3`, "odpt:toBusstopPole": `${TOYOSU}4` },
      { "odpt:fromBusstopPole": `${TOYOSU}3`, "odpt:toBusstopPole": `${TOYOSU}3` },
    ];

    expect(summarizeBuses(buses)).toEqual({
      total: 2,
      poles: { "3": 2, "4": 1 },
    });
  });
});
