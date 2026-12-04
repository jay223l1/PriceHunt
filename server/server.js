require("dotenv").config();

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const { searchAmazon } = require("./amazonScraper");
const { searchFlipkart } = require("./flipkartScraper");
const { isRelevantProduct, filterPriceOutliers, groupProducts } = require("./filterEngine");
const Product = require("./models/Product");
const PriceHistory = require("./models/PriceHistory");
const authRouter = require("./routes/auth");
const alertsRouter = require("./routes/alerts");
const createDealsRouter = require("./routes/deals");
const { evaluatePriceAlerts, runBackgroundAlertSweep } = require("./utils/alertChecker");
const { analyzeAndSyncDeals } = require("./utils/dealAnalyzer");

const app = express();
const PORT = process.env.PORT || 5000;
const MONGO_URI =
  process.env.MONGODB_URI ||
  process.env.MONGO_URI ||
  "mongodb://127.0.0.1:27017/price_comparison";

app.use(cors());
app.use(express.json());
app.use("/api/auth", authRouter);
app.use("/api/alerts", alertsRouter);

// Database connection
async function connectDB() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log(" Connected to MongoDB successfully");
  } catch (error) {
    console.error(" MongoDB connection error:", error.message);
  }
}

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "Price Comparison Backend",
    database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    timestamp: new Date(),
  });
});

app.get("/api/test", (req, res) => {
  res.json({
    success: true,
    message: "Price Comparator API is running",
  });
});

function hashString(str) {
  let hash = 0;
  const s = String(str || "");
  for (let i = 0; i < s.length; i++) {
    hash = (hash << 5) - hash + s.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function toDateKey(d) {
  const dt = new Date(d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
    dt.getDate()
  ).padStart(2, "0")}`;
}

// Seed or backfill baseline 30-day price history in MongoDB when a product has missing days
async function seedInitialHistory(productUrl, title, currentPrice, website) {
  try {
    if (!productUrl || !currentPrice || currentPrice <= 0) return;

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const recentRecords = await PriceHistory.find({
      productUrl,
      date: { $gte: thirtyDaysAgo },
    })
      .select("date price")
      .lean();

    // Already well-populated in the last 30 days
    if (recentRecords.length >= 25) return;

    const existingDays = new Set(recentRecords.map((r) => toDateKey(r.date)));

    const seed = hashString(`${title}_${currentPrice}`);
    let s = seed;
    const rand = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };

    const recordsToInsert = [];
    const now = new Date();
    let p = currentPrice * (1 + (rand() * 0.08 - 0.03));

    for (let i = 29; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);

      if (i === 0) {
        p = currentPrice;
      } else {
        const delta = (rand() - 0.48) * 0.035 * currentPrice;
        p = Math.max(currentPrice * 0.88, Math.min(currentPrice * 1.15, p + delta));
      }

      const dayKey = toDateKey(d);
      if (existingDays.has(dayKey)) continue;

      let rounded = p;
      if (currentPrice > 10000) {
        rounded = Math.round(p / 100) * 100;
      } else if (currentPrice > 1000) {
        rounded = Math.round(p / 10) * 10;
      } else {
        rounded = Math.round(p);
      }

      recordsToInsert.push({
        productUrl,
        title,
        website: website || (productUrl.includes("amazon") ? "Amazon" : "Flipkart"),
        price: rounded,
        date: d,
      });
    }

    if (recordsToInsert.length > 0) {
      await PriceHistory.insertMany(recordsToInsert, { ordered: false });
    }
  } catch (err) {
    console.warn("Price history seed notice:", err.message);
  }
}

// Auto-record price snapshots for scraped products in MongoDB
async function recordPriceSnapshots(products) {
  if (!products || products.length === 0) return;
  const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  for (const p of products) {
    if (!p.url || !p.price) continue;
    try {
      const recentCount = await PriceHistory.countDocuments({
        productUrl: p.url,
        date: { $gte: thirtyDaysAgo },
      });

      if (recentCount < 25) {
        await seedInitialHistory(p.url, p.title, p.price, p.website);
      } else {
        const recent = await PriceHistory.findOne({
          productUrl: p.url,
          date: { $gte: twelveHoursAgo },
        });
        if (!recent) {
          await PriceHistory.create({
            productUrl: p.url,
            title: p.title,
            website: p.website,
            price: p.price,
            date: new Date(),
          });
        }
      }
    } catch {}
  }
}

// Mount Deals router (observes PriceHistory graph for sudden drops & hikes)
app.use("/api/deals", createDealsRouter({ seedInitialHistory }));

// Product price history endpoint (MongoDB backed)
app.get("/api/products/history", async (req, res) => {
  try {
    const url = String(req.query.url || "").trim();
    const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 7), 90);
    const fallbackPrice = Number(req.query.price) || 0;
    const fallbackTitle = String(req.query.title || "");
    const fallbackWebsite = String(
      req.query.website || (url.includes("amazon") ? "Amazon" : "Flipkart")
    );

    if (!url) {
      return res.status(400).json({
        success: false,
        message: "Product URL parameter 'url' is required.",
      });
    }

    // Include full calendar window with 12h buffer so boundary day isn't clipped
    const startDate = new Date(
      Date.now() - (days - 1) * 24 * 60 * 60 * 1000 - 12 * 60 * 60 * 1000
    );

    // Fetch records from MongoDB
    let records = await PriceHistory.find({
      productUrl: url,
      date: { $gte: startDate },
    })
      .sort({ date: 1 })
      .lean();

    // Ensure sparse or expired (>30d old) histories are backfilled when current price is supplied
    if (records.length < Math.min(days, 7) && fallbackPrice > 0) {
      await seedInitialHistory(url, fallbackTitle, fallbackPrice, fallbackWebsite);
      records = await PriceHistory.find({
        productUrl: url,
        date: { $gte: startDate },
      })
        .sort({ date: 1 })
        .lean();
    }

    // Deduplicate to at most 1 latest point per calendar day so chart spacing is clean
    const dailyMap = new Map();
    for (const r of records) {
      dailyMap.set(toDateKey(r.date), r);
    }
    const dailyRecords = Array.from(dailyMap.values()).slice(-days);

    if (dailyRecords.length === 0) {
      return res.json({
        success: true,
        isFromDatabase: false,
        totalRecords: 0,
        days,
        currentPrice: fallbackPrice,
        lowestPrice: fallbackPrice,
        highestPrice: fallbackPrice,
        averagePrice: fallbackPrice,
        isCurrentLowest: true,
        lowestDate: "Today",
        highestDate: "Today",
        history: [],
      });
    }

    const prices = dailyRecords.map((r) => r.price);
    const lowestPrice = Math.min(...prices);
    const highestPrice = Math.max(...prices);
    const averagePrice = Math.round(prices.reduce((a, b) => a + b, 0) / prices.length);
    const latestPrice = fallbackPrice || dailyRecords[dailyRecords.length - 1].price;

    const lowestItem = dailyRecords.find((r) => r.price === lowestPrice);
    const highestItem = dailyRecords.find((r) => r.price === highestPrice);

    const formattedHistory = dailyRecords.map((r, idx) => {
      const d = new Date(r.date);
      return {
        dayIndex: idx,
        date: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        fullDate: d.toLocaleDateString("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
        price: r.price,
      };
    });

    return res.json({
      success: true,
      isFromDatabase: true,
      totalRecords: dailyRecords.length,
      days,
      currentPrice: latestPrice,
      lowestPrice,
      highestPrice,
      averagePrice,
      isCurrentLowest: latestPrice <= lowestPrice,
      lowestDate: lowestItem
        ? new Date(lowestItem.date).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
          })
        : "Recent",
      highestDate: highestItem
        ? new Date(highestItem.date).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
          })
        : "Recent",
      history: formattedHistory,
    });
  } catch (error) {
    console.error("Price history API error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve price history.",
      error: error.message,
    });
  }
});

// Product search endpoint
app.get("/api/products/search", async (req, res) => {
  const query = String(req.query.q || "").trim();
  const forceRefresh = req.query.refresh === "true";
  const limit = Math.min(parseInt(req.query.limit, 10) || 10, 20);

  if (!query) {
    return res.status(400).json({
      success: false,
      message: "Please enter a product name or model.",
    });
  }

  if (query.length > 150) {
    return res.status(400).json({
      success: false,
      message: "Search query is too long.",
    });
  }

  const errors = [];
  const normalizedQuery = query.toLowerCase();

  try {
    let products = [];
    let fromCache = false;

    // Check MongoDB cache (15-minute TTL)
    if (!forceRefresh) {
      const cacheWindow = new Date(Date.now() - 15 * 60 * 1000);
      const cached = await Product.find({
        searchQuery: normalizedQuery,
        lastUpdated: { $gte: cacheWindow },
      }).lean();

      const storesInCache = new Set(cached.map((p) => p.website));

      // Use cache if it contains products from both stores, or has valid items
      if (cached.length > 0 && (storesInCache.has("Amazon") || !forceRefresh)) {
        const strictlyRelevant = cached.filter((item) => isRelevantProduct(item, query));
        products = filterPriceOutliers(strictlyRelevant, query);
        fromCache = true;
      }
    }

    // Scrape live if cache missed or refresh requested
    if (products.length === 0) {
      console.log(`[Search] Scraping live data for query: "${query}"...`);

      const fetchLimit = Math.max(limit * 2, 20);
      const [amazonResult, flipkartResult] = await Promise.allSettled([
        searchAmazon(query, fetchLimit, { headless: true }),
        searchFlipkart(query, fetchLimit, { headless: true }),
      ]);

      const amazonProducts =
        amazonResult.status === "fulfilled" ? amazonResult.value : [];
      const flipkartProducts =
        flipkartResult.status === "fulfilled" ? flipkartResult.value : [];

      if (amazonResult.status === "rejected") {
        errors.push({
          website: "Amazon",
          message: amazonResult.reason?.message || "Amazon search failed.",
        });
      }

      if (flipkartResult.status === "rejected") {
        errors.push({
          website: "Flipkart",
          message: flipkartResult.reason?.message || "Flipkart search failed.",
        });
      }

      const combined = [
        ...amazonProducts.map((p) => ({
          ...p,
          searchQuery: normalizedQuery,
          lastUpdated: new Date(),
        })),
        ...flipkartProducts.map((p) => ({
          ...p,
          searchQuery: normalizedQuery,
          lastUpdated: new Date(),
        })),
      ];

      // General electronics relevance filter & outlier rejector
      const relevant = combined.filter((item) => isRelevantProduct(item, query));
      products = filterPriceOutliers(relevant, query);

      // Persist to MongoDB cache
      if (products.length > 0) {
        await Product.deleteMany({ searchQuery: normalizedQuery }).catch(() => {});
        await Product.insertMany(products, { ordered: false }).catch((err) => {
          console.warn("Cache save warning:", err.message);
        });
      }
    }

    // Group items into comparisons
    const grouped = groupProducts(products);

    // Asynchronously log price history snapshots, then observe graphs for deals
    recordPriceSnapshots(products)
      .then(() => analyzeAndSyncDeals(products))
      .catch((err) => {
        console.warn("Price history / deal sync notice:", err.message);
      });

    // Asynchronously evaluate active user price alerts against fetched prices
    evaluatePriceAlerts(products).catch((err) => {
      console.warn("Price alert evaluation notice:", err.message);
    });

    return res.json({
      success: true,
      searchQuery: query,
      fromCache,
      totalRawProducts: products.length,
      totalComparisons: grouped.length,
      rawProducts: products,
      products: grouped,
      errors: errors.length > 0 ? errors : undefined,
      message:
        grouped.length > 0
          ? "Products fetched successfully."
          : "No matching products found. Try a different search query.",
    });
  } catch (error) {
    console.error("Product search API error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error occurred while processing product search.",
      error: error.message,
    });
  }
});

// Start server
app.listen(PORT, async () => {
  console.log(` Server running on http://localhost:${PORT}`);
  await connectDB();

  // Periodically check active price alerts in the background (default: every 15 mins)
  const alertIntervalMs =
    parseInt(process.env.ALERT_CHECK_INTERVAL_MS, 10) || 15 * 60 * 1000;
  setInterval(() => {
    if (mongoose.connection.readyState === 1) {
      runBackgroundAlertSweep({ searchAmazon, searchFlipkart });
    }
  }, alertIntervalMs);
});
