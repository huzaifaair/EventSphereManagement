import http from "node:http";
import { Server } from "socket.io";
import { config } from "./config.js";
import { createApp } from "./app.js";
import { createStore } from "./db/store.js";
import { seedStore } from "./db/seed.js";

let store;
try {
  store = await createStore(config);
} catch (error) {
  const target = config.useMemoryDb ? "the in-memory store" : "MongoDB";
  console.error(`EventSphere could not connect to ${target}.`);
  console.error(error.message);
  if (!config.useMemoryDb) {
    console.error("Start the project with `npm run dev` so the bundled local MongoDB server starts first.");
  }
  process.exit(1);
}
if (config.seedData) await seedStore(store);
const app = createApp({ store });
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: config.clientOrigins, credentials: true } });
app.set("io", io);

io.on("connection", (socket) => {
  socket.on("user:join", (userId) => socket.join(`user:${userId}`));
});

server.listen(config.port, () => {
  console.log(`EventSphere API ready on http://localhost:${config.port} using ${store.kind}`);
});
