const express = require("express");
const Deal = require("../models/Deal");
const { scanAllProductsForDeals } = require("../utils/dealAnalyzer");

function createDealsRouter({ seedInitialHistory } = {}) {
  const router = express.Router();

  // GET /api/deals — Return products flagged by price graph analysis (sudden drops, lows, hikes)
  router.get("/", async (req, res) => {
    try {
      const forceScan = req.query.refresh === "true";
      const filterType = String(req.query.type || "ALL").toUpperCase();
      const websiteFilter = String(req.query.website || "ALL");

      const existingCount = await Deal.countDocuments();
      if (existingCount === 0 || forceScan) {
        await scanAllProductsForDeals({ seedIfMissing: seedInitialHistory });
      }

      const query = {};
      if (filterType === "DROPS") {
        query.dealType = { $in: ["SUDDEN_DROP", "LOWEST_PRICE", "GOOD_DEAL"] };
      } else if (filterType === "SUDDEN_DROP") {
        query.dealType = "SUDDEN_DROP";
      } else if (filterType === "LOWEST_PRICE") {
        query.dealType = "LOWEST_PRICE";
      } else if (filterType === "SUDDEN_HIKE") {
        query.dealType = "SUDDEN_HIKE";
      }

      if (websiteFilter === "Amazon" || websiteFilter === "Flipkart") {
        query.website = websiteFilter;
      }

      const deals = await Deal.find(query)
        .sort({ dealScore: -1, detectedAt: -1 })
        .limit(60)
        .lean();

      const summaryAgg = await Deal.aggregate([
        { $group: { _id: "$dealType", count: { $sum: 1 } } },
      ]);

      const counts = {
        total: 0,
        SUDDEN_DROP: 0,
        LOWEST_PRICE: 0,
        GOOD_DEAL: 0,
        SUDDEN_HIKE: 0,
      };
      for (const row of summaryAgg) {
        counts[row._id] = row.count;
        counts.total += row.count;
      }

      return res.json({
        success: true,
        total: deals.length,
        counts,
        deals,
      });
    } catch (error) {
      console.error("Deals API error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to load price graph deals.",
        error: error.message,
      });
    }
  });

  return router;
}

module.exports = createDealsRouter;

