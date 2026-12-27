const admin = require("firebase-admin");
const fs = require("fs");
const path = require("path");

function loadServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (raw) {
    try {
      const trimmed = raw.trim();
      const json = trimmed.startsWith("{")
        ? trimmed
        : Buffer.from(trimmed, "base64").toString("utf8");
      return JSON.parse(json);
    } catch (err) {
      console.error("Invalid FIREBASE_SERVICE_ACCOUNT env var:", err.message);
      return null;
    }
  }

  const localPath = path.resolve(
    __dirname,
    "../../athletohub-firebase-adminsdk.json"
  );
  if (fs.existsSync(localPath)) {
    return JSON.parse(fs.readFileSync(localPath, "utf8"));
  }

  console.warn(
    "Firebase Admin credentials missing. Set FIREBASE_SERVICE_ACCOUNT env var on Vercel."
  );
  return null;
}

const serviceAccount = loadServiceAccount();
if (serviceAccount && !admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

module.exports = admin;
