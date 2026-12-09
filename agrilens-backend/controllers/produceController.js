const mongoose = require("mongoose");
const Produce = require("../models/Produce");
const Farm = require("../models/Farm");
const FarmerProfile = require("../models/FarmerProfile");
const ProduceHistory = require("../models/ProduceHistory");
const { recordProduceSnapshot } = require("../services/produceHistoryService");
const { inventoryDeduction } = require("../services/inventoryService");
const { createNotification } = require("../services/notificationService");
const Order = require("../models/Order");

async function farmerOwnsFarm(farmerId, farmId) {
  if (!mongoose.isObjectIdOrHexString(farmId)) return false;
  const profile = await FarmerProfile.findOne({ userId: farmerId }).select("_id").lean();
  return !!profile && !!(await Farm.exists({ _id: farmId, farmerProfile: profile._id }));
}

// Create a new produce listing
// - status must start as 'pending'
// - farmerId is taken from req.user.id
// - validates cropType, quantity, expectedHarvestDate
async function createListing(req, res) {
  try {
    const {
      farmId,
      cropType,
      description,
      expectedHarvestDate,
      availabilityStart,
      availabilityEnd,
      quantity,
      unit,
      pricePerUnit,
      photos,
    } = req.body;

    // Basic validation
    if (typeof cropType !== "string" || !cropType.trim()) {
      return res.status(400).json({ message: "cropType is required" });
    }

    if (!Number.isFinite(Number(quantity)) || Number(quantity) <= 0) {
      return res
        .status(400)
        .json({ message: "quantity must be greater than 0" });
    }

    if (!(await farmerOwnsFarm(req.user.id, farmId))) {
      return res.status(400).json({ message: "Select a farm from your profile" });
    }

    let parsedExpectedHarvestDate = null;
    if (expectedHarvestDate) {
      parsedExpectedHarvestDate = new Date(expectedHarvestDate);
      if (Number.isNaN(parsedExpectedHarvestDate.getTime())) {
        return res
          .status(400)
          .json({ message: "expectedHarvestDate is invalid" });
      }
      const now = new Date();
      if (parsedExpectedHarvestDate <= now) {
        return res
          .status(400)
          .json({ message: "Expected Harvest Date must be in the future" });
      }
    }

    let parsedAvailabilityStart = null;
    if (availabilityStart) {
      parsedAvailabilityStart = new Date(availabilityStart);
      if (Number.isNaN(parsedAvailabilityStart.getTime())) {
        return res
          .status(400)
          .json({ message: "Availability Start Date is invalid" });
      }
    }

    let parsedAvailabilityEnd = null;
    if (availabilityEnd) {
      parsedAvailabilityEnd = new Date(availabilityEnd);
      if (Number.isNaN(parsedAvailabilityEnd.getTime())) {
        return res.status(400).json({ message: "Availability End Date is invalid" });
      }
    }

    if (
      parsedExpectedHarvestDate &&
      parsedAvailabilityStart &&
      parsedAvailabilityStart < parsedExpectedHarvestDate
    ) {
      return res.status(400).json({
        message:
          "Availability Start Date cannot be before Expected Harvest Date",
      });
    }

    if (
      parsedExpectedHarvestDate &&
      parsedAvailabilityEnd &&
      parsedAvailabilityEnd < parsedExpectedHarvestDate
    ) {
      return res.status(400).json({
        message: "Availability End Date cannot be before Expected Harvest Date",
      });
    }

    if (
      parsedAvailabilityStart &&
      parsedAvailabilityEnd &&
      parsedAvailabilityEnd < parsedAvailabilityStart
    ) {
      return res.status(400).json({
        message: "Availability End Date cannot be before Availability Start Date",
      });
    }

    const listing = await Produce.create({
      farmerId: req.user.id,
      farmId,
      cropType,
      description,
      expectedHarvestDate: parsedExpectedHarvestDate,
      availabilityStart: parsedAvailabilityStart,
      availabilityEnd: parsedAvailabilityEnd,
      quantity,
      initialQuantity: Number(quantity),
      unit,
      pricePerUnit,
      status: "pending",
      photos,
    });

    await recordProduceSnapshot(listing, "pending");

    return res.status(201).json(listing);
  } catch (err) {
    return res.status(500).json({ message: "Failed to create listing" });
  }
}

// Get all listings for the authenticated farmer
async function getListingsByFarmer(req, res) {
  try {
    const listings = await Produce.find({
      farmerId: req.user.id,
      isRemoved: { $ne: true },
    }).populate("farmId", "name location");

    return res.json(listings);
  } catch (err) {
    console.error("[PRODUCE ERROR]:", err);
    return res.status(500).json({ message: "Failed to fetch listings" });
  }
}

// Get a single listing by id (only if it belongs to the farmer)
async function getListingById(req, res) {
  try {
    const { id } = req.params;

    const listing = await Produce.findOne({
      _id: id,
      farmerId: req.user.id,
      isRemoved: { $ne: true },
    });

    if (!listing) {
      return res.status(404).json({ message: "Listing not found" });
    }

    return res.json(listing);
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch listing" });
  }
}

// Update an existing listing (only if it belongs to the farmer)
async function updateListing(req, res) {
  try {
    const { id } = req.params;
    const editableFields = [
      "farmId", "cropType", "description", "expectedHarvestDate", "availabilityStart",
      "availabilityEnd", "quantity", "unit", "pricePerUnit", "photos", "status",
    ];
    const updates = Object.fromEntries(editableFields
      .filter((field) => Object.hasOwn(req.body, field))
      .map((field) => [field, req.body[field]]));
    if (Object.hasOwn(updates, "status")) {
      if (!["pending", "deleted"].includes(updates.status)) {
        return res.status(400).json({ message: "Only an agent can approve or reject a listing" });
      }
      if (updates.status === "pending") {
        updates.verificationStatus = "pending";
      }
    }

    const updatesDates = ["expectedHarvestDate", "availabilityStart", "availabilityEnd"]
      .some((field) => Object.hasOwn(updates, field));
    const shouldFetchExisting = updates.status || updatesDates || Object.hasOwn(updates, "farmId");

    let existing = null;
    let previousStatus = null;
    if (shouldFetchExisting) {
      existing = await Produce.findOne({
        _id: id,
        farmerId: req.user.id,
        isRemoved: { $ne: true },
      }).select("status farmId expectedHarvestDate availabilityStart availabilityEnd");

      if (!existing) {
        return res.status(404).json({ message: "Listing not found" });
      }

      previousStatus = existing.status;
    }

    // Validation if these fields are being updated
    if (Object.hasOwn(updates, "cropType") &&
        (typeof updates.cropType !== "string" || !updates.cropType.trim())) {
      return res.status(400).json({ message: "cropType is required" });
    }

    if (Object.hasOwn(updates, "quantity") &&
        (updates.quantity == null || !Number.isFinite(Number(updates.quantity)) || Number(updates.quantity) < 0)) {
      return res.status(400).json({ message: "quantity must be zero or greater" });
    }

    if (Object.hasOwn(updates, "farmId") && String(existing.farmId) !== updates.farmId &&
        !(await farmerOwnsFarm(req.user.id, updates.farmId))) {
      return res.status(400).json({ message: "Select a farm from your profile" });
    }

    if (updates.expectedHarvestDate) {
      const parsed = new Date(updates.expectedHarvestDate);
      if (Number.isNaN(parsed.getTime())) {
        return res
          .status(400)
          .json({ message: "expectedHarvestDate is invalid" });
      }
      const now = new Date();
      if (parsed <= now && parsed.getTime() !== existing?.expectedHarvestDate?.getTime()) {
        return res
          .status(400)
          .json({ message: "expectedHarvestDate must be in the future" });
      }
      updates.expectedHarvestDate = parsed;
    }

    if (updates.availabilityStart) {
      const parsed = new Date(updates.availabilityStart);
      if (Number.isNaN(parsed.getTime())) {
        return res.status(400).json({ message: "availabilityStart is invalid" });
      }
      updates.availabilityStart = parsed;
    }

    if (updates.availabilityEnd) {
      const parsed = new Date(updates.availabilityEnd);
      if (Number.isNaN(parsed.getTime())) {
        return res.status(400).json({ message: "availabilityEnd is invalid" });
      }
      updates.availabilityEnd = parsed;
    }

    const effectiveExpectedHarvestDate = Object.prototype.hasOwnProperty.call(
      updates,
      "expectedHarvestDate"
    )
      ? updates.expectedHarvestDate
      : existing?.expectedHarvestDate;

    const effectiveAvailabilityStart = Object.prototype.hasOwnProperty.call(
      updates,
      "availabilityStart"
    )
      ? updates.availabilityStart
      : existing?.availabilityStart;

    const effectiveAvailabilityEnd = Object.prototype.hasOwnProperty.call(
      updates,
      "availabilityEnd"
    )
      ? updates.availabilityEnd
      : existing?.availabilityEnd;

    if (
      effectiveExpectedHarvestDate &&
      effectiveAvailabilityStart &&
      effectiveAvailabilityStart < effectiveExpectedHarvestDate
    ) {
      return res.status(400).json({
        message:
          "availabilityStart cannot be before expectedHarvestDate",
      });
    }

    if (
      effectiveExpectedHarvestDate &&
      effectiveAvailabilityEnd &&
      effectiveAvailabilityEnd < effectiveExpectedHarvestDate
    ) {
      return res.status(400).json({
        message: "availabilityEnd cannot be before expectedHarvestDate",
      });
    }

    if (
      effectiveAvailabilityStart &&
      effectiveAvailabilityEnd &&
      effectiveAvailabilityEnd < effectiveAvailabilityStart
    ) {
      return res.status(400).json({
        message: "availabilityEnd cannot be before availabilityStart",
      });
    }

    const listing = await Produce.findOneAndUpdate(
      { _id: id, farmerId: req.user.id, isRemoved: { $ne: true } },
      updates,
      { new: true, runValidators: true }
    );

    if (!listing) {
      return res.status(404).json({ message: "Listing not found" });
    }

    if (updates.status && previousStatus && previousStatus !== listing.status) {
      try {
        await createNotification({
          userId: req.user.id,
          type: "LISTING_STATUS_UPDATE",
          message: `Your listing "${listing.cropType}" status changed to "${listing.status}".`,
          listingId: listing._id,
        });
      } catch (notifyErr) {
        // Intentionally do not fail the request if notification creation fails
      }

      await recordProduceSnapshot(listing, previousStatus);
    }

    return res.json(listing);
  } catch (err) {
    return res.status(500).json({ message: "Failed to update listing" });
  }
}

// Delete a listing (hard delete) if it belongs to the farmer
async function deleteListing(req, res) {
  try {
    const { id } = req.params;

    const listing = await Produce.findOne({
      _id: id,
      farmerId: req.user.id,
    });

    if (!listing) {
      return res.status(404).json({ message: "Listing not found" });
    }

    const openOrder = await Order.exists({
      listingId: listing._id,
      status: { $nin: ["delivered", "rejected"] },
    });
    if (openOrder) {
      return res.status(409).json({
        message: "This listing has open orders and cannot be deleted",
      });
    }

    await listing.deleteOne();

    // Remove all history/analytics snapshots for this listing
    try {
      await ProduceHistory.deleteMany({ produceId: id });
    } catch (historyErr) {
      // Intentionally do not fail the delete if history cleanup fails
    }

    return res.json({ message: "Listing deleted" });
  } catch (err) {
    return res.status(500).json({ message: "Failed to delete listing" });
  }
}

// Update inventory for a listing (sold or reserved)
async function updateInventory(req, res) {
  try {
    const { listingId } = req.params;
    const { amount, type } = req.body;

    const numericAmount = Number(amount);

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res
        .status(400)
        .json({ message: "amount must be a number greater than 0" });
    }

    if (type !== "sold" && type !== "reserved") {
      return res
        .status(400)
        .json({ message: 'type must be either "sold" or "reserved"' });
    }

    const ownedListing = { _id: listingId, farmerId: req.user.id, isRemoved: { $ne: true } };
    const listing = await Produce.findOneAndUpdate(
      { ...ownedListing, quantity: { $gte: numericAmount } },
      [{ $set: inventoryDeduction(numericAmount, type === "sold" ? "soldQuantity" : "reservedQuantity") }],
      { new: true }
    ).lean();

    if (!listing) {
      if (!(await Produce.exists(ownedListing))) {
        return res.status(404).json({ message: "Listing not found" });
      }
      return res.status(400).json({ message: "amount exceeds available quantity" });
    }

    return res.json({
      _id: listing._id,
      quantity: listing.quantity,
      initialQuantity: listing.initialQuantity,
      soldQuantity: listing.soldQuantity,
      reservedQuantity: listing.reservedQuantity,
    });
  } catch (err) {
    return res.status(500).json({ message: "Failed to update inventory" });
  }
}

module.exports = {
  createListing,
  getListingsByFarmer,
  getListingById,
  updateListing,
  deleteListing,
  updateInventory,
};


