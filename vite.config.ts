import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      includeAssets: ["favicon.svg", "branding/icon.svg", "branding/icon-maskable.svg", "branding/apple-touch-icon.svg"],
      manifest: {
        name: "Creator OS",
        short_name: "CreatorOS",
        description: "Creator planning app for content, trips, calendar, reflections, and analytics.",
        theme_color: "#070711",
        background_color: "#070711",
        display: "standalone",
        start_url: "/",
        scope: "/",
        icons: [
          {
            src: "/branding/icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any",
          },
          {
            src: "/branding/icon-maskable.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "maskable",
          },
        ],
      },
      devOptions: {
        // Keep the service worker OFF during `vite dev` — an active dev SW
        // serves stale cached builds and hides fresh code changes. The PWA
        // still builds for production; test install via `npm run preview`.
        enabled: false,
      },
    }),
  ],
  server: {
    port: 5273,
    open: true,
  },
});
