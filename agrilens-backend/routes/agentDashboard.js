const express = require("express");
const { requireAuth, requireAgent } = require("../middleware/auth");
const { requireMatchingAgent } = require("../middleware/regionScope");
const {
  getAgentDashboard,
  getAgentStats,
} = require("../controllers/agentDashboardController");

const router = express.Router();

router.get("/agent/:id/dashboard", requireAuth, requireAgent, requireMatchingAgent, getAgentDashboard);
router.get("/agent/:id/stats", requireAuth, requireAgent, requireMatchingAgent, getAgentStats);

module.exports = router;
