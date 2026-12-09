function normalizeAgentRegions(regions) {
  if (!Array.isArray(regions)) return [];
  return regions
    .map((region) => ({
      district: String(region?.district || "").trim().toLowerCase(),
      upazila: String(region?.upazila || "").trim().toLowerCase(),
    }))
    .filter((region) => region.district && region.upazila);
}

function exactRegionName(value) {
  return new RegExp(`^\\s*${value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i");
}

function assignedFarmFilter(regions) {
  return {
    $or: regions.map(({ district, upazila }) => ({
      "location.district": exactRegionName(district),
      "location.upazila": exactRegionName(upazila),
    })),
  };
}

function requireMatchingAgent(req, res, next) {
  if (req.params.id !== req.user.id) {
    return res.status(403).json({ message: "Agent id mismatch" });
  }
  return next();
}

module.exports = { normalizeAgentRegions, assignedFarmFilter, requireMatchingAgent };
