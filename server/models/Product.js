const mongoose = require("mongoose");

const productSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
  },
  price: {
    type: Number,
    required: true,
  },
  originalPrice: {
    type: Number,
    default: null,
  },
  discount: {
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
  image: {
    type: String,
    default: null,
  },
  url: {
    type: String,
    required: true,
  },
  website: {
    type: String,
    required: true,
    enum: ["Amazon", "Flipkart"],
  },
  searchQuery: {
    type: String,
    required: true,
    index: true,
  },
  lastUpdated: {
    type: Date,
    default: Date.now,
  },
});

// Index for query cache lookups
productSchema.index({ searchQuery: 1, lastUpdated: -1 });

module.exports = mongoose.model("Product", productSchema);

