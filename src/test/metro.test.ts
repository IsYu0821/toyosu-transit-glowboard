import { describe, expect, it } from "vitest";

import {
  buildTrainTypeIndex,
  destinationName,
  platformForDirection,
  throughLineName,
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

describe("throughLineName", () => {
  it("detects Seibu and Tobu through destinations", () => {
    expect(throughLineName(KOTESASHI)).toBe("西武線直通");
    expect(throughLineName("odpt.Station:Tobu.Tojo.Shiki")).toBe("東武線直通");
  });

  it("does not mark Tokyo Metro destinations as through services", () => {
    expect(throughLineName("odpt.Station:TokyoMetro.Yurakucho.Wakoshi")).toBeUndefined();
    expect(throughLineName("not-a-station")).toBeUndefined();
  });
});

describe("platformForDirection", () => {
  it("uses platform 1 for ShinKiba", () => {
    expect(platformForDirection("odpt.RailDirection:TokyoMetro.ShinKiba")).toBe("1");
  });

  it("uses platform 4 for the opposite direction", () => {
    expect(platformForDirection("odpt.RailDirection:TokyoMetro.Wakoshi")).toBe("4");
  });
});

describe("trainTypeName", () => {
  it("maps ODPT train types", () => {
    expect(trainTypeName("odpt.TrainType:TokyoMetro.Local")).toBe("各停");
    expect(trainTypeName("odpt.TrainType:TokyoMetro.STrain")).toBe("S-TRAIN");
    expect(trainTypeName("odpt.TrainType:TokyoMetro.S-TRAIN")).toBe("S-TRAIN");
    expect(trainTypeName("odpt.TrainType:TokyoMetro.RapidExpress")).toBe("快速急行");
    expect(trainTypeName("odpt.TrainType:TokyoMetro.SemiExpress")).toBe("準急");
  });

  it("keeps an unknown train type visible", () => {
    expect(trainTypeName("odpt.TrainType:TokyoMetro.Something")).toBe("Something");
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

  const sTrain: TrainTimetableLike = {
    "odpt:trainNumber": "B1751M",
    "odpt:trainType": "odpt.TrainType:TokyoMetro.S-TRAIN",
    "odpt:destinationStation": [KOTESASHI],
    "odpt:trainTimetableObject": [
      {
        "odpt:departureStation": TOYOSU,
        "odpt:departureTime": "17:29",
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

  it("resolves S-TRAIN by train number and by departure", () => {
    const index = buildTrainTypeIndex([sTrain], TOYOSU);
    expect(trainTypeFromIndex(index, "B1751M", "17:29", KOTESASHI)).toBe("S-TRAIN");
    expect(trainTypeFromIndex(index, undefined, "17:29", KOTESASHI)).toBe("S-TRAIN");
  });

  it("does not match an unknown departure", () => {
    const index = buildTrainTypeIndex([timetable], TOYOSU);
    expect(trainTypeFromIndex(index, "unknown", "18:30", KOTESASHI)).toBeUndefined();
  });
});
