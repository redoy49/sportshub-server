require("dotenv").config();
const { MongoClient, ServerApiVersion } = require("mongodb");

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("Missing MONGODB_URI in .env");
  process.exit(1);
}

const resetBookings = process.argv.includes("--reset-bookings");
const resetUsers = process.argv.includes("--reset-users");

const BASE_IMG_URL = "https://athletohub.web.app/courts";

const nowIso = (daysAgo = 0) =>
  new Date(Date.now() - daysAgo * 86400000).toISOString();

const futureDate = (daysAhead) =>
  new Date(Date.now() + daysAhead * 86400000);

const SEED_USERS = [
  {
    name: "Super Admin",
    email: "superadmin@gmail.com",
    role: "admin",
    membershipTier: "admin",
    phone: "+880 1700-000100",
    createdAt: nowIso(120),
    lastLogin: nowIso(0),
  },
  {
    name: "Rahim Uddin",
    email: "rahim.narsingdi@example.com",
    role: "member",
    membershipTier: "club_member",
    phone: "+880 1711-234501",
    image:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80",
    createdAt: nowIso(95),
    lastLogin: nowIso(1),
  },
  {
    name: "Farhana Akter",
    email: "farhana.tennis@example.com",
    role: "member",
    membershipTier: "club_member",
    phone: "+880 1711-234502",
    image:
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80",
    createdAt: nowIso(80),
    lastLogin: nowIso(2),
  },
  {
    name: "Tanvir Ahmed",
    email: "tanvir.hoops@example.com",
    role: "member",
    membershipTier: "club_member",
    phone: "+880 1711-234503",
    image:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80",
    createdAt: nowIso(62),
    lastLogin: nowIso(1),
  },
  {
    name: "Nusrat Jahan",
    email: "nusrat.club@example.com",
    role: "member",
    membershipTier: "club_member",
    phone: "+880 1711-234504",
    image:
      "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=200&q=80",
    createdAt: nowIso(45),
    lastLogin: nowIso(0),
  },
  {
    name: "Sajib Hossain",
    email: "sajib.squash@example.com",
    role: "user",
    membershipTier: "standard",
    phone: "+880 1711-234505",
    image:
      "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80",
    createdAt: nowIso(12),
    lastLogin: nowIso(0),
  },
];

// 12 completely unique courts with 12 unique CDN-hosted .webp photos
const SEED_COURTS = [
  {
    name: "Arena Court A (Green Mat)",
    type: "Badminton",
    price: 800,
    surface: "Green synthetic mat",
    indoor: true,
    location: "Indoor Hall · Ground Floor",
    capacity: 4,
    rating: 4.9,
    amenities: ["LED lighting", "Air ventilation", "Locker access", "Parking"],
    image: `${BASE_IMG_URL}/badminton-1.webp`,
    availableSlots: ["07:00 AM", "08:00 AM", "06:00 PM", "07:00 PM", "08:00 PM", "09:00 PM"],
    createdAt: new Date(),
  },
  {
    name: "Arena Court B (Teal Doubles)",
    type: "Badminton",
    price: 900,
    surface: "Teal BWF-grade mat",
    indoor: true,
    location: "Indoor Hall · Ground Floor",
    capacity: 4,
    rating: 4.8,
    amenities: ["Glare-free LED", "Courtside seating", "Drinking water"],
    image: `${BASE_IMG_URL}/badminton-2.webp`,
    availableSlots: ["06:00 AM", "07:00 AM", "05:00 PM", "06:00 PM", "07:00 PM", "08:00 PM"],
    createdAt: new Date(),
  },
  {
    name: "Practice Bay C",
    type: "Badminton",
    price: 700,
    surface: "Cushioned PVC mat",
    indoor: true,
    location: "Annex Wing · Bay 1",
    capacity: 4,
    rating: 4.6,
    amenities: ["LED lighting", "Warm-up zone", "Parking"],
    image: `${BASE_IMG_URL}/badminton-3.webp`,
    availableSlots: ["08:00 AM", "09:00 AM", "04:00 PM", "05:00 PM", "06:00 PM"],
    createdAt: new Date(),
  },
  {
    name: "Club League Court D",
    type: "Badminton",
    price: 850,
    surface: "Hardwood & mat",
    indoor: true,
    location: "Annex Wing · Bay 2",
    capacity: 4,
    rating: 4.7,
    amenities: ["Scoreboard stand", "Air ventilation", "Locker access"],
    image: `${BASE_IMG_URL}/badminton-4.webp`,
    availableSlots: ["07:00 AM", "06:00 PM", "07:00 PM", "08:00 PM", "09:00 PM"],
    createdAt: new Date(),
  },
  {
    name: "Floodlit Hard Court 1",
    type: "Tennis",
    price: 1200,
    surface: "Pine-green acrylic hard",
    indoor: false,
    location: "East Lawn · Outdoor",
    capacity: 4,
    rating: 4.9,
    amenities: ["Tower floodlights", "Shaded bench", "Parking"],
    image: `${BASE_IMG_URL}/tennis-1.webp`,
    availableSlots: ["06:00 AM", "07:00 AM", "05:00 PM", "06:00 PM", "07:00 PM", "08:00 PM"],
    createdAt: new Date(),
  },
  {
    name: "Center Red-Clay Court 2",
    type: "Tennis",
    price: 1350,
    surface: "Red clay",
    indoor: false,
    location: "West Garden · Outdoor",
    capacity: 4,
    rating: 4.8,
    amenities: ["Morning sun orientation", "Line brush", "Spectator bench"],
    image: `${BASE_IMG_URL}/tennis-2.webp`,
    availableSlots: ["06:00 AM", "07:00 AM", "08:00 AM", "04:00 PM", "05:00 PM"],
    createdAt: new Date(),
  },
  {
    name: "Covered Blue Acrylic Court 3",
    type: "Tennis",
    price: 1400,
    surface: "Blue acrylic hard",
    indoor: true,
    location: "Indoor Dome · Court 3",
    capacity: 4,
    rating: 4.9,
    amenities: ["All-weather roof", "Linear LED", "Glass side walls"],
    image: `${BASE_IMG_URL}/tennis-3.webp`,
    availableSlots: ["07:00 AM", "08:00 AM", "05:00 PM", "06:00 PM", "07:00 PM", "08:00 PM"],
    createdAt: new Date(),
  },
  {
    name: "Main Hoop Arena",
    type: "Basketball",
    price: 1500,
    surface: "Polished maple hardwood",
    indoor: true,
    location: "Main Arena · Hall 1",
    capacity: 10,
    rating: 4.9,
    amenities: ["Glass backboard", "Seating gallery", "Locker access"],
    image: `${BASE_IMG_URL}/basketball-1.webp`,
    availableSlots: ["04:00 PM", "05:00 PM", "06:00 PM", "07:00 PM", "08:00 PM"],
    createdAt: new Date(),
  },
  {
    name: "Rooftop Half-Court",
    type: "Basketball",
    price: 950,
    surface: "Slate & pine acrylic",
    indoor: false,
    location: "Roof Deck · Level 4",
    capacity: 6,
    rating: 4.8,
    amenities: ["Sunset view", "LED pole lights", "Drinking water"],
    image: `${BASE_IMG_URL}/basketball-2.webp`,
    availableSlots: ["05:00 PM", "06:00 PM", "07:00 PM", "08:00 PM", "09:00 PM"],
    createdAt: new Date(),
  },
  {
    name: "Training Hoop Bay",
    type: "Basketball",
    price: 1100,
    surface: "Synthetic sports floor",
    indoor: true,
    location: "Annex Wing · Hall 2",
    capacity: 8,
    rating: 4.6,
    amenities: ["Shot-clock wall", "Air ventilation", "Parking"],
    image: `${BASE_IMG_URL}/basketball-3.webp`,
    availableSlots: ["07:00 AM", "08:00 AM", "04:00 PM", "05:00 PM", "06:00 PM"],
    createdAt: new Date(),
  },
  {
    name: "Glass Court A (Concrete)",
    type: "Squash",
    price: 900,
    surface: "Light oak hardwood",
    indoor: true,
    location: "Squash Wing · Suite 1",
    capacity: 2,
    rating: 4.8,
    amenities: ["Glass back wall", "Recessed LED", "AC"],
    image: `${BASE_IMG_URL}/squash-1.webp`,
    availableSlots: ["07:00 AM", "08:00 AM", "05:00 PM", "06:00 PM", "07:00 PM"],
    createdAt: new Date(),
  },
  {
    name: "Pro Squash Court B",
    type: "Squash",
    price: 1100,
    surface: "Sprung maple floor",
    indoor: true,
    location: "Squash Wing · Suite 2",
    capacity: 2,
    rating: 4.9,
    amenities: ["Show-court lighting", "Viewing gallery", "Locker access"],
    image: `${BASE_IMG_URL}/squash-2.webp`,
    availableSlots: ["08:00 AM", "09:00 AM", "06:00 PM", "07:00 PM", "08:00 PM"],
    createdAt: new Date(),
  },
];

const SEED_COUPONS = [
  {
    code: "WINTER20",
    discount: 20,
    description: "20% off all evening indoor slots this winter.",
    minSpend: 800,
    usageLimit: 100,
    isActive: true,
    expiresAt: futureDate(60),
    createdAt: new Date(),
  },
  {
    code: "SQUAD15",
    discount: 15,
    description: "Save 15% when booking multi-slot doubles sessions.",
    minSpend: 1500,
    usageLimit: 150,
    isActive: true,
    expiresAt: futureDate(90),
    createdAt: new Date(),
  },
  {
    code: "MORNING10",
    discount: 10,
    description: "10% off off-peak morning sessions (6 AM - 10 AM).",
    minSpend: 700,
    usageLimit: 200,
    isActive: true,
    expiresAt: futureDate(120),
    createdAt: new Date(),
  },
  {
    code: "NEWPLAYER25",
    discount: 25,
    description: "Welcome offer: 25% off your first court reservation.",
    minSpend: 800,
    usageLimit: 50,
    isActive: true,
    expiresAt: futureDate(45),
    createdAt: new Date(),
  },
];

const SEED_ANNOUNCEMENTS = [
  {
    text: "Winter Club Cup 2026 registration is now open. Reserve practice slots early!",
    category: "Event",
    isPinned: true,
    createdAt: new Date(),
  },
  {
    text: "All 12 courts now feature updated surface specs and glare-free LED lighting.",
    category: "Facility",
    isPinned: false,
    createdAt: new Date(Date.now() - 86400000),
  },
  {
    text: "Use code WINTER20 at checkout for 20% off evening indoor court bookings.",
    category: "Offer",
    isPinned: false,
    createdAt: new Date(Date.now() - 86400000 * 3),
  },
  {
    text: "Daily hours remain 6:00 AM to 11:00 PM with free on-site parking and locker access.",
    category: "Notice",
    isPinned: false,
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
    { court: "Arena Court A (Green Mat)", email: "rahim.narsingdi@example.com", slots: ["07:00 PM", "08:00 PM"], date: makeDate(4, 12), status: "confirmed", notes: "Weekly doubles match" },
    { court: "Floodlit Hard Court 1", email: "farhana.tennis@example.com", slots: ["06:00 PM"], date: makeDate(3, 8), status: "confirmed", notes: "Evening rally" },
    { court: "Main Hoop Arena", email: "tanvir.hoops@example.com", slots: ["06:00 PM", "07:00 PM"], date: makeDate(2, 18), status: "confirmed", notes: "Office league practice" },
    { court: "Arena Court B (Teal Doubles)", email: "nusrat.club@example.com", slots: ["08:00 PM"], date: makeDate(2, 24), status: "confirmed", notes: "Mixed doubles" },
    { court: "Pro Squash Court B", email: "sajib.squash@example.com", slots: ["07:00 PM"], date: makeDate(1, 5), status: "confirmed", notes: "Solo drills" },
    { court: "Covered Blue Acrylic Court 3", email: "farhana.tennis@example.com", slots: ["07:00 PM"], date: makeDate(1, 19), status: "confirmed", notes: "Indoor coaching" },
    { court: "Rooftop Half-Court", email: "tanvir.hoops@example.com", slots: ["05:00 PM", "06:00 PM"], date: makeDate(0, 6), status: "confirmed", notes: "3v3 session" },
    { court: "Center Red-Clay Court 2", email: "rahim.narsingdi@example.com", slots: ["07:00 AM"], date: makeDate(0, 14), status: "approved", notes: "Morning match" },
    { court: "Glass Court A (Concrete)", email: "nusrat.club@example.com", slots: ["06:00 PM"], date: makeDate(0, 22), status: "pending", notes: "First squash session" },
    { court: "Club League Court D", email: "sajib.squash@example.com", slots: ["08:00 PM"], date: makeDate(0, 25), status: "pending", notes: "Practice booking" },
  ];

  return rows
    .map((r, idx) => {
      const c = courtByName(r.court);
      if (!c) return null;
      const paidDate = new Date(`${r.date}T12:00:00Z`);
      return {
        bookingCode: `SH-2026-${1001 + idx}`,
        userEmail: r.email,
        courtId: String(c._id),
        courtName: c.type,
        price: Number(c.price) * r.slots.length,
        slots: r.slots,
        date: r.date,
        status: r.status,
        notes: r.notes,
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
        `Users:   cleared ${delUsers.deletedCount} -> seeded ${insUsers.insertedCount} (kept Super Admin superadmin@gmail.com)`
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

      const payments = sampleBookings
        .map((b, i) => ({ ...b, _id: insBookings.insertedIds[i] }))
        .filter((b) => b.status === "confirmed")
        .map((b, idx) => ({
          receiptNo: `RCP-2026-${2001 + idx}`,
          amount: b.price,
          currency: "BDT",
          method: "card",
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
