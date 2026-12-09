const express = require("express");
const {
  verifyListing,
  getAgentQueue,
  getPendingListing,
  flagListing,
} = require("../controllers/verificationController");
const { requireAuth, requireAgent } = require("../middleware/auth");
const { verifyAgentRegion } = require("../middleware/agentRegionGuard");

const { requireMatchingAgent } = require("../middleware/regionScope");

const router = express.Router();

router.get("/listings/:id/verify", requireAuth, requireAgent, verifyAgentRegion, getPendingListing);

// PATCH /api/listings/:id/verify
router.patch("/listings/:id/verify", requireAuth, requireAgent, verifyAgentRegion, verifyListing);

// PATCH /api/listings/:id/flag
router.patch("/listings/:id/flag", requireAuth, requireAgent, verifyAgentRegion, flagListing);

// GET /api/agent/:id/queue?page=1&limit=10
router.get("/agent/:id/queue", requireAuth, requireAgent, requireMatchingAgent, getAgentQueue);

module.exports = router;
