const Listing = require("../models/Listing");
const Farm = require("../models/Farm");
const AuditLog = require("../models/AuditLog");
const Agent = require("../models/Agent");
const { createNotification } = require("../services/notificationService");
const { recalculateBadge } = require("../services/badgeService");
const { assignedFarmFilter } = require("../middleware/regionScope");
const { recordProduceSnapshot } = require("../services/produceHistoryService");

async function verifyListing(req, res) {
  try {
    const { action, grade, feedback } = req.body;

    if (action !== "approved" && action !== "rejected") {
      return res
        .status(400)
        .json({ message: 'action must be either "approved" or "rejected"' });
    }

    const numericGrade = grade == null ? undefined : Number(grade);
    if (
      numericGrade != null &&
      (Number.isNaN(numericGrade) || numericGrade < 0 || numericGrade > 100)
    ) {
      return res.status(400).json({ message: "grade must be between 0 and 100" });
    }

    const listing = req.listing;
    if (listing.status !== "pending") {
      return res.status(409).json({ message: "Only pending listings can be verified" });
    }
    const previousStatus = listing.status;
    listing.status = action;
    listing.verificationStatus = action;
    if (numericGrade != null) {
      listing.grade = numericGrade;
    }
    if (feedback != null) {
      listing.agentFeedback = String(feedback).trim();
    }
    
    // Look up Agent document to get the ObjectId mapping to this userId
    const agentDoc = await Agent.findOne({ userId: req.user.id }).select("_id").lean();
    listing.verifiedBy = agentDoc ? agentDoc._id : null;
    
    listing.verifiedAt = new Date();

    await listing.save();

    if (previousStatus !== action) {
      await recordProduceSnapshot(listing, previousStatus);
    }

    await AuditLog.create({
      agentId: req.user.id,
      listingId: listing._id,
      action,
      grade: numericGrade,
      feedback: feedback != null ? String(feedback).trim() : undefined,
      timestamp: new Date(),
    });

    const farmerNotifyId = listing.farmerId != null ? String(listing.farmerId).trim() : "";
    try {
      if (farmerNotifyId) {
        await createNotification({
          userId: farmerNotifyId,
          type: "LISTING_VERIFICATION_UPDATE",
          message: `Your listing "${listing.cropType}" was ${action}.`,
          listingId: listing._id,
        });
      }
    } catch (notifyErr) {
      console.error("createNotification failed after verification:", notifyErr);
    }

    // Recalculate badge eligibility (fire-and-forget)
    recalculateBadge(listing.farmerId).catch((err) =>
      console.error("recalculateBadge failed after verification:", err)
    );

    return res.json(listing);
  } catch (err) {
    return res.status(500).json({ message: "Failed to verify listing" });
  }
}

async function getAgentQueue(req, res) {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
    const skip = (page - 1) * limit;

    const regions = req.user.regions;
    if (!regions.length) {
      return res.status(403).json({ message: "Agent has no assigned regions" });
    }

    const farms = await Farm.find(assignedFarmFilter(regions)).select("_id");
    const farmIds = farms.map((farm) => farm._id);
    if (!farmIds.length) {
      return res.json({
        data: [],
        pagination: { page, limit, total: 0, totalPages: 0 },
      });
    }

    const filter = {
      farmId: { $in: farmIds },
      status: "pending",
      isRemoved: { $ne: true },
    };

    const crop = typeof req.query.crop === "string" ? req.query.crop.trim() : "";
    if (crop) {
      filter.cropType = { $regex: crop.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    }
    const direction = req.query.sort === "oldest" ? 1 : -1;

    const [total, listings] = await Promise.all([
      Listing.countDocuments(filter),
      Listing.find(filter)
        .sort({ createdAt: direction, _id: direction })
        .skip(skip)
        .limit(limit)
        .populate("farmId", "name location"),
    ]);

    return res.json({
      data: listings,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch verification queue" });
  }
}

async function flagListing(req, res) {
  try {
    const { flagReason } = req.body;

    if (typeof flagReason !== "string" || !flagReason.trim()) {
      return res.status(400).json({ message: "flagReason is required" });
    }

    const listing = req.listing;
    listing.isFlagged = true;
    listing.flagReason = flagReason.trim();
    listing.flaggedBy = req.user.id;
    listing.flaggedAt = new Date();

    await listing.save();

    await AuditLog.create({
      agentId: req.user.id,
      listingId: listing._id,
      action: "agent_flag_listing",
      reason: flagReason.trim(),
      timestamp: new Date(),
    });

    return res.json({ message: "Listing flagged successfully", listing });
  } catch (err) {
    console.error("Failed to flag listing:", err);
    return res.status(500).json({ message: "Failed to flag listing" });
  }
}

function getPendingListing(req, res) {
  if (req.listing.status !== "pending") {
    return res.status(404).json({ message: "Listing not found in your pending queue" });
  }
  return res.json(req.listing);
}

module.exports = {
  getPendingListing,
  verifyListing,
  getAgentQueue,
  flagListing,
};
