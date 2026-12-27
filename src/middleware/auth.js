const admin = require("../config/firebase");
const { getCollections } = require("../config/db");

const verifyToken = async (req, res, next) => {
  if (!admin.apps.length) {
    return res
      .status(503)
      .send({ message: "Server auth is not configured (missing FIREBASE_SERVICE_ACCOUNT)." });
  }

  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).send("Unauthorized");

  try {
    req.decoded = await admin.auth().verifyIdToken(token);
    next();
  } catch {
    return res.status(403).send("Forbidden");
  }
};

const verifyRole = (allowedRoles) => async (req, res, next) => {
  try {
    const email = req.decoded?.email;
    const { users } = getCollections();
    const user = await users.findOne({ email });

    if (!user) return res.status(404).send("User not found");
    if (!allowedRoles.includes(user.role)) {
      return res.status(403).send("Forbidden");
    }

    req.user = { email: user.email, role: user.role };
    next();
  } catch {
    return res.status(500).send("Authorization check failed");
  }
};

module.exports = { verifyToken, verifyRole };
