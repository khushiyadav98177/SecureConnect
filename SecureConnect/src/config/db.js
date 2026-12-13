const { MongoClient } = require("mongodb");

let client;
let database;

async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is missing. Add it to your .env file.");

  client = new MongoClient(uri);
  await client.connect();
  database = client.db(process.env.DB_NAME || "secureconnect");

  await Promise.all([
    database.collection("users").createIndex({ email: 1 }, { unique: true }),
    database.collection("notes").createIndex({ ownerId: 1, updatedAt: -1 }),
    database.collection("chatMessages").createIndex({ createdAt: -1 })
  ]);

  console.log("MongoDB connected");
  return database;
}

function getDB() {
  if (!database) throw new Error("Database is not connected.");
  return database;
}

async function closeDB() {
  if (client) await client.close();
}

module.exports = { connectDB, getDB, closeDB };
