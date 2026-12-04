const mongoose = require("mongoose");

const priceAlertSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  userEmail: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
  },
  userName: {
    type: String,
    default: "Hunter",
  },
  productTitle: {
    type: String,
    required: true,
    trim: true,
  },
  productUrl: {
    type: String,
    required: true,
    trim: true,
  },
  website: {
    type: String,
    required: true,
    enum: ["Amazon", "Flipkart"],
  },
  image: {
    type: String,
    default: null,
  },
  targetPrice: {
    type: Number,
    required: true,
    min: 1,
  },
  currentPriceWhenSet: {
    type: Number,
    required: true,
  },
  lastCheckedPrice: {
    type: Number,
    default: null,
  },
  triggeredPrice: {
    type: Number,
    default: null,
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true,
  },
  triggeredAt: {
    type: Date,
    default: null,
  },
  emailSent: {
    type: Boolean,
    default: false,
  },
  emailPreviewUrl: {
    type: String,
    default: null,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

priceAlertSchema.index({ userId: 1, productUrl: 1 });
priceAlertSchema.index({ productUrl: 1, isActive: 1 });

module.exports = mongoose.model("PriceAlert", priceAlertSchema);

