import { createFileRoute } from "@tanstack/react-router";

import { loadDepartures } from "@/lib/departures.server";

export const Route = createFileRoute("/api/departures")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const data = await loadDepartures();
          return Response.json(data, {
            headers: {
              "Access-Control-Allow-Origin": "*",
              "Cache-Control": "public, max-age=15, stale-while-revalidate=30",
            },
          });
        } catch {
          return Response.json(
            { error: "departures_unavailable" },
            {
              status: 503,
              headers: {
                "Access-Control-Allow-Origin": "*",
                "Cache-Control": "no-store",
              },
            },
          );
        }
      },
    },
  },
});
