import { describe, expect, it } from "vitest";

import {
  buildTrainTypeIndex,
  destinationName,
  isSTrainDeparture,
  platformForDirection,
  trainTypeFromIndex,
  trainTypeName,
} from "../lib/metro";
import type { TrainTimetableLike } from "../lib/metro";

const KOTESASHI = "odpt.Station:Seibu.Ikebukuro.Kotesashi";
const TOYOSU = "odpt.Station:TokyoMetro.Yurakucho.Toyosu";

describe("destinationName", () => {
  it("maps ODPT station IDs to Japanese names", () => {
    expect(destinationName("odpt.Station:TokyoMetro.Yurakucho.ShinKiba")).toBe("新木場");
    expect(destinationName(KOTESASHI)).toBe("小手指");
  });

  it("falls back to the station code for unknown destinations", () => {
    expect(destinationName("odpt.Station:TokyoMetro.Yurakucho.Unknown")).toBe("Unknown");
  });
});

describe("platformForDirection", () => {
  it("uses platform 1 for ShinKiba", () => {
    expect(platformForDirection("odpt.RailDirection:TokyoMetro.ShinKiba")).toBe("1");
  });

  it("uses platform 2 for the opposite direction", () => {
    expect(platformForDirection("odpt.RailDirection:TokyoMetro.Wakoshi")).toBe("2");
  });
});

describe("trainTypeName", () => {
  it("maps ODPT train types", () => {
    expect(trainTypeName("odpt.TrainType:TokyoMetro.Local")).toBe("各停");
    expect(trainTypeName("odpt.TrainType:TokyoMetro.STrain")).toBe("S-TRAIN");
  });

  it("keeps an unknown train type visible", () => {
    expect(trainTypeName("odpt.TrainType:TokyoMetro.Something")).toBe("Something");
  });
});

describe("isSTrainDeparture", () => {
  it("detects weekday S-TRAIN departures to Kotesashi", () => {
    expect(isSTrainDeparture(18 * 60 + 29, KOTESASHI, true)).toBe(true);
    expect(isSTrainDeparture(20 * 60 + 30, KOTESASHI, true)).toBe(true);
  });

  it("does not label ordinary or holiday departures as S-TRAIN", () => {
    expect(isSTrainDeparture(18 * 60 + 30, KOTESASHI, true)).toBe(false);
    expect(isSTrainDeparture(18 * 60 + 29, "odpt.Station:TokyoMetro.Yurakucho.Wakoshi", true)).toBe(
      false,
    );
    expect(isSTrainDeparture(18 * 60 + 29, KOTESASHI, false)).toBe(false);
  });
});

describe("buildTrainTypeIndex", () => {
  const timetable: TrainTimetableLike = {
    "odpt:trainNumber": "B1234",
    "odpt:trainType": "odpt.TrainType:TokyoMetro.Rapid",
    "odpt:destinationStation": [KOTESASHI],
    "odpt:trainTimetableObject": [
      {
        "odpt:departureStation": TOYOSU,
        "odpt:departureTime": "18:29",
      },
    ],
  };

  it("indexes train types by train number and Toyosu departure", () => {
    const index = buildTrainTypeIndex([timetable], TOYOSU);
    expect(index.byNumber.get("B1234")).toBe("快速");
    expect(index.byTime.get("18:29|kotesashi")).toBe("快速");
    expect(trainTypeFromIndex(index, "B1234", "18:29", KOTESASHI)).toBe("快速");
    expect(trainTypeFromIndex(index, undefined, "18:29", KOTESASHI)).toBe("快速");
  });

  it("does not match an unknown departure", () => {
    const index = buildTrainTypeIndex([timetable], TOYOSU);
    expect(trainTypeFromIndex(index, "unknown", "18:30", KOTESASHI)).toBeUndefined();
  });
});
