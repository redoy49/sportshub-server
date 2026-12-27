require("dotenv").config();
const { MongoClient, ServerApiVersion } = require("mongodb");

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("Missing MONGODB_URI in .env");
  process.exit(1);
}

const resetBookings = process.argv.includes("--reset-bookings");
const resetUsers = process.argv.includes("--reset-users");

const nowIso = (daysAgo = 0) =>
  new Date(Date.now() - daysAgo * 86400000).toISOString();

const SEED_USERS = [
  {
    name: "Club Admin",
    email: "sportshub@gmail.com",
    role: "admin",
    createdAt: nowIso(120),
    lastLogin: nowIso(0),
  },
  {
    name: "Rahim Uddin",
    email: "rahim.narsingdi@example.com",
    role: "member",
    image:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80",
    createdAt: nowIso(95),
    lastLogin: nowIso(1),
  },
  {
    name: "Farhana Akter",
    email: "farhana.tennis@example.com",
    role: "member",
    image:
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80",
    createdAt: nowIso(80),
    lastLogin: nowIso(2),
  },
  {
    name: "Tanvir Ahmed",
    email: "tanvir.hoops@example.com",
    role: "member",
    image:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80",
    createdAt: nowIso(62),
    lastLogin: nowIso(1),
  },
  {
    name: "Nusrat Jahan",
    email: "nusrat.club@example.com",
    role: "member",
    image:
      "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=200&q=80",
    createdAt: nowIso(45),
    lastLogin: nowIso(0),
  },
  {
    name: "Sajib Hossain",
    email: "sajib.squash@example.com",
    role: "user",
    image:
      "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80",
    createdAt: nowIso(12),
    lastLogin: nowIso(0),
  },
];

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
    name: "Arena Court B (Doubles)",
    type: "Badminton",
    price: 900,
    image:
      "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1000&q=80",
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
    name: "Practice Hard Court 2",
    type: "Tennis",
    price: 1000,
    image:
      "https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=1000&q=80",
    availableSlots: [
      "07:00 AM",
      "08:00 AM",
      "04:00 PM",
      "05:00 PM",
      "06:00 PM",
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
    name: "Half-Court Training Bay",
    type: "Basketball",
    price: 950,
    image:
      "https://images.unsplash.com/photo-1519861531473-9200262188bf?auto=format&fit=crop&w=1000&q=80",
    availableSlots: [
      "07:00 AM",
      "08:00 AM",
      "05:00 PM",
      "06:00 PM",
      "07:00 PM",
    ],
  },
  {
    name: "Glass Court A",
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
  {
    name: "Glass Court B (Pro)",
    type: "Squash",
    price: 1100,
    image:
      "https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=1000&q=80",
    availableSlots: [
      "08:00 AM",
      "09:00 AM",
      "06:00 PM",
      "07:00 PM",
      "08:00 PM",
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
    description: "10% off off-peak morning sessions (6 AM - 10 AM).",
    createdAt: new Date(),
  },
  {
    code: "NEWPLAYER25",
    discount: 25,
    description: "Welcome offer: 25% off your first court reservation.",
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
  {
    text: "Bring your office or university squad: book 2+ consecutive slots and apply SQUAD15.",
    createdAt: new Date(Date.now() - 86400000 * 6),
  },
];

function buildSampleBookings(insertedCourts) {
  const courtByName = (name) => insertedCourts.find((c) => c.name === name);
  const now = new Date();
  const makeDate = (monthsAgo, day) =>
    new Date(now.getFullYear(), now.getMonth() - monthsAgo, day)
      .toISOString()
      .split("T")[0];

  const rows = [
    { court: "Arena Court A (Indoor)", email: "rahim.narsingdi@example.com", slots: ["07:00 PM", "08:00 PM"], date: makeDate(4, 12), status: "confirmed" },
    { court: "Floodlit Hard Court 1", email: "farhana.tennis@example.com", slots: ["06:00 PM"], date: makeDate(3, 8), status: "confirmed" },
    { court: "Main Hoop Arena", email: "tanvir.hoops@example.com", slots: ["06:00 PM", "07:00 PM"], date: makeDate(2, 18), status: "confirmed" },
    { court: "Arena Court B (Doubles)", email: "nusrat.club@example.com", slots: ["08:00 PM"], date: makeDate(2, 24), status: "confirmed" },
    { court: "Glass Court B (Pro)", email: "sajib.squash@example.com", slots: ["07:00 PM"], date: makeDate(1, 5), status: "confirmed" },
    { court: "Arena Court A (Indoor)", email: "rahim.narsingdi@example.com", slots: ["07:00 PM"], date: makeDate(1, 19), status: "confirmed" },
    { court: "Floodlit Hard Court 1", email: "farhana.tennis@example.com", slots: ["05:00 PM", "06:00 PM"], date: makeDate(0, 6), status: "confirmed" },
    { court: "Main Hoop Arena", email: "tanvir.hoops@example.com", slots: ["07:00 PM"], date: makeDate(0, 14), status: "approved" },
    { court: "Arena Court A (Indoor)", email: "nusrat.club@example.com", slots: ["08:00 PM"], date: makeDate(0, 22), status: "pending" },
    { court: "Practice Hard Court 2", email: "sajib.squash@example.com", slots: ["05:00 PM"], date: makeDate(0, 25), status: "pending" },
  ];

  return rows
    .map((r) => {
      const c = courtByName(r.court);
      if (!c) return null;
      const paidDate = new Date(`${r.date}T12:00:00Z`);
      return {
        userEmail: r.email,
        courtId: String(c._id),
        courtName: c.type,
        price: Number(c.price) * r.slots.length,
        slots: r.slots,
        date: r.date,
        status: r.status,
        ...(r.status === "confirmed" ? { paidAt: paidDate } : {}),
        createdAt: new Date(),
      };
    })
    .filter(Boolean);
}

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

    if (resetUsers) {
      const delUsers = await db.collection("users").deleteMany({});
      const insUsers = await db.collection("users").insertMany(SEED_USERS);
      console.log(
        `Users:   cleared ${delUsers.deletedCount} -> seeded ${insUsers.insertedCount} (kept admin sportshub@gmail.com)`
      );
    }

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
      const insertedCourts = SEED_COURTS.map((court, i) => ({
        ...court,
        _id: insCourts.insertedIds[i],
      }));
      const sampleBookings = buildSampleBookings(insertedCourts);
      const insBookings = await db
        .collection("bookings")
        .insertMany(sampleBookings);

      // Seed matching payment receipts for every confirmed booking
      const payments = sampleBookings
        .map((b, i) => ({ ...b, _id: insBookings.insertedIds[i] }))
        .filter((b) => b.status === "confirmed")
        .map((b, idx) => ({
          amount: b.price,
          bookingId: String(b._id),
          userEmail: b.userEmail,
          paymentIntentId: `pi_demo_narsingdi_${idx + 1001}`,
          status: "succeeded",
          paidAt: b.paidAt || new Date(),
          createdAt: new Date(),
        }));

      const insPayments = await db.collection("payments").insertMany(payments);
      console.log(
        `Reset:   ${delBookings.deletedCount} bookings, ${delPayments.deletedCount} payments -> seeded ${insBookings.insertedCount} bookings & ${insPayments.insertedCount} payments`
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
