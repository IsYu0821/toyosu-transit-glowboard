import { describe, expect, it } from "vitest";
import type { transit_realtime } from "gtfs-realtime-bindings";

import { summarizeBusVehicles } from "../lib/bus-realtime";

describe("summarizeBusVehicles", () => {
  it("counts vehicles at Toyosu poles", () => {
    const entities: Array<transit_realtime.IFeedEntity> = [
      { id: "1", vehicle: { stopId: "1025-11" } },
      { id: "2", vehicle: { stopId: "1025-11" } },
      { id: "3", vehicle: { stopId: "1025-05" } },
      { id: "4", vehicle: { stopId: "9999-01" } },
      { id: "5" },
    ];

    expect(summarizeBusVehicles(entities)).toEqual({
      total: 3,
      poles: { "11": 2, "5": 1 },
    });
  });

  it("ignores malformed Toyosu stop IDs in the pole breakdown", () => {
    const entities: Array<transit_realtime.IFeedEntity> = [
      { id: "1", vehicle: { stopId: "1025-" } },
      { id: "2", vehicle: { stopId: "1025-xx" } },
    ];

    expect(summarizeBusVehicles(entities)).toEqual({ total: 2, poles: {} });
  });
});
