const express = require("express");
const { ObjectId } = require("mongodb");
const { getCollections } = require("../config/db");
const { verifyToken, verifyRole } = require("../middleware/auth");

const router = express.Router();

// Get all coupons (public)
router.get("/", async (req, res) => {
  try {
    const { coupons } = getCollections();
    const list = await coupons.find().toArray();
    res.send(list);
  } catch {
    res.status(500).send({ message: "Failed to get coupons" });
  }
});

// Add coupon (admin)
router.post("/", verifyToken, verifyRole(["admin"]), async (req, res) => {
  try {
    const { code, discount, description } = req.body;
    if (!code || !discount) {
      return res
        .status(400)
        .send({ message: "Coupon code and discount required" });
    }

    const { coupons } = getCollections();
    const newCoupon = {
      code: String(code).trim().toUpperCase(),
      discount: Number(discount),
      ...(description?.trim() ? { description: description.trim() } : {}),
      createdAt: new Date(),
    };

    const result = await coupons.insertOne(newCoupon);
    res.send({ message: "Coupon added", insertedId: result.insertedId });
  } catch {
    res.status(500).send({ message: "Failed to add coupon" });
  }
});

// Update coupon (admin)
router.patch("/:id", verifyToken, verifyRole(["admin"]), async (req, res) => {
  try {
    const { coupons } = getCollections();
    const result = await coupons.updateOne(
      { _id: new ObjectId(req.params.id) },
      { $set: req.body }
    );
    res.send({ message: "Coupon updated", result });
  } catch {
    res.status(500).send({ message: "Failed to update coupon" });
  }
});

// Delete coupon (admin)
router.delete("/:id", verifyToken, verifyRole(["admin"]), async (req, res) => {
  try {
    const { coupons } = getCollections();
    const result = await coupons.deleteOne({
      _id: new ObjectId(req.params.id),
    });
    res.send({ message: "Coupon deleted", result });
  } catch {
    res.status(500).send({ message: "Failed to delete coupon" });
  }
});

module.exports = router;
