import mongoose from "mongoose";
import { config } from "../server/src/config.js";

if (config.useMemoryDb) {
  console.error("USE_MEMORY_DB is true. Set it to false to check MongoDB.");
  process.exit(1);
}

try {
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
  const database = mongoose.connection.db.databaseName;
  const collections = await mongoose.connection.db.listCollections({}, { nameOnly: true }).toArray();
  const counts = {};
  for (const { name } of collections) {
    counts[name] = await mongoose.connection.db.collection(name).countDocuments();
  }
  console.log(JSON.stringify({
    connected: true,
    database,
    host: mongoose.connection.host,
    port: mongoose.connection.port,
    collections: counts
  }, null, 2));
  await mongoose.disconnect();
} catch (error) {
  console.error(`MongoDB check failed: ${error.message}`);
  process.exit(1);
}
