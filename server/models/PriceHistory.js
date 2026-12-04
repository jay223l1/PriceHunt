const mongoose = require("mongoose");

const priceHistorySchema = new mongoose.Schema({
  productUrl: {
    type: String,
    required: true,
    index: true,
  },
  title: {
    type: String,
    default: null,
  },
  website: {
    type: String,
    required: true,
    enum: ["Amazon", "Flipkart"],
  },
  price: {
    type: Number,
    required: true,
  },
  date: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

// Compound index for lightning-fast queries by product and date range
priceHistorySchema.index({ productUrl: 1, date: -1 });

module.exports = mongoose.model("PriceHistory", priceHistorySchema);

