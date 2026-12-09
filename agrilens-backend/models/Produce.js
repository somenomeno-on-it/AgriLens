const mongoose = require("mongoose");

const { Schema } = mongoose;

const produceSchema = new Schema(
  {
    farmerId: {
      type: String,
      required: true,
    },
    farmId: {
      type: Schema.Types.ObjectId,
      ref: "Farm",
      required: true,
    },
    cropType: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    expectedHarvestDate: {
      type: Date,
    },
    availabilityStart: {
      type: Date,
    },
    availabilityEnd: {
      type: Date,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0,
    },
    initialQuantity: {
      type: Number,
      min: 0,
    },
    fulfilledOrderIds: { type: [Schema.Types.ObjectId], default: undefined, select: false },
    soldQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    reservedQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    unit: {
      type: String,
      enum: ["kg", "ton", "quintal"],
      required: true,
    },
    pricePerUnit: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "deleted"],
      default: "pending",
    },
    photos: [
      {
        type: String,
      },
    ],
    grade: {
      type: Number,
      min: 0,
      max: 100,
    },
    agentFeedback: {
      type: String,
      trim: true,
    },
    verificationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    verifiedBy: {
      type: Schema.Types.ObjectId,
      ref: "Agent",
    },
    verifiedAt: {
      type: Date,
    },
    isFlagged: {
      type: Boolean,
      default: false,
    },
    flagReason: {
      type: String,
      trim: true,
    },
    flaggedBy: {
      type: String,
      trim: true,
    },
    flaggedAt: {
      type: Date,
    },
    isRemoved: {
      type: Boolean,
      default: false,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    timestamps: false,
  }
);

module.exports = mongoose.model("Produce", produceSchema);


