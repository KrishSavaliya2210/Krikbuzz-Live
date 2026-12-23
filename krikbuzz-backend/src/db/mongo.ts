import { MongoClient, type Db } from "mongodb";
import { config } from "../config.js";

let db: Db | undefined;

// Connect to MongoDB once, when the server starts.
export async function connectToMongo(dbName = config.dbName) {
  if (!config.mongoUri) {
    throw new Error("MONGODB_URI is empty. Add your MongoDB connection string to the .env file.");
  }
  const client = new MongoClient(config.mongoUri);
  await client.connect();
  db = client.db(dbName);
  console.log(`Connected to MongoDB (database: ${dbName})`);
  return db;
}

// Every dao file uses this to get the database.
export function getDb() {
  if (!db) throw new Error("MongoDB is not connected yet");
  return db;
}
