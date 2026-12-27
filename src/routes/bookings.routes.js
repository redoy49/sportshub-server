const express = require("express");
const { ObjectId } = require("mongodb");
const { getCollections } = require("../config/db");
const { verifyToken, verifyRole } = require("../middleware/auth");

const router = express.Router();

// Create booking (default status: pending)
router.post("/", verifyToken, async (req, res) => {
  try {
    const { bookings } = getCollections();
    const booking = {
      ...req.body,
      status: "pending",
      createdAt: new Date(),
    };
    const result = await bookings.insertOne(booking);
    res.send(result);
  } catch {
    res.status(500).send({ message: "Booking failed" });
  }
});

// Get bookings with optional filters (admin)
router.get("/", verifyToken, verifyRole(["admin"]), async (req, res) => {
  try {
    const { bookings } = getCollections();
    const { email, status } = req.query;
    const query = {};
    if (email) query.userEmail = email;
    if (status) query.status = status;

    const list = await bookings.find(query).toArray();
    res.send(list);
  } catch {
    res.status(500).send({ message: "Failed to get bookings" });
  }
});

// Get pending bookings
router.get("/pending", verifyToken, async (req, res) => {
  try {
    const { bookings } = getCollections();
    const filter = { status: "pending" };
    if (req.query.email) filter.userEmail = req.query.email;

    const list = await bookings.find(filter).toArray();
    res.send(list);
  } catch {
    res.status(500).send({ message: "Failed to get pending bookings" });
  }
});

// Approve booking (admin) and upgrade user -> member
router.patch(
  "/approve/:id",
  verifyToken,
  verifyRole(["admin"]),
  async (req, res) => {
    try {
      const { bookings, users } = getCollections();
      const id = req.params.id;
      const booking = await bookings.findOne({ _id: new ObjectId(id) });

      if (!booking) {
        return res.status(404).send({ message: "Booking not found" });
      }

      const updateBookingResult = await bookings.updateOne(
        { _id: new ObjectId(id) },
        { $set: { status: "approved", approvedAt: new Date() } }
      );

      const updateUserResult = await users.updateOne(
        { email: booking.userEmail, role: { $nin: ["admin", "member"] } },
        { $set: { role: "member" } }
      );

      res.send({
        message: "Booking approved & role handled",
        updateBookingResult,
        updateUserResult,
      });
    } catch {
      res.status(500).send({ message: "Server error" });
    }
  }
);

// Reject booking (admin)
router.patch(
  "/reject/:id",
  verifyToken,
  verifyRole(["admin"]),
  async (req, res) => {
    try {
      const { bookings } = getCollections();
      const result = await bookings.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $set: { status: "rejected", rejectedAt: new Date() } }
      );
      res.send(result);
    } catch {
      res.status(500).send({ message: "Failed to reject booking" });
    }
  }
);

// Get approved bookings for a user
router.get("/approved", verifyToken, async (req, res) => {
  try {
    const { bookings } = getCollections();
    const approved = await bookings
      .find({ status: "approved", userEmail: req.query.email })
      .toArray();
    res.send(approved);
  } catch {
    res.status(500).send({ message: "Failed to fetch approved bookings" });
  }
});

// Get single approved booking by ID
router.get("/approved/:id", verifyToken, async (req, res) => {
  try {
    const { bookings } = getCollections();
    const booking = await bookings.findOne({
      _id: new ObjectId(req.params.id),
      status: "approved",
    });
    if (!booking) {
      return res.status(404).send({ message: "Approved booking not found" });
    }
    res.send(booking);
  } catch {
    res.status(500).send({ message: "Error fetching approved booking" });
  }
});

// Confirm booking after payment
router.patch("/confirm/:id", verifyToken, async (req, res) => {
  try {
    const { bookings } = getCollections();
    const result = await bookings.updateOne(
      { _id: new ObjectId(req.params.id) },
      {
        $set: {
          status: "confirmed",
          transactionId: req.body.transactionId,
          confirmedAt: new Date(),
        },
      }
    );
    res.send(result);
  } catch {
    res.status(500).send({ message: "Failed to confirm booking" });
  }
});

// Get confirmed bookings
router.get("/confirmed", verifyToken, async (req, res) => {
  try {
    const { bookings } = getCollections();
    const { email, title } = req.query;
    const filter = { status: "confirmed" };
    if (email) filter.userEmail = email;
    if (title) filter.courtName = { $regex: title, $options: "i" };

    const confirmed = await bookings.find(filter).toArray();
    res.send(confirmed);
  } catch {
    res.status(500).json({ error: "Internal server error" });
  }
});

// Delete booking (cancel)
router.delete("/:id", verifyToken, async (req, res) => {
  try {
    const { bookings } = getCollections();
    const result = await bookings.deleteOne({
      _id: new ObjectId(req.params.id),
    });
    res.send(result);
  } catch {
    res.status(500).json({ error: "Failed to delete booking" });
  }
});

module.exports = router;
