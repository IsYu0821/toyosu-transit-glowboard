import GtfsRealtimeBindings from "gtfs-realtime-bindings";
import type { transit_realtime } from "gtfs-realtime-bindings";
import { z } from "zod";

import { summarizeBuses } from "./bus-realtime";
import { createCache, getCached } from "./cache";
import type { Departure, DeparturesResult } from "./departures";
import { fetchBytes, fetchJson } from "./http";
import {
  buildTrainTypeIndex,
  destinationName,
  platformForDirection,
  throughLineName,
  trainTypeFromIndex,
  trainTypeName,
} from "./metro";
import { calendarName, lastSegment } from "./odpt";
import { serviceClock, timeToMinutes } from "./service-clock";

const PUBLIC_API = "https://api-public.odpt.org/api/v4";
const API = "https://api.odpt.org/api/v4";
const TOYOSU_STATION = "odpt.Station:TokyoMetro.Yurakucho.Toyosu";
const TOEI_BUS_URL = `${PUBLIC_API}/odpt:Bus?odpt:operator=odpt.Operator:Toei`;
const MAX_AHEAD_MINUTES = 6 * 60;
const TOYOSU_POLES = Array.from(
  { length: 13 },
  (_, index) => `odpt.BusstopPole:Toei.ToyosuStation.1025.${String(index + 1)}`,
);

const stationTimetableSchema = z.array(
  z.object({
    "odpt:calendar": z.string(),
    "odpt:railDirection": z.string().optional(),
    "odpt:stationTimetableObject": z.array(
      z.object({
        "odpt:departureTime": z.string(),
        "odpt:trainNumber": z.string().optional(),
        "odpt:trainType": z.string().optional(),
        "odpt:destinationStation": z.array(z.string()).optional(),
        "odpt:isLast": z.boolean().optional(),
      }),
    ),
  }),
);

const trainTimetableSchema = z.array(
  z.object({
    "odpt:calendar": z.string().optional(),
    "odpt:trainType": z.string().optional(),
    "odpt:trainNumber": z.string().optional(),
    "odpt:destinationStation": z.array(z.string()).optional(),
    "odpt:trainTimetableObject": z
      .array(
        z.object({
          "odpt:departureTime": z.string().optional(),
          "odpt:departureStation": z.string().optional(),
          "odpt:arrivalStation": z.string().optional(),
        }),
      )
      .optional(),
  }),
);

const busTimetableSchema = z.array(
  z.object({
    "dc:title": z.string(),
    "odpt:calendar": z.string(),
    "odpt:busstopPole": z.string(),
    "odpt:busstopPoleTimetableObject": z.array(
      z.object({
        "odpt:departureTime": z.string(),
        "odpt:destinationSign": z.string().optional(),
        "odpt:isMidnight": z.boolean().optional(),
      }),
    ),
  }),
);

const busRealtimeSchema = z.array(
  z.object({
    "dc:date": z.string().optional(),
    "odpt:fromBusstopPole": z.string().optional(),
    "odpt:toBusstopPole": z.string().optional(),
  }),
);

const calendarSchema = z.array(
  z.object({ "owl:sameAs": z.string(), "odpt:day": z.array(z.string()).optional() }),
);

type StationTimetable = z.infer<typeof stationTimetableSchema>[number];
type TrainTimetable = z.infer<typeof trainTimetableSchema>[number];
type BusTimetable = z.infer<typeof busTimetableSchema>[number];
type BusRealtimeItem = z.infer<typeof busRealtimeSchema>[number];

const metroTimetableCache = createCache<Array<StationTimetable>>(8);
const trainTimetableCache = createCache<Array<TrainTimetable>>(4);
const busTimetableCache = createCache<Array<BusTimetable>>(32);
const calendarCache = createCache<Array<string>>(16);
const alertCache = createCache<Array<string>>(1);
const busRealtimeCache = createCache<BusRealtime>(1);

interface BusRealtime {
  total: number;
  poles: Readonly<Record<string, number>>;
  at: string | null;
}

const EMPTY_BUS_REALTIME: BusRealtime = { total: 0, poles: {}, at: null };

function toHalfWidth(value: string): string {
  return value.replaceAll(/[０-９Ａ-Ｚａ-ｚ]/gu, (character) =>
    String.fromCodePoint((character.codePointAt(0) ?? 0) - 0xfe_e0),
  );
}

function odptKey(): string | null {
  const value = process.env["ODPT_CONSUMER_KEY"]?.trim() ?? "";
  return value === "" ? null : value;
}

function metroTimetableUrl(key: string): string {
  return `${API}/odpt:StationTimetable?odpt:operator=odpt.Operator:TokyoMetro&odpt:station=${TOYOSU_STATION}&acl:consumerKey=${encodeURIComponent(key)}`;
}

async function metroTimetable(key: string): Promise<Array<StationTimetable>> {
  const hit = await getCached(
    metroTimetableCache,
    "toyosu-yurakucho",
    30 * 60_000,
    6 * 3_600_000,
    () => fetchJson(metroTimetableUrl(key), stationTimetableSchema),
  );
  return hit.value;
}

function trainTimetableUrl(key: string, calendar: string): string {
  return `${API}/odpt:TrainTimetable?odpt:operator=odpt.Operator:TokyoMetro&odpt:railway=odpt.Railway:TokyoMetro.Yurakucho&odpt:calendar=${encodeURIComponent(calendar)}&acl:consumerKey=${encodeURIComponent(key)}`;
}

async function yurakuchoTrainTimetables(
  key: string,
  calendar: string,
): Promise<Array<TrainTimetable>> {
  const hit = await getCached(
    trainTimetableCache,
    `yurakucho-${calendar}`,
    30 * 60_000,
    6 * 3_600_000,
    () =>
      fetchJson(trainTimetableUrl(key, calendar), trainTimetableSchema).then((data) => {
        const wanted = calendarName(calendar);
        return data.filter((timetable) => {
          const value = timetable["odpt:calendar"];
          return value === undefined || calendarName(value) === wanted;
        });
      }),
  );
  return hit.value;
}

async function metroDepartures(
  key: string,
  holiday: boolean,
  nowMinutes: number,
): Promise<Array<Departure>> {
  const wantedCalendar = holiday ? "SaturdayHoliday" : "Weekday";
  const [data, trainTimetables] = await Promise.all([
    metroTimetable(key),
    settle(yurakuchoTrainTimetables(key, `odpt.Calendar:${wantedCalendar}`), []),
  ]);
  const typeIndex = buildTrainTypeIndex(trainTimetables.value, TOYOSU_STATION);
  const departures: Array<Departure> = [];
  for (const table of data) {
    const calendar = calendarName(table["odpt:calendar"]);
    const usesToday =
      calendar === wantedCalendar ||
      (holiday && (calendar === "Holiday" || calendar === "Saturday"));
    if (!usesToday) {
      continue;
    }
    const platform = platformForDirection(table["odpt:railDirection"] ?? "");
    for (const item of table["odpt:stationTimetableObject"]) {
      const minutes = timeToMinutes(item["odpt:departureTime"]);
      if (minutes < nowMinutes || minutes > nowMinutes + MAX_AHEAD_MINUTES) {
        continue;
      }
      const destinationId = item["odpt:destinationStation"]?.[0] ?? "";
      const resolvedType =
        trainTypeFromIndex(
          typeIndex,
          item["odpt:trainNumber"],
          item["odpt:departureTime"],
          destinationId,
        ) ?? trainTypeName(item["odpt:trainType"]);
      const through = resolvedType === "S-TRAIN" ? undefined : throughLineName(destinationId);
      const type = through === undefined ? resolvedType : "有楽町線内各駅";
      departures.push({
        kind: "metro",
        time: item["odpt:departureTime"],
        minutes,
        type,
        destination: destinationName(destinationId),
        through,
        platform,
        isLast: item["odpt:isLast"] === true,
      });
    }
  }
  return departures;
}

async function busTimetable(pole: string): Promise<Array<BusTimetable>> {
  const hit = await getCached(busTimetableCache, pole, 60 * 60_000, 12 * 3_600_000, () =>
    fetchJson(
      `${PUBLIC_API}/odpt:BusstopPoleTimetable?odpt:busstopPole=${encodeURIComponent(pole)}`,
      busTimetableSchema,
    ),
  );
  return hit.value;
}

async function calendarDays(id: string): Promise<Array<string>> {
  if (!id.includes("Specific")) {
    return [];
  }
  const hit = await getCached(calendarCache, id, 6 * 3_600_000, 24 * 3_600_000, () =>
    fetchJson(
      `${PUBLIC_API}/odpt:Calendar?owl:sameAs=${encodeURIComponent(id)}`,
      calendarSchema,
    ).then((data) => data[0]?.["odpt:day"] ?? []),
  );
  return hit.value;
}

async function busDepartures(
  date: string,
  holiday: boolean,
  nowMinutes: number,
): Promise<Array<Departure>> {
  const settled = await Promise.allSettled(TOYOSU_POLES.map((pole) => busTimetable(pole)));
  if (settled.every((result) => result.status === "rejected")) {
    throw new Error("All bus stop timetables failed to load");
  }
  const tables = settled.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
  const calendars = [...new Set(tables.map((table) => table["odpt:calendar"]))];
  const dayMap = new Map(
    await Promise.all(
      calendars.map(async (calendar) => [calendar, await calendarDays(calendar)] as const),
    ),
  );
  const departures: Array<Departure> = [];
  for (const table of tables) {
    const calendar = table["odpt:calendar"];
    const days = dayMap.get(calendar) ?? [];
    const runs = calendar.includes("Specific")
      ? days.includes(date)
      : (holiday ? ["SaturdayHoliday", "Holiday", "Saturday"] : ["Weekday"]).includes(
          calendarName(calendar),
        );
    if (!runs) {
      continue;
    }
    const route = toHalfWidth(table["dc:title"].split(":")[0] ?? "");
    for (const item of table["odpt:busstopPoleTimetableObject"]) {
      const minutes = timeToMinutes(item["odpt:departureTime"], item["odpt:isMidnight"] === true);
      if (minutes < nowMinutes || minutes > nowMinutes + MAX_AHEAD_MINUTES) {
        continue;
      }
      departures.push({
        kind: "bus",
        time: item["odpt:departureTime"],
        minutes,
        type: route,
        destination: item["odpt:destinationSign"] ?? "",
        platform: lastSegment(table["odpt:busstopPole"]),
        isLast: false,
      });
    }
  }
  return departures;
}

function pickText(value: transit_realtime.ITranslatedString | null | undefined): string {
  const translations = value?.translation ?? [];
  const japanese = translations.find((item) => item.language === "ja") ?? translations[0];
  return japanese?.text ?? "";
}

async function metroAlerts(key: string): Promise<Array<string>> {
  const hit = await getCached(alertCache, "yurakucho", 60_000, 10 * 60_000, async () => {
    const bytes = await fetchBytes(
      `${API}/gtfs/realtime/tokyometro_odpt_train_alert?acl:consumerKey=${encodeURIComponent(key)}`,
    );
    const feed = GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(bytes);
    const texts: Array<string> = [];
    for (const entity of feed.entity) {
      const alert = entity.alert;
      if (alert === null || alert === undefined) {
        continue;
      }
      const routes = (alert.informedEntity ?? [])
        .map((informed) => informed.routeId ?? "")
        .join(" ");
      const text = [pickText(alert.headerText), pickText(alert.descriptionText)]
        .filter((part) => part !== "")
        .join(" ");
      const targetsYurakucho =
        routes === "" || /Yurakucho|有楽町|Y/u.test(routes) || text.includes("有楽町");
      if (text !== "" && targetsYurakucho) {
        texts.push(text);
      }
    }
    return texts;
  });
  return hit.value;
}

function latestBusTimestamp(buses: Array<BusRealtimeItem>): string | null {
  let latestMillis = Number.NEGATIVE_INFINITY;
  let latest: string | null = null;
  for (const bus of buses) {
    const value = bus["dc:date"];
    if (value === undefined) {
      continue;
    }
    const millis = Date.parse(value);
    if (Number.isFinite(millis) && millis > latestMillis) {
      latestMillis = millis;
      latest = new Date(millis).toISOString();
    }
  }
  return latest;
}

async function busesAtToyosu(): Promise<BusRealtime> {
  const hit = await getCached(busRealtimeCache, "toyosu", 30_000, 5 * 60_000, async () => {
    const buses = await fetchJson(TOEI_BUS_URL, busRealtimeSchema);
    return {
      ...summarizeBuses(buses),
      at: latestBusTimestamp(buses),
    };
  });
  return hit.value;
}

interface Settled<T> {
  value: T;
  ok: boolean;
}

async function settle<T>(request: Promise<T>, fallback: T): Promise<Settled<T>> {
  try {
    return { value: await request, ok: true };
  } catch {
    return { value: fallback, ok: false };
  }
}

function byMinutes(a: Departure, b: Departure): number {
  return a.minutes - b.minutes;
}

export async function loadDepartures(): Promise<DeparturesResult> {
  const { date, minutes, holiday } = serviceClock(new Date());
  const key = odptKey();
  const [metro, bus, alerts, nearby] = await Promise.all([
    key === null
      ? Promise.resolve<Settled<Array<Departure>>>({ value: [], ok: false })
      : settle(metroDepartures(key, holiday, minutes), []),
    settle(busDepartures(date, holiday, minutes), []),
    key === null
      ? Promise.resolve<Settled<Array<string>>>({ value: [], ok: true })
      : settle(metroAlerts(key), []),
    settle(busesAtToyosu(), EMPTY_BUS_REALTIME),
  ]);

  return {
    serviceDate: date,
    holiday,
    metroStatus: key === null ? "missing-key" : metro.ok ? "ok" : "error",
    busStatus: bus.ok ? "ok" : "error",
    metro: metro.value.toSorted(byMinutes).slice(0, 12),
    bus: bus.value.toSorted(byMinutes).slice(0, 16),
    alerts: alerts.value,
    busesAtStop: nearby.value.total,
    busPoles: nearby.value.poles,
    busRealtimeAt: nearby.value.at,
    fetchedAt: new Date().toISOString(),
  };
}
