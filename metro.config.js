const { dirname, join } = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// pdf-lib imports tslib 1, whose "import" entry has no default export once Metro turns
// it into CommonJS, so every PDF made in the browser failed. This build of it works.
const TSLIB = join(
  dirname(require.resolve("tslib", { paths: [require.resolve("pdf-lib/package.json")] })),
  "tslib.es6.js",
);

config.resolver.resolveRequest = (context, moduleName, platform) =>
  moduleName === "tslib" && /[\\/]node_modules[\\/]pdf-lib[\\/]/.test(context.originModulePath)
    ? { type: "sourceFile", filePath: TSLIB }
    : context.resolveRequest(context, moduleName, platform);

module.exports = config;
