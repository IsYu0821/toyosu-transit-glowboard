export interface Departure {
  kind: "metro" | "bus";
  time: string;
  minutes: number;
  type: string;
  destination: string;
  through?: string | undefined;
  platform: string;
  isLast: boolean;
}

export interface DeparturesResult {
  serviceDate: string;
  holiday: boolean;
  metroStatus: "ok" | "error" | "missing-key";
  busStatus: "ok" | "error";
  metro: Array<Departure>;
  bus: Array<Departure>;
  alerts: Array<string>;
  busesAtStop: number;
  busPoles: Readonly<Record<string, number>>;
  busRealtimeAt: string | null;
  fetchedAt: string;
}
