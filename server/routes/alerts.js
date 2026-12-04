const express = require("express");
const User = require("../models/User");
const PriceAlert = require("../models/PriceAlert");
const Product = require("../models/Product");
const authenticateToken = require("../middleware/auth");
const { triggerAlertWithEmail } = require("../utils/alertChecker");
const { searchAmazon } = require("../amazonScraper");
const { searchFlipkart } = require("../flipkartScraper");

const router = express.Router();

// GET /api/alerts — Fetch alerts belonging to the authenticated user
router.get("/", authenticateToken, async (req, res) => {
  try {
    const filter = { userId: req.user.id };
    if (req.query.productUrl) {
      filter.productUrl = String(req.query.productUrl).trim();
    }

    const alerts = await PriceAlert.find(filter)
      .sort({ isActive: -1, createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      alerts,
    });
  } catch (error) {
    console.error("Fetch alerts error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load your price alerts.",
    });
  }
});

// POST /api/alerts — Create or update a price alert for the signed-in user
router.post("/", authenticateToken, async (req, res) => {
  try {
    const {
      productTitle,
      productUrl,
      website,
      image,
      currentPrice,
      targetPrice,
    } = req.body;

    if (!productTitle || !productUrl || !website) {
      return res.status(400).json({
        success: false,
        message: "Product title, URL, and store are required.",
      });
    }

    const parsedTarget = Number(targetPrice);
    const parsedCurrent = Number(currentPrice) || 0;

    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid target price greater than ₹0.",
      });
    }

    // Always resolve email from the signed-up user record in MongoDB
    const user = await User.findById(req.user.id).select("name email").lean();
    if (!user || !user.email) {
      return res.status(404).json({
        success: false,
        message: "User account not found. Please sign in again.",
      });
    }

    // Update existing active alert for the same product, or create a new one
    let alert = await PriceAlert.findOne({
      userId: req.user.id,
      productUrl: String(productUrl).trim(),
      isActive: true,
    });

    if (alert) {
      alert.targetPrice = Math.round(parsedTarget);
      alert.currentPriceWhenSet = parsedCurrent || alert.currentPriceWhenSet;
      alert.lastCheckedPrice = parsedCurrent || alert.lastCheckedPrice;
      alert.userEmail = user.email;
      alert.userName = user.name;
      await alert.save();
    } else {
      alert = new PriceAlert({
        userId: req.user.id,
        userEmail: user.email,
        userName: user.name,
        productTitle: String(productTitle).trim(),
        productUrl: String(productUrl).trim(),
        website,
        image: image || null,
        targetPrice: Math.round(parsedTarget),
        currentPriceWhenSet: parsedCurrent || Math.round(parsedTarget),
        lastCheckedPrice: parsedCurrent || null,
        isActive: true,
      });
      await alert.save();
    }

    // If current price has already reached or dropped below targetPrice, trigger email immediately
    let triggeredImmediately = false;
    let emailPreviewUrl = null;
    if (parsedCurrent > 0 && parsedCurrent <= alert.targetPrice) {
      const emailRes = await triggerAlertWithEmail(alert, parsedCurrent);
      triggeredImmediately = true;
      emailPreviewUrl = emailRes.previewUrl || null;
    }

    return res.status(201).json({
      success: true,
      triggeredImmediately,
      emailPreviewUrl,
      alert,
      message: triggeredImmediately
        ? `Target price already reached! Email alert sent to ${user.email}.`
        : `Price alert active! We will email ${user.email} when price hits ₹${alert.targetPrice.toLocaleString("en-IN")} or lower.`,
    });
  } catch (error) {
    console.error("Create alert error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to save price alert.",
    });
  }
});

// POST /api/alerts/:id/check — Immediately check live price for a specific alert
router.post("/:id/check", authenticateToken, async (req, res) => {
  try {
    const alert = await PriceAlert.findOne({
      _id: req.params.id,
      userId: req.user.id,
    });

    if (!alert) {
      return res.status(404).json({
        success: false,
        message: "Price alert not found.",
      });
    }

    let latestPrice = null;
    const shortQuery = alert.productTitle.split(/\s+/).slice(0, 6).join(" ");

    if (alert.website === "Amazon") {
      const results = await searchAmazon(shortQuery, 10, { headless: true });
      const match = results.find((p) => p.url === alert.productUrl);
      if (match) latestPrice = match.price;
    } else if (alert.website === "Flipkart") {
      const results = await searchFlipkart(shortQuery, 10, { headless: true });
      const match = results.find((p) => p.url === alert.productUrl);
      if (match) latestPrice = match.price;
    }

    if (!latestPrice) {
      const cached = await Product.findOne({ url: alert.productUrl })
        .sort({ lastUpdated: -1 })
        .lean();
      if (cached) latestPrice = cached.price;
    }

    if (!latestPrice) {
      return res.json({
        success: true,
        triggered: false,
        alert,
        message: "Could not verify live listing price right now. Alert remains active.",
      });
    }

    alert.lastCheckedPrice = latestPrice;

    if (latestPrice <= alert.targetPrice) {
      const emailRes = await triggerAlertWithEmail(alert, latestPrice);
      return res.json({
        success: true,
        triggered: true,
        latestPrice,
        emailPreviewUrl: emailRes.previewUrl || null,
        alert,
        message: `Price is ₹${latestPrice.toLocaleString("en-IN")}! Alert email sent to ${alert.userEmail}.`,
      });
    }

    await alert.save();
    return res.json({
      success: true,
      triggered: false,
      latestPrice,
      alert,
      message: `Current price is ₹${latestPrice.toLocaleString("en-IN")} (still above your ₹${alert.targetPrice.toLocaleString("en-IN")} target).`,
    });
  } catch (error) {
    console.error("Check alert error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to check live price.",
    });
  }
});

// DELETE /api/alerts/:id — Cancel/remove an alert
router.delete("/:id", authenticateToken, async (req, res) => {
  try {
    const deleted = await PriceAlert.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id,
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Price alert not found.",
      });
    }

    return res.json({
      success: true,
      message: "Price alert removed.",
    });
  } catch (error) {
    console.error("Delete alert error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to remove price alert.",
    });
  }
});

module.exports = router;

