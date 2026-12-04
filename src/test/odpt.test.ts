import { describe, expect, it } from "vitest";

import { calendarName, lastSegment } from "../lib/odpt";

describe("calendarName", () => {
  it("strips the ODPT calendar prefix", () => {
    expect(calendarName("odpt.Calendar:Weekday")).toBe("Weekday");
    expect(calendarName("odpt.Calendar:SaturdayHoliday")).toBe("SaturdayHoliday");
  });

  it("keeps specific calendar suffixes intact", () => {
    expect(calendarName("odpt.Calendar:Specific.Toei.81-170")).toBe("Specific.Toei.81-170");
  });
});

describe("lastSegment", () => {
  it("returns the last dot-separated segment", () => {
    expect(lastSegment("odpt.RailDirection:TokyoMetro.ShinKiba")).toBe("ShinKiba");
    expect(lastSegment("odpt.Station:TokyoMetro.Yurakucho.Toyosu")).toBe("Toyosu");
  });
});
