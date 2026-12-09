const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config();
const { getJwtSecret } = require("./utils/jwtSecret");
const { getUploadsRoot } = require("./utils/uploadsDir");

getJwtSecret();
if (process.env.NODE_ENV === "production" && !process.env.MONGODB_URI?.trim()) {
  throw new Error("Production requires MONGODB_URI.");
}

const farmerRoutes = require("./routes/farmer");
const produceRouter = require("./routes/produceRoutes");
const listingRoutes = require("./routes/listings");
const agentVerifyRoutes = require("./routes/agentVerify");
const agentDashboardRoutes = require("./routes/agentDashboard");
const notificationRoutes = require("./routes/notifications");
const adminRoutes = require("./routes/adminRoutes");
const adminAgentAssignRoutes = require("./routes/adminAgentAssign");
const adminModerationRoutes = require("./routes/adminModerationRoutes");
const adminComplaintsRoutes = require("./routes/adminComplaints");
const authRoutes = require("./routes/authRoutes");
const adminAnnouncementsRoutes = require("./routes/adminAnnouncementsRoutes");
const announcementRoutes = require("./routes/announcementRoutes");
const complaintRoutes = require("./routes/complaints");
const recommendationRoutes = require("./routes/recommendations");
const publicMapRoutes = require("./routes/publicMap");
const customerRoutes = require("./routes/customer");
const marketplaceRoutes = require("./routes/marketplace");
const orderRoutes = require("./routes/orders");

const app = express();

app.use(cors());
app.use(express.json());

app.use("/uploads/produce", express.static(path.join(getUploadsRoot(), "produce"), {
  setHeaders(res) {
    res.setHeader("X-Content-Type-Options", "nosniff");
  },
}));

app.get("/", (req, res) => {
  res.send("API is running");
});

app.use("/api/farmer", farmerRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/produce", produceRouter);
app.use("/api/listings", listingRoutes);
app.use("/api", agentVerifyRoutes);
app.use("/api", agentDashboardRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/admin", adminAgentAssignRoutes);
app.use("/api/admin", adminModerationRoutes);
app.use("/api/admin", adminAnnouncementsRoutes);
app.use("/api/announcements", announcementRoutes);
app.use("/api/admin", adminComplaintsRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/recommendations", recommendationRoutes);
app.use("/api/public", publicMapRoutes);
app.use("/api/customer", customerRoutes);
app.use("/api/marketplace", marketplaceRoutes);
app.use("/api/orders", orderRoutes);

const PORT = process.env.PORT || 3001;
const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/agrilens";

async function connectDb() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  await mongoose.connect(MONGODB_URI, { maxIdleTimeMS: 30000 });
  console.log("Connected to MongoDB");
  return mongoose.connection;
}

if (require.main === module) {
  connectDb()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
      });
    })
    .catch((err) => {
      console.error("Failed to connect to MongoDB", err);
      process.exit(1);
    });
}

module.exports = { app, connectDb };
