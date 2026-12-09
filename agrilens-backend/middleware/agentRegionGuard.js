const mongoose = require("mongoose");
const Farm = require("../models/Farm");
const Listing = require("../models/Listing");
const { assignedFarmFilter } = require("./regionScope");

async function verifyAgentRegion(req, res, next) {
  try {
    const listingId = req.params.id;
    if (!mongoose.isObjectIdOrHexString(listingId)) {
      return res.status(404).json({ message: "Listing not found" });
    }

    const listing = await Listing.findById(listingId);
    if (!listing || listing.isRemoved) {
      return res.status(404).json({ message: "Listing not found" });
    }

    const regions = req.user.regions;
    if (!regions.length) {
      return res.status(403).json({ message: "Agent has no assigned regions" });
    }

    const farm = await Farm.exists({
      _id: listing.farmId,
      ...assignedFarmFilter(regions),
    });
    if (!farm) {
      return res.status(403).json({ message: "Agent not assigned to listing region" });
    }

    req.listing = listing;
    return next();
  } catch (err) {
    return res.status(500).json({ message: "Failed to verify agent region" });
  }
}

module.exports = { verifyAgentRegion };
