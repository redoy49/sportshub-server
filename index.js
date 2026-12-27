require("dotenv").config(); // Load environment variables from .env file

const express = require("express"); // Express framework for building API
const cors = require("cors"); // Enable Cross-Origin Resource Sharing
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb"); // MongoDB client
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY); // Stripe payment setup
const admin = require("firebase-admin"); // Firebase admin SDK for auth
const serviceAccount = require("./athletohub-firebase-adminsdk.json"); // Firebase service account key

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors()); // Allow cross-origin requests
app.use(express.json()); // Parse JSON request body

// Initialize Firebase admin
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

// MongoDB client config
const client = new MongoClient(process.env.MONGODB_URI, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    // await client.connect();
    console.log("Connected to MongoDB");

    // Database & collections
    const db = client.db("sportshub");
    const usersCollection = db.collection("users");
    const courtsCollection = db.collection("courts");
    const bookingsCollection = db.collection("bookings");
    const announcementsCollection = db.collection("announcements");
    const couponsCollection = db.collection("coupons");
    const paymentsCollection = db.collection("payments");

    // Middleware: Verify Firebase JWT token
    const verifyToken = async (req, res, next) => {
      const token = req.headers.authorization?.split(" ")[1]; // Extract token from header

      if (!token) return res.status(401).send("Unauthorized");

      try {
        const decoded = await admin.auth().verifyIdToken(token); // Verify token
        req.decoded = decoded; // Attach decoded user info to request
        next();
      } catch {
        return res.status(403).send("Forbidden");
      }
    };

    // Middleware: Verify user role (admin / member / user)
    const verifyRole = (allowedRoles) => async (req, res, next) => {
      const email = req.decoded?.email;
      const user = await usersCollection.findOne({ email });

      if (!user) return res.status(404).send("User not found");
      if (!allowedRoles.includes(user.role))
        return res.status(403).send("Forbidden");

      req.user = { email: user.email, role: user.role }; // Attach role info
      next();
    };

    // Root route (health check)
    app.get("/", (req, res) => {
      res.send("AthletoHub Server is running");
    });

    // Get all users (should be admin ideally)
    app.get("/users", async (req, res) => {
      try {
        const users = await usersCollection.find().toArray();
        res.send(users);
      } catch (error) {
        res.status(500).send({ message: "Failed to get users" });
      }
    });

    // Get user by email (used for profile)
    app.get("/users/email/:email", async (req, res) => {
      try {
        const email = req.params.email;

        if (!email) {
          return res.status(400).send({ message: "Email is required." });
        }

        const user = await usersCollection.findOne({ email });

        // Return default if user not found
        if (!user) {
          return res.send({
            email,
            name: "Unknown",
            role: "user",
          });
        }

        res.send(user);
      } catch (error) {
        res.status(500).send({ message: "Internal server error." });
      }
    });

    // Get user by MongoDB ID (protected route)
    app.get("/users/:id", verifyToken, async (req, res) => {
      try {
        const id = req.params.id;
        const user = await usersCollection.findOne({ _id: new ObjectId(id) });

        if (!user) return res.status(404).send({ message: "User not found" });

        res.send(user);
      } catch (error) {
        res.status(500).send({ message: "Failed to get user" });
      }
    });

    // Create user OR update last login if already exists
    app.post("/users", async (req, res) => {
      const { email, name } = req.body;
      const now = new Date().toISOString();

      if (!email) return res.status(400).send({ message: "Email is required" });

      const query = { email };
      const existingUser = await usersCollection.findOne(query);

      // If user exists → update last login
      if (existingUser) {
        const updateResult = await usersCollection.updateOne(query, {
          $set: { lastLogin: now },
        });

        return res.send({
          message: "User already exists. Last login updated.",
          updated: true,
          result: updateResult,
        });
      }

      // Create new user
      const newUser = {
        name: name || "Unknown",
        email,
        role: "user",
        createdAt: now,
        lastLogin: now,
      };

      const insertResult = await usersCollection.insertOne(newUser);

      res.send({
        message: "New user created",
        inserted: true,
        result: insertResult,
      });
    });

    // Get user role by email (used for role-based UI)
    app.get("/users/:email/role", async (req, res) => {
      try {
        const email = req.params.email;

        if (!email) {
          return res.status(400).send({ message: "Email is required." });
        }

        const user = await usersCollection.findOne({ email });

        // Default role = user
        if (!user) {
          return res.send({ role: "user" });
        }

        res.send({ role: user.role || "user" });
      } catch (error) {
        res.status(500).send({ message: "Internal server error." });
      }
    });

    // Get all courts (public)
    app.get("/courts", async (req, res) => {
      try {
        const courts = await courtsCollection.find().toArray();
        res.send(courts);
      } catch (error) {
        res.status(500).send("Failed to fetch courts");
      }
    });

    // Add new court (admin only)
    app.post(
      "/courts",
      verifyToken,
      verifyRole(["admin"]),
      async (req, res) => {
        const newCourt = req.body;

        // Validate required fields
        if (
          !newCourt.name ||
          !newCourt.type ||
          !newCourt.price ||
          !newCourt.image
        ) {
          return res
            .status(400)
            .send({ message: "Missing required court fields." });
        }

        // Default slots if not provided
        if (!newCourt.availableSlots) {
          newCourt.availableSlots = [
            "8:00 AM",
            "10:00 AM",
            "12:00 PM",
            "2:00 PM",
            "4:00 PM",
          ];
        }

        try {
          const result = await courtsCollection.insertOne(newCourt);

          res.send({
            message: "Court added successfully",
            insertedId: result.insertedId,
            newCourt: { ...newCourt, _id: result.insertedId },
          });
        } catch (error) {
          res.status(500).send("Failed to add new court");
        }
      },
    );

    // Update court (admin only)
    app.patch(
      "/courts/:id",
      verifyToken,
      verifyRole(["admin"]),
      async (req, res) => {
        const { id } = req.params;
        const updateData = req.body;

        try {
          const result = await courtsCollection.updateOne(
            { _id: new ObjectId(id) },
            { $set: updateData },
          );

          res.send(result);
        } catch (error) {
          res.status(500).send("Failed to update court");
        }
      },
    );

    // Delete court (admin only)
    app.delete(
      "/courts/:id",
      verifyToken,
      verifyRole(["admin"]),
      async (req, res) => {
        const { id } = req.params;

        try {
          const result = await courtsCollection.deleteOne({
            _id: new ObjectId(id),
          });

          res.send(result);
        } catch (error) {
          res.status(500).send("Failed to delete court");
        }
      },
    );

    // Create announcement (admin)
    app.post(
      "/announcements",
      verifyToken,
      verifyRole(["admin"]),
      async (req, res) => {
        const announcement = req.body;

        try {
          const result = await announcementsCollection.insertOne({
            ...announcement,
            createdAt: new Date(), // track creation time
          });

          res.send({ insertedId: result.insertedId });
        } catch (error) {
          res.status(500).send({ message: "Failed to add announcement" });
        }
      },
    );

    // Get all announcements (protected)
    app.get("/announcements", verifyToken, async (req, res) => {
      try {
        const announcements = await announcementsCollection
          .find()
          .sort({ createdAt: -1 }) // latest first
          .toArray();

        res.send(announcements);
      } catch (error) {
        res.status(500).send({ message: "Failed to fetch announcements" });
      }
    });

    // Update announcement (admin)
    app.patch(
      "/announcements/:id",
      verifyToken,
      verifyRole(["admin"]),
      async (req, res) => {
        const { id } = req.params;
        const updateData = req.body;

        try {
          const result = await announcementsCollection.updateOne(
            { _id: new ObjectId(id) },
            { $set: updateData },
          );

          res.send(result);
        } catch (error) {
          res.status(500).send({ message: "Failed to update announcement" });
        }
      },
    );

    // Delete announcement (admin)
    app.delete(
      "/announcements/:id",
      verifyToken,
      verifyRole(["admin"]),
      async (req, res) => {
        const { id } = req.params;

        try {
          const result = await announcementsCollection.deleteOne({
            _id: new ObjectId(id),
          });

          res.send(result);
        } catch (error) {
          res.status(500).send({ message: "Failed to delete announcement" });
        }
      },
    );

    // Get all coupons (public)
    app.get("/coupons", async (req, res) => {
      try {
        const coupons = await couponsCollection.find().toArray();
        res.send(coupons);
      } catch (error) {
        res.status(500).send({ message: "Failed to get coupons" });
      }
    });

    // Add coupon (admin)
    app.post(
      "/coupons",
      verifyToken,
      verifyRole(["admin"]),
      async (req, res) => {
        try {
          const { code, discount, description } = req.body;

          if (!code || !discount)
            return res
              .status(400)
              .send({ message: "Coupon code and discount required" });

          const newCoupon = {
            code: String(code).trim().toUpperCase(),
            discount: Number(discount),
            ...(description?.trim()
              ? { description: description.trim() }
              : {}),
            createdAt: new Date(),
          };

          const result = await couponsCollection.insertOne(newCoupon);

          res.send({ message: "Coupon added", insertedId: result.insertedId });
        } catch (error) {
          res.status(500).send({ message: "Failed to add coupon" });
        }
      },
    );

    // Update coupon (admin)
    app.patch(
      "/coupons/:id",
      verifyToken,
      verifyRole(["admin"]),
      async (req, res) => {
        try {
          const id = req.params.id;
          const updateData = req.body;

          const result = await couponsCollection.updateOne(
            { _id: new ObjectId(id) },
            { $set: updateData },
          );

          res.send({ message: "Coupon updated", result });
        } catch (error) {
          res.status(500).send({ message: "Failed to update coupon" });
        }
      },
    );

    // Delete coupon (admin)
    app.delete(
      "/coupons/:id",
      verifyToken,
      verifyRole(["admin"]),
      async (req, res) => {
        try {
          const id = req.params.id;

          const result = await couponsCollection.deleteOne({
            _id: new ObjectId(id),
          });

          res.send({ message: "Coupon deleted", result });
        } catch (error) {
          res.status(500).send({ message: "Failed to delete coupon" });
        }
      },
    );

    // Create booking (default status: pending)
    app.post("/bookings", async (req, res) => {
      try {
        const booking = req.body;

        booking.status = "pending"; // always start with pending
        booking.createdAt = new Date();

        const result = await bookingsCollection.insertOne(booking);

        res.send(result);
      } catch (err) {
        res.status(500).send({ message: "Booking failed" });
      }
    });

    // Get bookings with optional filters (email, status)
    app.get("/bookings", async (req, res) => {
      try {
        const { email, status } = req.query;
        const query = {};

        if (email) query.userEmail = email;
        if (status) query.status = status;

        const bookings = await bookingsCollection.find(query).toArray();

        res.send(bookings);
      } catch (err) {
        res.status(500).send({ message: "Failed to get bookings" });
      }
    });

    // Get pending bookings (admin gets all, user gets own)
    app.get("/bookings/pending", verifyToken, async (req, res) => {
      const { email } = req.query;

      if (email) {
        // User-specific pending bookings
        const userPendingBookings = await bookingsCollection
          .find({ status: "pending", userEmail: email })
          .toArray();

        return res.send(userPendingBookings);
      }

      // Admin: all pending bookings
      const allPendingBookings = await bookingsCollection
        .find({ status: "pending" })
        .toArray();

      return res.send(allPendingBookings);
    });

    // Approve booking (admin)
    app.patch(
      "/bookings/approve/:id",
      verifyToken,
      verifyRole(["admin"]),
      async (req, res) => {
        try {
          const id = req.params.id;

          const booking = await bookingsCollection.findOne({
            _id: new ObjectId(id),
          });

          if (!booking) {
            return res.status(404).send({ message: "Booking not found" });
          }

          const userEmail = booking.userEmail;

          // Update booking status
          const updateBookingResult = await bookingsCollection.updateOne(
            { _id: new ObjectId(id) },
            {
              $set: {
                status: "approved",
                approvedAt: new Date(),
              },
            },
          );

          // Upgrade user role to member if not already admin/member
          const updateUserResult = await usersCollection.updateOne(
            {
              email: userEmail,
              role: { $nin: ["admin", "member"] },
            },
            {
              $set: { role: "member" },
            },
          );

          res.send({
            message: "Booking approved & role handled",
            updateBookingResult,
            updateUserResult,
          });
        } catch (error) {
          res.status(500).send({ message: "Server error" });
        }
      },
    );

    // Reject booking (admin)
    app.patch(
      "/bookings/reject/:id",
      verifyToken,
      verifyRole(["admin"]),
      async (req, res) => {
        const id = req.params.id;

        const result = await bookingsCollection.updateOne(
          { _id: new ObjectId(id) },
          { $set: { status: "rejected", rejectedAt: new Date() } },
        );

        res.send(result);
      },
    );

    // Get approved bookings for a user
    app.get("/bookings/approved", verifyToken, async (req, res) => {
      const email = req.query.email;

      const approved = await bookingsCollection
        .find({ status: "approved", userEmail: email })
        .toArray();

      res.send(approved);
    });

    // Get single approved booking by ID
    app.get("/bookings/approved/:id", verifyToken, async (req, res) => {
      const id = req.params.id;

      try {
        const booking = await bookingsCollection.findOne({
          _id: new ObjectId(id),
          status: "approved",
        });

        if (!booking) {
          return res
            .status(404)
            .send({ message: "Approved booking not found" });
        }

        res.send(booking);
      } catch (error) {
        res.status(500).send({ message: "Error fetching approved booking" });
      }
    });

    // Confirm booking after payment
    app.patch("/bookings/confirm/:id", verifyToken, async (req, res) => {
      const id = req.params.id;
      const { transactionId } = req.body;

      const result = await bookingsCollection.updateOne(
        { _id: new ObjectId(id) },
        {
          $set: {
            status: "confirmed",
            transactionId,
            confirmedAt: new Date(),
          },
        },
      );

      res.send(result);
    });

    // Get confirmed bookings (filter by email or court name)
    app.get("/bookings/confirmed", verifyToken, async (req, res) => {
      const { email, title } = req.query;

      const filter = { status: "confirmed" };

      if (email) filter.userEmail = email;
      if (title) filter.courtName = { $regex: title, $options: "i" };

      try {
        const confirmed = await bookingsCollection.find(filter).toArray();
        res.send(confirmed);
      } catch (err) {
        res.status(500).json({ error: "Internal server error" });
      }
    });

    // Delete booking (cancel)
    app.delete("/bookings/:id", verifyToken, async (req, res) => {
      const id = req.params.id;

      try {
        const result = await bookingsCollection.deleteOne({
          _id: new ObjectId(id),
        });

        res.send(result);
      } catch (err) {
        res.status(500).json({ error: "Failed to delete booking" });
      }
    });

    // Create Stripe payment intent
    app.post("/create-payment-intent", async (req, res) => {
      const { amountInCents, bookingId, userEmail } = req.body;

      // Validate inputs
      if (!amountInCents || isNaN(amountInCents)) {
        return res.status(400).json({ error: "Invalid amount" });
      }

      if (!bookingId || !userEmail) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      try {
        const paymentIntent = await stripe.paymentIntents.create({
          amount: amountInCents,
          currency: "usd",
          payment_method_types: ["card"],
          metadata: { bookingId, userEmail },
        });

        res.send({
          clientSecret: paymentIntent.client_secret,
        });
      } catch (error) {
        res.status(500).json({
          error: error.message,
        });
      }
    });

    // Save payment and update booking
    app.post("/save-payment", async (req, res) => {
      const {
        amount,
        bookingId,
        userEmail,
        paymentIntentId,
        status,
        paidAt = new Date(),
      } = req.body;

      // Validate fields
      if (!amount || !bookingId || !userEmail || !paymentIntentId || !status) {
        return res.status(400).json({
          error: "Missing required payment fields",
        });
      }

      if (!ObjectId.isValid(bookingId)) {
        return res.status(400).json({
          error: "Invalid bookingId",
        });
      }

      const paymentDoc = {
        amount: Number(amount),
        bookingId,
        userEmail,
        paymentIntentId,
        status,
        paidAt: new Date(paidAt),
        createdAt: new Date(),
      };

      try {
        // Save payment record
        const result = await paymentsCollection.insertOne(paymentDoc);

        // Update booking to confirmed
        const bookingUpdate = await bookingsCollection.updateOne(
          { _id: new ObjectId(bookingId) },
          {
            $set: {
              status: "confirmed",
              paidAt: new Date(paidAt),
            },
          },
        );

        res.send({
          message: "Payment successful and booking confirmed",
          paymentResult: result,
          bookingUpdate,
        });
      } catch (err) {
        res.status(500).json({
          error: err.message,
        });
      }
    });

    // Get payment history (member only)
    app.get(
      "/payments",
      verifyToken,
      verifyRole(["member"]),
      async (req, res) => {
        const { email } = req.query;
        const filter = {};

        if (email) filter.userEmail = email;

        try {
          const payments = await paymentsCollection
            .find(filter)
            .sort({ paidAt: -1 })
            .toArray();

          res.send(payments);
        } catch (error) {
          res.status(500).json({ error: "Failed to fetch payment history" });
        }
      },
    );

    // Get all members (admin)
    app.get(
      "/members",
      verifyToken,
      verifyRole(["admin"]),
      async (req, res) => {
        const { name } = req.query;

        const filter = { role: "member" };

        // Optional search by name
        if (name) {
          filter.name = { $regex: name, $options: "i" };
        }

        const members = await usersCollection.find(filter).toArray();
        res.send(members);
      },
    );

    // Delete member (admin)
    app.delete(
      "/members/:id",
      verifyToken,
      verifyRole(["admin"]),
      async (req, res) => {
        const id = req.params.id;

        const result = await usersCollection.deleteOne({
          _id: new ObjectId(id),
        });

        res.send(result);
      },
    );

    // Start server locally conditionally
    if (process.env.NODE_ENV !== "production") {
      app.listen(port, () => {
        console.log(`Server running on port ${port}`);
      });
    }
  } catch (error) {
    console.error("MongoDB connection error:", error);
  }
}

// Run DB connection
run().catch(console.dir);

// Export for Vercel
module.exports = app;
