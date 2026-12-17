import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { MongoMemoryReplSet } from "mongodb-memory-server";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const nextCli = path.join(projectRoot, "node_modules", "next", "dist", "bin", "next");
const port = Number.parseInt(process.env.YUUPZ_LOCAL_PORT ?? "3001", 10);
const appUrl = `http://localhost:${port}`;
const databaseName = "yuupz_lms_dev_local";

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("YUUPZ_LOCAL_PORT must be a valid TCP port number.");
}

let replicaSet;
let nextProcess;
let requestedSignal;

const forwardSignal = (signal) => {
  requestedSignal = signal;
  nextProcess?.kill(signal);
};

try {
  replicaSet = await MongoMemoryReplSet.create({
    replSet: {
      count: 1,
      ip: "127.0.0.1",
      name: "rs0",
      storageEngine: "wiredTiger",
    },
  });

  const databaseUri = replicaSet.getUri(databaseName);
  const environment = {
    ...process.env,
    BETTER_AUTH_SECRET: randomBytes(32).toString("base64url"),
    BETTER_AUTH_URL: appUrl,
    MONGODB_DB: databaseName,
    MONGODB_URI: databaseUri,
    NODE_ENV: "development",
    SEED_DEMO_DATA: "true",
    YUUPZ_NEXT_DIST_DIR: `next-local-memory-build-${port}`,
  };

  console.info("Starting Yuupz with a disposable local MongoDB replica set.");
  console.info(`Local app URL: ${appUrl}`);
  console.info("Demo accounts are seeded on first startup; database data is temporary.");

  nextProcess = spawn(
    process.execPath,
    [nextCli, "dev", "--hostname", "127.0.0.1", "--port", String(port)],
    {
      cwd: projectRoot,
      env: environment,
      stdio: "inherit",
      windowsHide: true,
    },
  );

  process.once("SIGINT", () => forwardSignal("SIGINT"));
  process.once("SIGTERM", () => forwardSignal("SIGTERM"));

  const result = await new Promise((resolve, reject) => {
    nextProcess.once("error", reject);
    nextProcess.once("exit", (code, signal) => resolve({ code, signal }));
  });

  process.exitCode =
    requestedSignal === "SIGINT" || requestedSignal === "SIGTERM" ? 0 : (result.code ?? 1);
} catch (error) {
  console.error("Could not start the local Yuupz development stack.");
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  if (replicaSet) {
    await replicaSet.stop();
    console.info("Stopped the disposable local MongoDB replica set.");
  }
}
