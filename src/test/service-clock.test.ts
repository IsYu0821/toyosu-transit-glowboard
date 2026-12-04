import { describe, expect, it } from "vitest";

import { serviceClock, timeToMinutes } from "../lib/service-clock";

describe("serviceClock", () => {
  it("uses the JST date", () => {
    const clock = serviceClock(new Date("2026-01-06T03:00:00Z"));

    expect(clock.date).toBe("2026-01-06");
    expect(clock.minutes).toBe(720);
    expect(clock.holiday).toBe(false);
  });

  it("keeps after-midnight departures on the previous service day", () => {
    const clock = serviceClock(new Date("2026-01-06T17:30:00Z"));

    expect(clock.date).toBe("2026-01-06");
    expect(clock.minutes).toBe(1590);
  });

  it("uses holiday timetables on weekends", () => {
    const clock = serviceClock(new Date("2026-01-10T03:00:00Z"));

    expect(clock.holiday).toBe(true);
  });

  it("uses holiday timetables on Japanese holidays", () => {
    const clock = serviceClock(new Date("2026-01-01T03:00:00Z"));

    expect(clock.holiday).toBe(true);
  });
});

describe("timeToMinutes", () => {
  it("keeps daytime times", () => {
    expect(timeToMinutes("05:00")).toBe(300);
  });

  it("maps early-morning times to the next service day", () => {
    expect(timeToMinutes("01:30")).toBe(1530);
  });

  it("respects an explicit midnight flag", () => {
    expect(timeToMinutes("00:10", true)).toBe(1450);
  });
});
