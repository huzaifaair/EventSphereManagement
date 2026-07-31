import mongoose from "mongoose";
import { models } from "./models.js";

const clone = (value) => JSON.parse(JSON.stringify(value));
const makeId = () => new mongoose.Types.ObjectId().toString();
const normalize = (doc) => {
  if (!doc) return null;
  const value = typeof doc.toObject === "function" ? doc.toObject() : doc;
  const copy = clone(value);
  copy.id = String(copy.id || copy._id);
  delete copy._id;
  return copy;
};

const matches = (record, filter = {}) =>
  Object.entries(filter).every(([key, expected]) => {
    const actual = record[key];
    if (expected && typeof expected === "object" && !Array.isArray(expected)) {
      if ("$in" in expected) return expected.$in.map(String).includes(String(actual));
      if ("$ne" in expected) return String(actual) !== String(expected.$ne);
    }
    if (Array.isArray(actual)) return actual.map(String).includes(String(expected));
    return String(actual) === String(expected);
  });

export class MemoryStore {
  constructor() {
    this.kind = "memory";
    this.data = Object.fromEntries(Object.keys(models).map((name) => [name, []]));
  }

  async create(collection, values) {
    const now = new Date().toISOString();
    const record = { ...clone(values), id: values.id || makeId(), createdAt: now, updatedAt: now };
    this.data[collection].push(record);
    return clone(record);
  }

  async find(collection, filter = {}) {
    return clone(this.data[collection].filter((record) => matches(record, filter)));
  }

  async findOne(collection, filter = {}) {
    const record = this.data[collection].find((item) => matches(item, filter));
    return record ? clone(record) : null;
  }

  async findById(collection, id) {
    return this.findOne(collection, { id });
  }

  async updateById(collection, id, values) {
    const index = this.data[collection].findIndex((item) => String(item.id) === String(id));
    if (index < 0) return null;
    this.data[collection][index] = {
      ...this.data[collection][index],
      ...clone(values),
      id: this.data[collection][index].id,
      updatedAt: new Date().toISOString()
    };
    return clone(this.data[collection][index]);
  }

  async deleteById(collection, id) {
    const index = this.data[collection].findIndex((item) => String(item.id) === String(id));
    if (index < 0) return false;
    this.data[collection].splice(index, 1);
    return true;
  }

  async clear() {
    Object.keys(this.data).forEach((key) => { this.data[key] = []; });
  }
}

export class MongoStore {
  constructor() {
    this.kind = "mongodb";
  }

  async create(collection, values) {
    return normalize(await models[collection].create(values));
  }

  async find(collection, filter = {}) {
    const docs = await models[collection].find(filter).lean();
    return docs.map(normalize);
  }

  async findOne(collection, filter = {}) {
    return normalize(await models[collection].findOne(filter).lean());
  }

  async findById(collection, id) {
    if (!mongoose.isValidObjectId(id)) return null;
    return normalize(await models[collection].findById(id).lean());
  }

  async updateById(collection, id, values) {
    if (!mongoose.isValidObjectId(id)) return null;
    return normalize(await models[collection].findByIdAndUpdate(id, values, { new: true, runValidators: true }).lean());
  }

  async deleteById(collection, id) {
    if (!mongoose.isValidObjectId(id)) return false;
    return Boolean(await models[collection].findByIdAndDelete(id));
  }
}

export async function createStore({ mongoUri, useMemoryDb }) {
  if (useMemoryDb) return new MemoryStore();
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
  return new MongoStore();
}
