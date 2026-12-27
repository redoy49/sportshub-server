const express = require("express");
const { ObjectId } = require("mongodb");
const { getCollections } = require("../config/db");
const { verifyToken, verifyRole } = require("../middleware/auth");

const router = express.Router();

// Get all courts (public)
router.get("/", async (req, res) => {
  try {
    const { courts } = getCollections();
    const list = await courts.find().toArray();
    res.send(list);
  } catch {
    res.status(500).send("Failed to fetch courts");
  }
});

// Add new court (admin)
router.post("/", verifyToken, verifyRole(["admin"]), async (req, res) => {
  const newCourt = req.body;
  if (!newCourt.name || !newCourt.type || !newCourt.price || !newCourt.image) {
    return res.status(400).send({ message: "Missing required court fields." });
  }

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
    const { courts } = getCollections();
    const result = await courts.insertOne(newCourt);
    res.send({
      message: "Court added successfully",
      insertedId: result.insertedId,
      newCourt: { ...newCourt, _id: result.insertedId },
    });
  } catch {
    res.status(500).send("Failed to add new court");
  }
});

// Update court (admin)
router.patch("/:id", verifyToken, verifyRole(["admin"]), async (req, res) => {
  try {
    const { courts } = getCollections();
    const result = await courts.updateOne(
      { _id: new ObjectId(req.params.id) },
      { $set: req.body }
    );
    res.send(result);
  } catch {
    res.status(500).send("Failed to update court");
  }
});

// Delete court (admin)
router.delete("/:id", verifyToken, verifyRole(["admin"]), async (req, res) => {
  try {
    const { courts } = getCollections();
    const result = await courts.deleteOne({ _id: new ObjectId(req.params.id) });
    res.send(result);
  } catch {
    res.status(500).send("Failed to delete court");
  }
});

module.exports = router;
