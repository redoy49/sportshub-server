require("dotenv").config();

const express = require("express");
const cors = require("cors");

const usersRoutes = require("./src/routes/users.routes");
const courtsRoutes = require("./src/routes/courts.routes");
const bookingsRoutes = require("./src/routes/bookings.routes");
const couponsRoutes = require("./src/routes/coupons.routes");
const announcementsRoutes = require("./src/routes/announcements.routes");
const paymentsRoutes = require("./src/routes/payments.routes");

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Health check
app.get("/", (req, res) => {
  res.send({ status: "ok", service: "SportsHub API" });
});

// Routes
app.use("/", usersRoutes);
app.use("/courts", courtsRoutes);
app.use("/bookings", bookingsRoutes);
app.use("/coupons", couponsRoutes);
app.use("/announcements", announcementsRoutes);
app.use("/", paymentsRoutes);

// Local development server (Vercel imports the exported app directly)
if (process.env.NODE_ENV !== "production") {
  app.listen(port, () => {
    console.log(`SportsHub server running on port ${port}`);
  });
}

module.exports = app;
