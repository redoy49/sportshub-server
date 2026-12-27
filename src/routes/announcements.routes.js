const express = require("express");
const { ObjectId } = require("mongodb");
const { getCollections } = require("../config/db");
const { verifyToken, verifyRole } = require("../middleware/auth");

const router = express.Router();

// Get all announcements (protected)
router.get("/", verifyToken, async (req, res) => {
  try {
    const { announcements } = getCollections();
    const list = await announcements.find().sort({ createdAt: -1 }).toArray();
    res.send(list);
  } catch {
    res.status(500).send({ message: "Failed to fetch announcements" });
  }
});

// Create announcement (admin)
router.post("/", verifyToken, verifyRole(["admin"]), async (req, res) => {
  try {
    const { announcements } = getCollections();
    const result = await announcements.insertOne({
      ...req.body,
      createdAt: new Date(),
    });
    res.send({ insertedId: result.insertedId });
  } catch {
    res.status(500).send({ message: "Failed to add announcement" });
  }
});

// Update announcement (admin)
router.patch("/:id", verifyToken, verifyRole(["admin"]), async (req, res) => {
  try {
    const { announcements } = getCollections();
    const result = await announcements.updateOne(
      { _id: new ObjectId(req.params.id) },
      { $set: req.body }
    );
    res.send(result);
  } catch {
    res.status(500).send({ message: "Failed to update announcement" });
  }
});

// Delete announcement (admin)
router.delete("/:id", verifyToken, verifyRole(["admin"]), async (req, res) => {
  try {
    const { announcements } = getCollections();
    const result = await announcements.deleteOne({
      _id: new ObjectId(req.params.id),
    });
    res.send(result);
  } catch {
    res.status(500).send({ message: "Failed to delete announcement" });
  }
});

module.exports = router;
