const express = require("express");
const { ObjectId } = require("mongodb");
const { getCollections } = require("../config/db");
const { verifyToken, verifyRole } = require("../middleware/auth");

const router = express.Router();

const DEFAULT_ADMIN_EMAIL = "superadmin@gmail.com";
const isDefaultAdmin = (email) =>
  String(email || "").trim().toLowerCase() === DEFAULT_ADMIN_EMAIL;
const cleanDisplayName = (value) => {
  const trimmed = String(value || "").trim();
  return trimmed && trimmed.toLowerCase() !== "unknown" ? trimmed : "";
};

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
    if (!user) {
      return res.send({
        email,
        name: "",
        role: isDefaultAdmin(email) ? "admin" : "user",
      });
    }

    const role = isDefaultAdmin(email) ? "admin" : user.role || "user";
    res.send({
      ...user,
      name: cleanDisplayName(user.name),
      role,
    });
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
    const role = isDefaultAdmin(email) ? "admin" : user?.role || "user";
    res.send({ role });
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

// Update authenticated user's display name (and optional photoURL)
router.patch("/users/me", verifyToken, async (req, res) => {
  try {
    const email = req.decoded?.email;
    const name = cleanDisplayName(req.body?.name);
    const image =
      typeof req.body?.image === "string" ? req.body.image.trim() : "";
    if (!email) return res.status(400).send({ message: "Email is required." });
    if (!name && !image) {
      return res.status(400).send({ message: "Name or image is required." });
    }

    const { users } = getCollections();
    const now = new Date().toISOString();
    const role = isDefaultAdmin(email) ? "admin" : "user";
    const updates = { updatedAt: now };
    if (name) updates.name = name;
    if (image) updates.image = image;

    const result = await users.updateOne(
      { email },
      {
        $set: updates,
        $setOnInsert: { email, role, createdAt: now, lastLogin: now },
      },
      { upsert: true }
    );
    res.send({ message: "Profile updated", name, image, result });
  } catch {
    res.status(500).send({ message: "Failed to update profile" });
  }
});

// Create user OR update lastLogin (backfills missing/"Unknown" name, image & default admin)
router.post("/users", async (req, res) => {
  try {
    const { email, name, image } = req.body;
    const now = new Date().toISOString();
    if (!email) return res.status(400).send({ message: "Email is required" });

    const cleanedName = cleanDisplayName(name);
    const cleanedImage = typeof image === "string" ? image.trim() : "";
    const shouldBeAdmin = isDefaultAdmin(email);
    const { users } = getCollections();
    const existingUser = await users.findOne({ email });

    if (existingUser) {
      const updates = { lastLogin: now };
      const existingName = cleanDisplayName(existingUser.name);
      if (
        cleanedName &&
        (!existingName || existingName.toLowerCase() === "user") &&
        cleanedName.toLowerCase() !== "user"
      ) {
        updates.name = cleanedName;
      }
      if (cleanedImage && !existingUser.image) {
        updates.image = cleanedImage;
      }
      if (shouldBeAdmin && existingUser.role !== "admin") {
        updates.role = "admin";
      }

      const result = await users.updateOne({ email }, { $set: updates });
      return res.send({
        message: "User already exists. Last login updated.",
        updated: true,
        result,
      });
    }

    const result = await users.insertOne({
      name: cleanedName,
      email,
      ...(cleanedImage ? { image: cleanedImage } : {}),
      role: shouldBeAdmin ? "admin" : "user",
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
