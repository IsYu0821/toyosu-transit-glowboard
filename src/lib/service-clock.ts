import JapaneseHolidays from "japanese-holidays";

export interface ServiceClock {
  date: string;
  minutes: number;
  holiday: boolean;
}

/**
 * Japanese service day: departures before 03:00 belong to the previous day.
 * @param now current instant
 * @returns service date, minutes since its midnight and holiday-timetable flag
 */
export function serviceClock(now: Date): ServiceClock {
  const jst = new Date(now.getTime() + 9 * 3_600_000);
  let minutes = jst.getUTCHours() * 60 + jst.getUTCMinutes();
  if (minutes < 180) {
    jst.setUTCDate(jst.getUTCDate() - 1);
    minutes += 1440;
  }
  const year = jst.getUTCFullYear();
  const month = jst.getUTCMonth();
  const day = jst.getUTCDate();
  const dayOfWeek = jst.getUTCDay();
  const holiday =
    dayOfWeek === 0 ||
    dayOfWeek === 6 ||
    JapaneseHolidays.isHoliday(new Date(year, month, day), true) !== undefined;
  const date = `${String(year)}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { date, minutes, holiday };
}

export function timeToMinutes(time: string, midnight = false): number {
  const [hours, minutes] = time.split(":").map(Number);
  let total = (hours ?? 0) * 60 + (minutes ?? 0);
  if (midnight || total < 180) {
    total += 1440;
  }
  return total;
}
