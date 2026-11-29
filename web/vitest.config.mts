import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    // El modo mock es opt-in explícito (config.ts): los tests unitarios nunca tocan Devnet ni Supabase.
    env: { NEXT_PUBLIC_USE_MOCKS: "true" },
    include: ["src/**/*.test.ts"],
  },
});
