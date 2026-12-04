const PriceHistory = require("../models/PriceHistory");
const Product = require("../models/Product");
const Deal = require("../models/Deal");

function toDateKey(d) {
  const dt = new Date(d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
    dt.getDate()
  ).padStart(2, "0")}`;
}

/**
 * Analyze a product's 30-day PriceHistory curve to detect sudden drops, 30-day lows,
 * below-average deals, or sudden price hikes.
 */
function classifyGraphSignal(dailyRecords, fallbackProduct) {
  if (!Array.isArray(dailyRecords) || dailyRecords.length < 2) return null;

  const prices = dailyRecords.map((r) => r.price).filter((p) => Number.isFinite(p) && p > 0);
  if (prices.length < 2) return null;

  const currentPrice = fallbackProduct?.price || prices[prices.length - 1];
  const previousPrice = prices[prices.length - 2];

  const priorPrices = prices.slice(0, -1);
  const recent7Prices = priorPrices.slice(-7);
  const recent7Avg =
    recent7Prices.reduce((a, b) => a + b, 0) / recent7Prices.length;

  const averagePrice = Math.round(
    prices.reduce((a, b) => a + b, 0) / prices.length
  );
  const lowestPrice = Math.min(...prices, currentPrice);
  const highestPrice = Math.max(...prices, currentPrice);

  const changeFromPrevPct = Number(
    (((currentPrice - previousPrice) / previousPrice) * 100).toFixed(1)
  );
  const diffFromAvgPct = Number(
    (((currentPrice - averagePrice) / averagePrice) * 100).toFixed(1)
  );
  const changeFromRecent7Pct = Number(
    (((currentPrice - recent7Avg) / recent7Avg) * 100).toFixed(1)
  );

  let dealType = null;
  let signalLabel = null;
  let dealScore = 0;

  if (changeFromPrevPct <= -3.0 || changeFromRecent7Pct <= -4.0) {
    dealType = "SUDDEN_DROP";
    signalLabel = "Sudden Drop";
    dealScore = 100 + Math.abs(Math.min(changeFromPrevPct, changeFromRecent7Pct)) * 3 + Math.max(0, -diffFromAvgPct);
  } else if (currentPrice <= lowestPrice * 1.005 && diffFromAvgPct <= -2.0) {
    dealType = "LOWEST_PRICE";
    signalLabel = "30-Day Lowest";
    dealScore = 85 + Math.abs(diffFromAvgPct) * 2.5;
  } else if (diffFromAvgPct <= -3.5) {
    dealType = "GOOD_DEAL";
    signalLabel = "Good Deal";
    dealScore = 65 + Math.abs(diffFromAvgPct) * 2;
  } else if (
    changeFromPrevPct >= 3.5 ||
    (changeFromRecent7Pct >= 4.5 && diffFromAvgPct >= 2.5)
  ) {
    dealType = "SUDDEN_HIKE";
    signalLabel = "Sudden Hike";
    dealScore = 20 + Math.max(changeFromPrevPct, changeFromRecent7Pct);
  } else {
    return null;
  }

  const sparkline = dailyRecords.slice(-14).map((r) => ({
    date: new Date(r.date).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    }),
    price: r.price,
  }));

  const savingsVsAvg = Math.round(averagePrice - currentPrice);

  return {
    productUrl: fallbackProduct.url,
    title: fallbackProduct.title,
    website: fallbackProduct.website,
    image: fallbackProduct.image || null,
    rating: fallbackProduct.rating || null,
    reviewsCount: fallbackProduct.reviewsCount || null,
    originalPrice: fallbackProduct.originalPrice || null,
    discount: fallbackProduct.discount || null,
    currentPrice,
    previousPrice,
    averagePrice,
    lowestPrice,
    highestPrice,
    dealType,
    signalLabel,
    changeFromPrevPct,
    diffFromAvgPct,
    savingsVsAvg,
    dealScore: Math.round(dealScore * 10) / 10,
    sparkline,
    detectedAt: new Date(),
  };
}

/**
 * Observe PriceHistory graphs for a batch of products and sync qualifying deals into MongoDB.
 */
async function analyzeAndSyncDeals(products, { seedIfMissing } = {}) {
  if (!Array.isArray(products) || products.length === 0) return [];

  const uniqueMap = new Map();
  for (const p of products) {
    if (p && p.url && p.price > 0 && p.title && !uniqueMap.has(p.url)) {
      uniqueMap.set(p.url, p);
    }
  }
  const uniqueProducts = Array.from(uniqueMap.values());
  if (uniqueProducts.length === 0) return [];

  const urls = uniqueProducts.map((p) => p.url);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  if (typeof seedIfMissing === "function") {
    for (const p of uniqueProducts) {
      await seedIfMissing(p.url, p.title, p.price, p.website);
    }
  }

  const allHistory = await PriceHistory.find({
    productUrl: { $in: urls },
    date: { $gte: thirtyDaysAgo },
  })
    .sort({ date: 1 })
    .lean();

  const historyByUrl = new Map();
  for (const h of allHistory) {
    if (!historyByUrl.has(h.productUrl)) {
      historyByUrl.set(h.productUrl, new Map());
    }
    historyByUrl.get(h.productUrl).set(toDateKey(h.date), h);
  }

  const bulkOps = [];
  const detectedDeals = [];

  for (const prod of uniqueProducts) {
    const dayMap = historyByUrl.get(prod.url);
    if (!dayMap || dayMap.size < 2) continue;

    const dailyRecords = Array.from(dayMap.values());
    const dealDoc = classifyGraphSignal(dailyRecords, prod);

    if (dealDoc) {
      detectedDeals.push(dealDoc);
      bulkOps.push({
        updateOne: {
          filter: { productUrl: dealDoc.productUrl },
          update: { $set: dealDoc },
          upsert: true,
        },
      });
    } else {
      bulkOps.push({
        deleteOne: {
          filter: { productUrl: prod.url },
        },
      });
    }
  }

  if (bulkOps.length > 0) {
    await Deal.bulkWrite(bulkOps, { ordered: false }).catch((err) => {
      console.warn("[Deal Analyzer] Bulk write notice:", err.message);
    });
  }

  return detectedDeals;
}

/**
 * Scan all tracked products in the Product collection and refresh the Deals collection.
 */
async function scanAllProductsForDeals({ seedIfMissing } = {}) {
  const allProducts = await Product.find({})
    .sort({ lastUpdated: -1 })
    .lean();

  return await analyzeAndSyncDeals(allProducts, { seedIfMissing });
}

module.exports = {
  classifyGraphSignal,
  analyzeAndSyncDeals,
  scanAllProductsForDeals,
};

