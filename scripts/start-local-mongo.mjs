import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = 27017;
const binary = path.join(
  projectRoot,
  "tools",
  "mongodb",
  "MongoDB",
  "Server",
  "8.0",
  "bin",
  process.platform === "win32" ? "mongod.exe" : "mongod"
);
const dataDirectory = path.join(projectRoot, ".mongodb-data");
const logDirectory = path.join(projectRoot, ".mongodb-logs");
const logFile = path.join(logDirectory, "mongod.log");

function portIsOpen() {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: "127.0.0.1", port });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
    socket.setTimeout(700, () => {
      socket.destroy();
      resolve(false);
    });
  });
}

if (await portIsOpen()) {
  console.log("MongoDB is already available on mongodb://127.0.0.1:27017");
  await new Promise((resolve) => {
    const keepAlive = setInterval(() => {}, 60_000);
    const stop = () => {
      clearInterval(keepAlive);
      resolve();
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
  });
  process.exit(0);
}

if (!fs.existsSync(binary)) {
  console.error(`MongoDB server binary not found at ${binary}`);
  console.error("Reinstall the project-local MongoDB tools or run `npm run dev:memory`.");
  process.exit(1);
}

fs.mkdirSync(dataDirectory, { recursive: true });
fs.mkdirSync(logDirectory, { recursive: true });

const child = spawn(binary, [
  "--dbpath", dataDirectory,
  "--bind_ip", "127.0.0.1",
  "--port", String(port),
  "--logpath", logFile,
  "--logappend"
], {
  cwd: projectRoot,
  stdio: ["ignore", "inherit", "inherit"],
  windowsHide: true
});

child.once("error", (error) => {
  console.error(`Unable to start MongoDB: ${error.message}`);
  process.exit(1);
});

const deadline = Date.now() + 15_000;
while (!(await portIsOpen()) && Date.now() < deadline) {
  await new Promise((resolve) => setTimeout(resolve, 250));
}

if (!(await portIsOpen())) {
  console.error(`MongoDB did not become ready. Check ${logFile}`);
  child.kill();
  process.exit(1);
}

console.log(`MongoDB 8.0 ready on mongodb://127.0.0.1:${port}`);
console.log(`Data directory: ${dataDirectory}`);

const stop = () => {
  if (!child.killed) child.kill("SIGTERM");
};
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
child.once("exit", (code) => process.exit(code ?? 0));
