const { MongoClient, ServerApiVersion } = require("mongodb");

const client = new MongoClient(process.env.MONGODB_URI, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

let cachedDb = null;

function getDb() {
  if (!cachedDb) {
    cachedDb = client.db("sportshub");
  }
  return cachedDb;
}

function getCollections() {
  const db = getDb();
  return {
    users: db.collection("users"),
    courts: db.collection("courts"),
    bookings: db.collection("bookings"),
    announcements: db.collection("announcements"),
    coupons: db.collection("coupons"),
    payments: db.collection("payments"),
  };
}

module.exports = { client, getDb, getCollections };
