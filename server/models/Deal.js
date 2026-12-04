const mongoose = require("mongoose");

const dealSchema = new mongoose.Schema({
  productUrl: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  title: {
    type: String,
    required: true,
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
  rating: {
    type: Number,
    default: null,
  },
  reviewsCount: {
    type: Number,
    default: null,
  },
  originalPrice: {
    type: Number,
    default: null,
  },
  discount: {
    type: String,
    default: null,
  },
  currentPrice: {
    type: Number,
    required: true,
  },
  previousPrice: {
    type: Number,
    required: true,
  },
  averagePrice: {
    type: Number,
    required: true,
  },
  lowestPrice: {
    type: Number,
    required: true,
  },
  highestPrice: {
    type: Number,
    required: true,
  },
  dealType: {
    type: String,
    enum: ["SUDDEN_DROP", "LOWEST_PRICE", "GOOD_DEAL", "SUDDEN_HIKE"],
    required: true,
    index: true,
  },
  signalLabel: {
    type: String,
    required: true,
  },
  changeFromPrevPct: {
    type: Number,
    required: true,
  },
  diffFromAvgPct: {
    type: Number,
    required: true,
  },
  savingsVsAvg: {
    type: Number,
    default: 0,
  },
  dealScore: {
    type: Number,
    default: 0,
    index: true,
  },
  sparkline: [
    {
      date: String,
      price: Number,
    },
  ],
  detectedAt: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

module.exports = mongoose.model("Deal", dealSchema);

