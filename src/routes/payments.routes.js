const express = require("express");
const { ObjectId } = require("mongodb");
const stripe = require("../config/stripe");
const { getCollections } = require("../config/db");
const { verifyToken, verifyRole } = require("../middleware/auth");

const router = express.Router();

// Create Stripe payment intent (protected)
router.post("/create-payment-intent", verifyToken, async (req, res) => {
  const { amountInCents, bookingId, userEmail } = req.body;

  if (!amountInCents || Number.isNaN(Number(amountInCents))) {
    return res.status(400).json({ error: "Invalid amount" });
  }
  if (!bookingId || !userEmail) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  try {
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Number(amountInCents),
      currency: "usd",
      payment_method_types: ["card"],
      metadata: { bookingId, userEmail },
    });
    res.send({ clientSecret: paymentIntent.client_secret });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Save payment and confirm booking (protected)
router.post("/save-payment", verifyToken, async (req, res) => {
  const {
    amount,
    bookingId,
    userEmail,
    paymentIntentId,
    status,
    paidAt = new Date(),
  } = req.body;

  if (!amount || !bookingId || !userEmail || !paymentIntentId || !status) {
    return res.status(400).json({ error: "Missing required payment fields" });
  }
  if (!ObjectId.isValid(bookingId)) {
    return res.status(400).json({ error: "Invalid bookingId" });
  }

  try {
    const { payments, bookings } = getCollections();
    const paymentDoc = {
      amount: Number(amount),
      bookingId,
      userEmail,
      paymentIntentId,
      status,
      paidAt: new Date(paidAt),
      createdAt: new Date(),
    };

    const paymentResult = await payments.insertOne(paymentDoc);
    const bookingUpdate = await bookings.updateOne(
      { _id: new ObjectId(bookingId) },
      { $set: { status: "confirmed", paidAt: new Date(paidAt) } }
    );

    res.send({
      message: "Payment successful and booking confirmed",
      paymentResult,
      bookingUpdate,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get payment history (member)
router.get(
  "/payments",
  verifyToken,
  verifyRole(["member"]),
  async (req, res) => {
    try {
      const { payments } = getCollections();
      const filter = {};
      if (req.query.email) filter.userEmail = req.query.email;

      const list = await payments.find(filter).sort({ paidAt: -1 }).toArray();
      res.send(list);
    } catch {
      res.status(500).json({ error: "Failed to fetch payment history" });
    }
  }
);

module.exports = router;
