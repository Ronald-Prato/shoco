const { defineConfig } = require("eslint/config");
const expo = require("eslint-config-expo/flat");

/** Those of the app know the colours of the theme, also on a phone. */
const NATIVE = [
  { name: "react-native", message: "Use @/ui/primitives." },
  { name: "react-native-svg", message: "Use @/ui/svg." },
];

module.exports = defineConfig([
  expo,
  { ignores: ["dist/*", ".e2e/**", ".expo/*", "convex/_generated/*", "shared/invoice/fonts/*"] },
  {
    rules: {
      "no-console": ["error", { allow: ["warn", "error"] }],
      eqeqeq: ["error", "always"],
    },
  },
  {
    files: ["convex/**/*.ts"],
    ignores: ["convex/lib/functions.ts", "convex/**/*.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/_generated/server"],
              importNames: ["query", "mutation"],
              message: "Use publicQuery, companyQuery or companyMutation from lib/functions.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "convex/react",
              importNames: ["useMutation"],
              message: "Use the one from lib/online, which never sends anything late.",
            },
            ...NATIVE,
          ],
        },
      ],
    },
  },
  {
    // Where the pieces are made, and what only runs on a phone.
    files: ["src/ui/{primitives.tsx,svg.tsx,theme.ts}", "src/**/*.native.{ts,tsx}"],
    rules: { "no-restricted-imports": "off" },
  },
  {
    files: ["scripts/**", "e2e/**", "*.js"],
    languageOptions: {
      globals: {
        process: "readonly",
        __dirname: "readonly",
        console: "readonly",
        Buffer: "readonly",
      },
    },
    rules: { "no-console": "off" },
  },
]);
