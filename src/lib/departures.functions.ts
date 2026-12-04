import { queryOptions } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";

import type { DeparturesResult } from "./departures";
import { loadDepartures } from "./departures.server";

export const getDepartures = createServerFn({ method: "GET" }).handler(
  (): Promise<DeparturesResult> => loadDepartures(),
);

export const departuresQuery = queryOptions({
  queryKey: ["departures"],
  queryFn: () => getDepartures(),
  refetchInterval: 30_000,
  staleTime: 10_000,
  retry: 1,
});
