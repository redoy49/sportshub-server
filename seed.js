require("dotenv").config();
const { MongoClient, ServerApiVersion } = require("mongodb");

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("Missing MONGODB_URI in .env");
  process.exit(1);
}

const resetBookings = process.argv.includes("--reset-bookings");

const SEED_COURTS = [
  {
    name: "Arena Court A (Indoor)",
    type: "Badminton",
    price: 800,
    image:
      "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1000&q=80",
    availableSlots: [
      "07:00 AM",
      "08:00 AM",
      "06:00 PM",
      "07:00 PM",
      "08:00 PM",
      "09:00 PM",
    ],
  },
  {
    name: "Floodlit Hard Court 1",
    type: "Tennis",
    price: 1200,
    image:
      "https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=1000&q=80",
    availableSlots: [
      "06:00 AM",
      "07:00 AM",
      "05:00 PM",
      "06:00 PM",
      "07:00 PM",
      "08:00 PM",
    ],
  },
  {
    name: "Main Hoop Arena",
    type: "Basketball",
    price: 1500,
    image:
      "https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1000&q=80",
    availableSlots: [
      "04:00 PM",
      "05:00 PM",
      "06:00 PM",
      "07:00 PM",
      "08:00 PM",
    ],
  },
  {
    name: "Glass Court B",
    type: "Squash",
    price: 900,
    image:
      "https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=1000&q=80",
    availableSlots: [
      "07:00 AM",
      "08:00 AM",
      "05:00 PM",
      "06:00 PM",
      "07:00 PM",
    ],
  },
];

const SEED_COUPONS = [
  {
    code: "WINTER20",
    discount: 20,
    description: "20% off all evening indoor slots this winter.",
    createdAt: new Date(),
  },
  {
    code: "SQUAD15",
    discount: 15,
    description: "Save 15% when booking multi-slot doubles sessions.",
    createdAt: new Date(),
  },
  {
    code: "MORNING10",
    discount: 10,
    description: "10% off off-peak morning sessions (6 AM – 10 AM).",
    createdAt: new Date(),
  },
];

const SEED_ANNOUNCEMENTS = [
  {
    text: "Winter Club Cup 2026 registration is now open. Reserve practice slots early!",
    createdAt: new Date(),
  },
  {
    text: "Indoor Badminton Court A now features upgraded LED glare-free lighting.",
    createdAt: new Date(Date.now() - 86400000),
  },
  {
    text: "All courts remain open daily from 6:00 AM to 11:00 PM with free parking.",
    createdAt: new Date(Date.now() - 86400000 * 3),
  },
];

async function seed() {
  const client = new MongoClient(uri, {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true,
    },
  });

  try {
    await client.connect();
    const db = client.db("sportshub");

    // Always keep users collection intact so admin/member accounts are safe
    const [delCourts, delCoupons, delAnnouncements] = await Promise.all([
      db.collection("courts").deleteMany({}),
      db.collection("coupons").deleteMany({}),
      db.collection("announcements").deleteMany({}),
    ]);

    const [insCourts, insCoupons, insAnnouncements] = await Promise.all([
      db.collection("courts").insertMany(SEED_COURTS),
      db.collection("coupons").insertMany(SEED_COUPONS),
      db.collection("announcements").insertMany(SEED_ANNOUNCEMENTS),
    ]);

    console.log(
      `Cleared: ${delCourts.deletedCount} courts, ${delCoupons.deletedCount} coupons, ${delAnnouncements.deletedCount} announcements`
    );
    console.log(
      `Seeded:  ${insCourts.insertedCount} courts, ${insCoupons.insertedCount} coupons, ${insAnnouncements.insertedCount} announcements`
    );

    if (resetBookings) {
      const [delBookings, delPayments] = await Promise.all([
        db.collection("bookings").deleteMany({}),
        db.collection("payments").deleteMany({}),
      ]);
      console.log(
        `Reset:   ${delBookings.deletedCount} bookings, ${delPayments.deletedCount} payments`
      );
    }
  } finally {
    await client.close();
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
