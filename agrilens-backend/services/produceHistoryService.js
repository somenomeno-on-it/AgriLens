const ProduceHistory = require("../models/ProduceHistory");

async function recordProduceSnapshot(listing, previousStatus) {
  try {
    await ProduceHistory.create({
      farmerId: listing.farmerId,
      produceId: listing._id,
      farmId: listing.farmId,
      cropType: listing.cropType,
      statusFrom: previousStatus,
      statusTo: listing.status,
      pricePerUnit: listing.pricePerUnit,
      quantity: listing.quantity,
      initialQuantity: listing.initialQuantity ?? listing.quantity,
      soldQuantity: listing.soldQuantity ?? 0,
      reservedQuantity: listing.reservedQuantity ?? 0,
      unit: listing.unit,
      expectedHarvestDate: listing.expectedHarvestDate,
      availabilityStart: listing.availabilityStart,
      availabilityEnd: listing.availabilityEnd,
      description: listing.description,
    });
  } catch (err) {
    console.error("Failed to record produce history:", err.message);
  }
}

module.exports = { recordProduceSnapshot };
