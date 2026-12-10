import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

function validateClientEnv(env: Record<string, string | undefined>) {
  if (env.VITE_GROQ_API_KEY?.trim()) {
    throw new Error("Remove VITE_GROQ_API_KEY from the client build environment.");
  }
  const key = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!key || key.startsWith("sb_publishable_")) return;
  let role: unknown;
  try {
    const [, payload] = key.split(".");
    role = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")).role;
  } catch {
    throw new Error("VITE_SUPABASE_ANON_KEY must be a public Supabase key.");
  }
  if (role !== "anon") throw new Error("VITE_SUPABASE_ANON_KEY must be a public Supabase key.");
}

export default defineConfig(({ command, mode }) => {
  if (command === "build") validateClientEnv({ ...loadEnv(mode, process.cwd(), "VITE_"), ...process.env });
  return {
    plugins: [react()],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    server: {
      port: 5173,
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            leaflet: ["leaflet"],
            motion: ["framer-motion"],
          },
        },
      },
    },
  };
});
