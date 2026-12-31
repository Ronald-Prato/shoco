/**
 * The whole app on this machine: a local Convex backend that needs no account,
 * the production web build in front of it, and an OpenAI that is not real. Everything lives in .e2e/.
 *
 *   node e2e/stack.mjs          keeps it running, to click through by hand
 *   node e2e/stack.mjs --keep   the same, without rebuilding the web app
 *
 * With E2E_PORT and E2E_CONVEX_PORT, two copies of the project can run at the same time.
 */
import { spawn } from "node:child_process";
import { cp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { JEV_URL, OPENAI_URL, startOpenAI } from "./openai.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const WORK = join(ROOT, ".e2e");
const BACKEND = join(WORK, "backend");
const DIST = join(WORK, "dist");
const PORT = Number(process.env.E2E_PORT ?? 4173);
/** The next one serves HTTP actions. */
const CONVEX_PORT = Number(process.env.E2E_CONVEX_PORT ?? 3210);
export const APP_URL = `http://localhost:${PORT}`;
const CONVEX = join(ROOT, "node_modules/.bin/convex");

const BACKEND_ENV = {
  AUTH_GOOGLE_CLIENT_ID: "not-used-in-tests",
  AUTH_GOOGLE_CLIENT_SECRET: "not-used-in-tests",
  JEV_API_KEY: "not-used-in-tests",
  JEV_BASE_URL: JEV_URL,
  OPENAI_API_KEY: "not-used-in-tests",
  OPENAI_BASE_URL: OPENAI_URL,
  SITE_URL: APP_URL,
  TEST_SIGN_IN: "enabled",
};

function run(command, args, options) {
  return new Promise((done, fail) => {
    const child = spawn(command, args, { ...options, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (data) => (output += data));
    child.stderr.on("data", (data) => (output += data));
    child.on("error", fail);
    child.on("close", (code) =>
      code === 0 ? done(output) : fail(new Error(`${command} ${args.join(" ")}\n${output}`)),
    );
  });
}

/**
 * A copy of the backend, so the .env.local of the project is never touched. It
 * always starts with an empty database: old rows may not fit a schema that changed.
 */
async function startBackend() {
  await rm(BACKEND, { recursive: true, force: true });
  await mkdir(BACKEND, { recursive: true });
  for (const name of ["convex", "shared"]) {
    await cp(join(ROOT, name), join(BACKEND, name), { recursive: true });
  }
  await cp(join(ROOT, "package.json"), join(BACKEND, "package.json"));
  await symlink(join(ROOT, "node_modules"), join(BACKEND, "node_modules"));
  const env = { ...process.env, CONVEX_AGENT_MODE: "anonymous" };
  const ports = ["--local-cloud-port", CONVEX_PORT, "--local-site-port", CONVEX_PORT + 1];
  const options = ["--typecheck", "disable", "--tail-logs", "disable", ...ports.map(String)];
  const child = spawn(CONVEX, ["dev", ...options], {
    cwd: BACKEND,
    env,
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  let output = "";
  const ready = new Promise((done, fail) => {
    let configured = null;
    const read = (data) => {
      output += data;
      // The first push stops here until the variables exist. The watcher then tries again.
      if (!configured && /environment variables? .* (declared|required|not set)/i.test(output)) {
        configured = setBackendEnv(env);
        configured.catch(fail);
      }
      // It may be ready before the last variable is there, and that one decides who gets in.
      if (configured && /functions ready/i.test(output)) configured.then(done, fail);
    };
    child.stdout.on("data", read);
    child.stderr.on("data", read);
    child.on("close", () => fail(new Error(`The backend stopped\n${output}`)));
    setTimeout(() => fail(new Error(`The backend took too long\n${output}`)), 90_000).unref();
  });
  const stop = () => {
    child.removeAllListeners("close");
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      // Already gone.
    }
  };
  // It runs in a process group of its own, so it would outlive this process.
  process.on("exit", stop);
  await ready.catch((error) => {
    stop();
    throw error;
  });
  return { stop, env };
}

async function setBackendEnv(env) {
  const file = join(BACKEND, ".env.stack");
  const lines = Object.entries(BACKEND_ENV).map(([name, value]) => `${name}=${value}\n`);
  await writeFile(file, lines.join(""));
  // All at once: every change makes the backend push again.
  await run(CONVEX, ["env", "set", "--force", "--from-file", file], { cwd: BACKEND, env });
}

/** Runs a function of the backend that the app cannot call. */
export const runInternal = async (name, args) =>
  JSON.parse(
    await run(CONVEX, ["run", name, JSON.stringify(args)], {
      cwd: BACKEND,
      env: { ...process.env, CONVEX_AGENT_MODE: "anonymous" },
    }),
  );

/** The rows of a table, newest first. */
export const rowsOf = async (table) =>
  JSON.parse(
    await run(CONVEX, ["data", table, "--limit", "1000", "--format", "jsonArray"], {
      cwd: BACKEND,
      env: { ...process.env, CONVEX_AGENT_MODE: "anonymous" },
    }),
  );

async function buildWeb() {
  await run(
    join(ROOT, "node_modules/.bin/expo"),
    ["export", "--platform", "web", "--output-dir", DIST],
    {
      cwd: ROOT,
      env: {
        ...process.env,
        EXPO_PUBLIC_CONVEX_URL: `http://127.0.0.1:${CONVEX_PORT}`,
        EXPO_PUBLIC_TEST_SIGN_IN: "enabled",
      },
    },
  );
}

const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".ttf": "font/ttf",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".wav": "audio/wav",
};

/** Files as they are, and index.html for every route, like vercel.json does. */
function serveWeb() {
  const server = createServer(async (request, response) => {
    const path = decodeURIComponent(new URL(request.url, APP_URL).pathname);
    const file = extname(path) in TYPES ? join(DIST, path) : join(DIST, "index.html");
    try {
      const body = await readFile(file);
      response.writeHead(200, { "content-type": TYPES[extname(file)] }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  return new Promise((done, fail) => {
    server.on("error", fail);
    server.listen(PORT, () => done(server));
  });
}

export async function startStack({ rebuild = true } = {}) {
  const [backend, , openAI] = await Promise.all([
    startBackend(),
    rebuild ? buildWeb() : undefined,
    startOpenAI(),
  ]);
  const server = await serveWeb();
  return {
    stop() {
      server.close();
      server.closeAllConnections();
      openAI.close();
      openAI.closeAllConnections();
      backend.stop();
    },
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit(0));
  await startStack({ rebuild: !process.argv.includes("--keep") });
  console.log(`Ready at ${APP_URL}. Press Ctrl+C to stop.`);
}
