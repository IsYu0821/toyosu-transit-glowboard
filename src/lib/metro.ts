import { lastSegment } from "./odpt";

export interface TrainTimetableStop {
  "odpt:departureTime"?: string | undefined;
  "odpt:departureStation"?: string | undefined;
  "odpt:arrivalStation"?: string | undefined;
}

export interface TrainTimetableLike {
  "odpt:trainType"?: string | undefined;
  "odpt:trainNumber"?: string | undefined;
  "odpt:destinationStation"?: Array<string> | undefined;
  "odpt:trainTimetableObject"?: Array<TrainTimetableStop> | undefined;
}

export interface TrainTypeIndex {
  byNumber: ReadonlyMap<string, string>;
  byTime: ReadonlyMap<string, string>;
}

const DESTINATIONS = new Map(
  Object.entries({
    wakoshi: "和光市",
    shinkiba: "新木場",
    kotakemukaihara: "小竹向原",
    ikebukuro: "池袋",
    kawagoeshi: "川越市",
    shinrinkoen: "森林公園",
    ogawamachi: "小川町",
    shiki: "志木",
    asakadai: "朝霞台",
    kamifukuoka: "上福岡",
    hanno: "飯能",
    kotesashi: "小手指",
    tokorozawa: "所沢",
    hoya: "保谷",
    shakujiikoen: "石神井公園",
    hibarigaoka: "ひばりヶ丘",
    kiyose: "清瀬",
    shinjukusanchome: "新宿三丁目",
    ichigaya: "市ケ谷",
    iidabashi: "飯田橋",
    toyosu: "豊洲",
    tsukishima: "月島",
    kawagoe: "川越",
  }),
);

const TRAIN_TYPES = new Map(
  Object.entries({
    local: "各停",
    express: "急行",
    rapid: "快速",
    rapidexpress: "快速急行",
    commuterexpress: "通勤急行",
    semiexpress: "準急",
    strain: "S-TRAIN",
    "s-train": "S-TRAIN",
    s_train: "S-TRAIN",
    limitedexpress: "特急",
  }),
);

const S_TRAIN_MINUTES: ReadonlySet<number> = new Set([
  17 * 60 + 29,
  18 * 60 + 29,
  19 * 60 + 29,
  20 * 60 + 30,
  21 * 60 + 30,
]);

export function destinationName(id: string): string {
  const name = lastSegment(id);
  return DESTINATIONS.get(name.toLowerCase()) ?? name;
}

export function trainTypeName(id: string | undefined): string {
  const name = lastSegment(id ?? "Local");
  return TRAIN_TYPES.get(name.toLowerCase()) ?? name;
}

export function platformForDirection(id: string): "1" | "4" {
  return lastSegment(id).toLowerCase() === "shinkiba" ? "1" : "4";
}

export function buildTrainTypeIndex(
  timetables: Array<TrainTimetableLike>,
  stationId: string,
): TrainTypeIndex {
  const byNumber = new Map<string, string>();
  const byTime = new Map<string, string>();
  for (const timetable of timetables) {
    const typeId = timetable["odpt:trainType"];
    if (typeId === undefined) {
      continue;
    }
    const type = trainTypeName(typeId);
    const number = timetable["odpt:trainNumber"];
    if (number !== undefined) {
      byNumber.set(number, type);
    }
    const stops = timetable["odpt:trainTimetableObject"] ?? [];
    const stop = stops.find(
      (item) =>
        item["odpt:departureStation"] === stationId || item["odpt:arrivalStation"] === stationId,
    );
    const time = stop?.["odpt:departureTime"];
    if (time !== undefined) {
      const destination = lastSegment(
        timetable["odpt:destinationStation"]?.[0] ?? "",
      ).toLowerCase();
      byTime.set(`${time}|${destination}`, type);
    }
  }
  return { byNumber, byTime };
}

export function trainTypeFromIndex(
  index: TrainTypeIndex,
  trainNumber: string | undefined,
  time: string,
  destinationId: string,
): string | undefined {
  if (trainNumber !== undefined) {
    const byNumber = index.byNumber.get(trainNumber);
    if (byNumber !== undefined) {
      return byNumber;
    }
  }
  return index.byTime.get(`${time}|${lastSegment(destinationId).toLowerCase()}`);
}

export function isSTrainDeparture(
  minutes: number,
  destinationId: string,
  weekday: boolean,
): boolean {
  return (
    weekday &&
    S_TRAIN_MINUTES.has(minutes) &&
    lastSegment(destinationId).toLowerCase() === "kotesashi"
  );
}
