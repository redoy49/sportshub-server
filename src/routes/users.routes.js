const express = require("express");
const { ObjectId } = require("mongodb");
const { getCollections } = require("../config/db");
const { verifyToken, verifyRole } = require("../middleware/auth");

const router = express.Router();

// Get all users (admin)
router.get("/users", verifyToken, verifyRole(["admin"]), async (req, res) => {
  try {
    const { users } = getCollections();
    const list = await users.find().toArray();
    res.send(list);
  } catch {
    res.status(500).send({ message: "Failed to get users" });
  }
});

// Get user by email
router.get("/users/email/:email", async (req, res) => {
  try {
    const email = req.params.email;
    if (!email) return res.status(400).send({ message: "Email is required." });

    const { users } = getCollections();
    const user = await users.findOne({ email });
    if (!user) return res.send({ email, name: "Unknown", role: "user" });

    res.send(user);
  } catch {
    res.status(500).send({ message: "Internal server error." });
  }
});

// Get user role by email
router.get("/users/:email/role", async (req, res) => {
  try {
    const email = req.params.email;
    if (!email) return res.status(400).send({ message: "Email is required." });

    const { users } = getCollections();
    const user = await users.findOne({ email });
    res.send({ role: user?.role || "user" });
  } catch {
    res.status(500).send({ message: "Internal server error." });
  }
});

// Get user by ID (protected)
router.get("/users/:id", verifyToken, async (req, res) => {
  try {
    const { users } = getCollections();
    const user = await users.findOne({ _id: new ObjectId(req.params.id) });
    if (!user) return res.status(404).send({ message: "User not found" });
    res.send(user);
  } catch {
    res.status(500).send({ message: "Failed to get user" });
  }
});

// Create user OR update lastLogin
router.post("/users", async (req, res) => {
  try {
    const { email, name } = req.body;
    const now = new Date().toISOString();
    if (!email) return res.status(400).send({ message: "Email is required" });

    const { users } = getCollections();
    const existingUser = await users.findOne({ email });

    if (existingUser) {
      const result = await users.updateOne(
        { email },
        { $set: { lastLogin: now } }
      );
      return res.send({
        message: "User already exists. Last login updated.",
        updated: true,
        result,
      });
    }

    const result = await users.insertOne({
      name: name || "Unknown",
      email,
      role: "user",
      createdAt: now,
      lastLogin: now,
    });
    res.send({ message: "New user created", inserted: true, result });
  } catch {
    res.status(500).send({ message: "Failed to save user" });
  }
});

// Get all members (admin)
router.get("/members", verifyToken, verifyRole(["admin"]), async (req, res) => {
  try {
    const { users } = getCollections();
    const filter = { role: "member" };
    if (req.query.name) {
      filter.name = { $regex: req.query.name, $options: "i" };
    }
    const members = await users.find(filter).toArray();
    res.send(members);
  } catch {
    res.status(500).send({ message: "Failed to fetch members" });
  }
});

// Delete member (admin)
router.delete(
  "/members/:id",
  verifyToken,
  verifyRole(["admin"]),
  async (req, res) => {
    try {
      const { users } = getCollections();
      const result = await users.deleteOne({
        _id: new ObjectId(req.params.id),
      });
      res.send(result);
    } catch {
      res.status(500).send({ message: "Failed to delete member" });
    }
  }
);

module.exports = router;
