import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ command, mode }) => {
  // A build without these ships a site that can't reach Supabase; fail it so Cloudflare never deploys it.
  const env = { ...process.env, ...loadEnv(mode, process.cwd()) };
  if (
    command === "build" &&
    mode !== "test" &&
    (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY)
  ) {
    throw new Error(
      "VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be set for a build.",
    );
  }
  return {
    plugins: [
      react(),
      VitePWA({
        registerType: "autoUpdate",
        manifest: {
          name: "NarsKaNa",
          short_name: "NarsKaNa",
          description: "Flashcards and quizzes for Filipino nursing reviewees.",
          start_url: "/",
          display: "standalone",
          background_color: "#120f17",
          theme_color: "#120f17",
          icons: [
            { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
            {
              src: "/icon-512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "any maskable",
            },
          ],
        },
        workbox: {
          globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
          navigateFallback: "/index.html",
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024, // PDF reader and OCR chunks
          // Supabase calls are not cached here; the app's offline data layer handles them.
          runtimeCaching: [],
        },
      }),
    ],
  };
});
