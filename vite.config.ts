import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { config as loadDotenv } from "dotenv";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

loadDotenv({ quiet: true });

const isVercel = process.env["VERCEL"] === "1";

const securityHeaders = {
  "Content-Security-Policy": "frame-ancestors 'none'",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Permissions-Policy": "camera=(), geolocation=(), microphone=()",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
};

export default defineConfig(({ command }) => ({
  server: {
    port: 3000,
  },
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    tailwindcss(),
    tanstackStart({
      server: { entry: "server" },
    }),
    ...(command === "build"
      ? [
          isVercel
            ? nitro({
                preset: "vercel",
                vercel: {
                  functions: {
                    memory: 1024,
                    maxDuration: 60,
                    regions: ["hnd1"],
                  },
                },
                routeRules: {
                  "/**": { headers: securityHeaders },
                  "/api/health": {
                    headers: { "Cache-Control": "no-store" },
                  },
                },
              })
            : nitro({
                preset: "node-server",
                routeRules: {
                  "/**": { headers: securityHeaders },
                  "/api/health": {
                    headers: { "Cache-Control": "no-store" },
                  },
                },
              }),
        ]
      : []),
    viteReact(),
  ],
}));
