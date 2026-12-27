import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@shared": path.resolve(__dirname, "shared"),
      "@": path.resolve(__dirname, "src"),
    },
  },
  test: {
    environment: "edge-runtime",
    include: ["shared/**/*.test.ts", "convex/**/*.test.ts", "src/**/*.test.ts"],
    server: { deps: { inline: ["convex-test", "@convex-dev/auth", "@convex-dev/rate-limiter"] } },
  },
});
