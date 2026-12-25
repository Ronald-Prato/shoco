import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@shared": path.resolve(__dirname, "shared") } },
  test: {
    environment: "edge-runtime",
    include: ["shared/**/*.test.ts", "convex/**/*.test.ts"],
    server: { deps: { inline: ["convex-test", "@convex-dev/auth", "@convex-dev/rate-limiter"] } },
  },
});
