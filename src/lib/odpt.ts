const ODPT_CALENDAR_PREFIX = "odpt.Calendar:";

export function lastSegment(id: string): string {
  return id.split(".").at(-1) ?? id;
}

export function calendarName(id: string): string {
  return id.startsWith(ODPT_CALENDAR_PREFIX) ? id.slice(ODPT_CALENDAR_PREFIX.length) : id;
}
