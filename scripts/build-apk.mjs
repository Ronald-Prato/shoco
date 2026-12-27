/**
 * Makes the app for Android on this machine: build/shoco-<version>.apk, ready to install.
 *
 *   bun run apk
 *
 * It talks to the deployment in .env.local. It needs the Android SDK and a JDK (17 or newer: a
 * JRE has no compiler), and a key to sign with, which the first run makes in ~/.config/shoco.
 * Android only installs a new version over an old one if both have the same key: keep a copy of
 * that folder.
 */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const ANDROID = join(ROOT, "android");
const KEYS = join(homedir(), ".config/shoco");
const KEY = join(KEYS, "release.keystore");
const PASSWORD = join(KEYS, "password.txt");
const ALIAS = "shoco";
/** Every phone of the last ten years. */
const ARCHITECTURES = "arm64-v8a,armeabi-v7a";

/** The one in JAVA_HOME, or one that Gradle downloaded for another project. */
function jdk() {
  const downloads = join(homedir(), ".gradle/jdks");
  const downloaded = existsSync(downloads)
    ? readdirSync(downloads).map((name) => join(downloads, name))
    : [];
  const found = [process.env.JAVA_HOME, "/usr/lib/jvm/default-java", ...downloaded].find(
    (home) => home && existsSync(join(home, "bin/javac")),
  );
  if (!found) throw new Error("Set JAVA_HOME to a JDK, version 17 or newer.");
  return found;
}

const env = {
  ...process.env,
  ANDROID_HOME: process.env.ANDROID_HOME ?? join(homedir(), "Android/Sdk"),
  JAVA_HOME: jdk(),
  NODE_ENV: "production",
};
const run = (command, args, cwd = ROOT) =>
  execFileSync(command, args, { cwd, env, stdio: "inherit" });

/** Signs with our key: Gradle leaves the one for tests, which everybody has. */
function sign(built, result) {
  const tools = join(env.ANDROID_HOME, "build-tools");
  const newest = readdirSync(tools)
    .sort((one, other) => one.localeCompare(other, "en", { numeric: true }))
    .at(-1);
  const apksigner = join(tools, newest, "apksigner");
  const key = ["--ks", KEY, "--ks-key-alias", ALIAS, "--ks-pass", `file:${PASSWORD}`];
  run(apksigner, ["sign", ...key, "--out", result, built]);
  const signed = execFileSync(apksigner, ["verify", "--print-certs", result], { env });
  if (!signed.toString().includes("CN=Shoco")) throw new Error("It has the wrong signature.");
}

function makeKey() {
  if (!existsSync(KEY)) {
    mkdirSync(KEYS, { recursive: true, mode: 0o700 });
    writeFileSync(PASSWORD, randomBytes(24).toString("hex"), { mode: 0o600, flag: "wx" });
    const kind = ["-keyalg", "RSA", "-keysize", "4096", "-validity", "10000"];
    const secret = ["-storepass:file", PASSWORD, "-keypass:file", PASSWORD];
    const place = ["-keystore", KEY, "-storetype", "PKCS12", "-alias", ALIAS];
    run(join(env.JAVA_HOME, "bin/keytool"), [
      "-genkeypair",
      ...place,
      ...kind,
      ...secret,
      "-dname",
      "CN=Shoco",
    ]);
    chmodSync(KEY, 0o600);
    console.log(`Made a new key to sign with. Keep a copy of ${KEYS}`);
  }
}

makeKey();
run("bunx", ["expo", "prebuild", "--platform", "android", "--clean", "--no-install"]);
run(
  "./gradlew",
  [
    ":app:assembleRelease",
    `-PreactNativeArchitectures=${ARCHITECTURES}`,
    // The 2 GB of the template are not enough to shrink the app.
    "-Dorg.gradle.jvmargs=-Xmx6g -XX:MaxMetaspaceSize=1g",
  ],
  ANDROID,
);

const { version } = JSON.parse(readFileSync(join(ROOT, "app.json"), "utf8")).expo;
const result = join(ROOT, "build", `shoco-${version}.apk`);
mkdirSync(join(ROOT, "build"), { recursive: true });
sign(join(ANDROID, "app/build/outputs/apk/release/app-release.apk"), result);
console.log(result);
