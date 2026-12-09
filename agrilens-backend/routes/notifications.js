const express = require("express");
const {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} = require("../controllers/notificationController");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// GET /api/notifications
router.get("/", requireAuth, getNotifications);

// PATCH /api/notifications/read-all
router.patch("/read-all", requireAuth, markAllNotificationsRead);

// PATCH /api/notifications/:id/read
router.patch("/:id/read", requireAuth, markNotificationRead);

module.exports = router;

