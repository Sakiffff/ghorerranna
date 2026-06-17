// @lovable.dev/vite-tanstack-config already includes tanstackStart, viteReact, tailwindcss,
// tsConfigPaths, cloudflare (build-only), componentTagger (dev-only), VITE_* env injection,
// @ path alias, React/TanStack dedupe, error logger plugins, and sandbox detection.
import path from "node:path";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  // Load all (non VITE_-prefixed) env vars into process.env for server routes
  // (e.g. SUPABASE_SERVICE_ROLE_KEY, LOVABLE_API_KEY). Do NOT expose to client.
  const serverEnv = loadEnv(mode ?? "development", process.cwd(), "");
  Object.assign(process.env, serverEnv);

  return {
    vite: {
      resolve: {
        alias: {
          "entities/lib/decode.js": path.resolve(
            __dirname,
            "node_modules/entities/lib/decode.js",
          ),
          "entities/lib/encode.js": path.resolve(
            __dirname,
            "node_modules/entities/lib/encode.js",
          ),
          entities: path.resolve(__dirname, "node_modules/entities"),
        },
      },
    },
  };
});
