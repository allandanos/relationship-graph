import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: {
      "/api/graph": {
        target: "http://localhost:8080",
        changeOrigin: true,
      },
      "/api/relationship-types": {
        target: "http://localhost:8080",
        changeOrigin: true,
      },
      "/api/avatar": {
        target: "http://localhost:5173",
        configure: (proxy, _options) => {
          proxy.on("error", (err) => {
            console.log("proxy error", err);
          });
        },
        bypass: async (req, res) => {
          const urlParam = new URL(req.url, "http://localhost").searchParams.get("url");
          if (!urlParam) {
            res.statusCode = 400;
            res.end("Missing url parameter");
            return;
          }
          try {
            const upstream = await fetch(urlParam, {
              headers: {
                "User-Agent": "Mozilla/5.0",
              },
            });
            res.statusCode = upstream.status;
            res.setHeader("Access-Control-Allow-Origin", "*");
            res.setHeader("Cache-Control", "public, max-age=604800");
            res.setHeader("Content-Type", upstream.headers.get("content-type") ?? "image/png");
            const body = await upstream.arrayBuffer();
            res.end(Buffer.from(body));
          } catch (err) {
            res.statusCode = 502;
            res.end("Failed to fetch avatar");
          }
          return false;
        },
      },
    },
  },
});
