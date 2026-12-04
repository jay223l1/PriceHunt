const PriceAlert = require("../models/PriceAlert");
const Product = require("../models/Product");
const { sendPriceAlertEmail } = require("./emailService");

/**
 * Trigger a single PriceAlert: send email to user's signup email and mark alert triggered.
 */
async function triggerAlertWithEmail(alertDoc, currentPrice) {
  const emailResult = await sendPriceAlertEmail({
    toEmail: alertDoc.userEmail,
    userName: alertDoc.userName,
    productTitle: alertDoc.productTitle,
    productUrl: alertDoc.productUrl,
    website: alertDoc.website,
    currentPrice,
    targetPrice: alertDoc.targetPrice,
    image: alertDoc.image,
  });

  alertDoc.isActive = false;
  alertDoc.lastCheckedPrice = currentPrice;
  alertDoc.triggeredPrice = currentPrice;
  alertDoc.triggeredAt = new Date();
  alertDoc.emailSent = Boolean(emailResult.sent);
  alertDoc.emailPreviewUrl = emailResult.previewUrl || null;
  await alertDoc.save();

  return emailResult;
}

/**
 * Evaluate all active alerts against a list of freshly scraped or fetched products.
 */
async function evaluatePriceAlerts(products) {
  if (!Array.isArray(products) || products.length === 0) return [];

  const urls = products.map((p) => p && p.url).filter(Boolean);
  if (urls.length === 0) return [];

  const activeAlerts = await PriceAlert.find({
    isActive: true,
    productUrl: { $in: urls },
  });

  if (activeAlerts.length === 0) return [];

  const priceByUrl = new Map();
  for (const p of products) {
    if (p && p.url && typeof p.price === "number" && p.price > 0) {
      priceByUrl.set(p.url, p.price);
    }
  }

  const triggeredResults = [];

  for (const alert of activeAlerts) {
    const latestPrice = priceByUrl.get(alert.productUrl);
    if (!latestPrice) continue;

    alert.lastCheckedPrice = latestPrice;

    if (latestPrice <= alert.targetPrice) {
      const emailRes = await triggerAlertWithEmail(alert, latestPrice);
      triggeredResults.push({
        alertId: alert._id,
        email: alert.userEmail,
        productTitle: alert.productTitle,
        latestPrice,
        targetPrice: alert.targetPrice,
        emailSent: emailRes.sent,
        previewUrl: emailRes.previewUrl,
      });
    } else {
      await alert.save();
    }
  }

  return triggeredResults;
}

/**
 * Background check: re-evaluates all active alerts against latest cached Product prices
 * and optionally performs a headless scrape if stale (> 30 mins).
 */
async function runBackgroundAlertSweep({ searchAmazon, searchFlipkart } = {}) {
  try {
    const activeAlerts = await PriceAlert.find({ isActive: true });
    if (activeAlerts.length === 0) return;

    const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000);

    for (const alert of activeAlerts) {
      try {
        // 1. Check latest Product record in DB
        const cachedProduct = await Product.findOne({ url: alert.productUrl })
          .sort({ lastUpdated: -1 })
          .lean();

        if (cachedProduct && cachedProduct.lastUpdated >= thirtyMinsAgo && cachedProduct.price > 0) {
          alert.lastCheckedPrice = cachedProduct.price;
          if (cachedProduct.price <= alert.targetPrice) {
            await triggerAlertWithEmail(alert, cachedProduct.price);
          } else {
            await alert.save();
          }
          continue;
        }

        // 2. Otherwise perform a quiet headless search for the product title to check current price
        const shortQuery = alert.productTitle.split(/\s+/).slice(0, 6).join(" ");
        let scraped = [];
        if (alert.website === "Amazon" && typeof searchAmazon === "function") {
          scraped = await searchAmazon(shortQuery, 10, { headless: true });
        } else if (alert.website === "Flipkart" && typeof searchFlipkart === "function") {
          scraped = await searchFlipkart(shortQuery, 10, { headless: true });
        }

        const matched = scraped.find((item) => item.url === alert.productUrl);
        if (matched && matched.price > 0) {
          alert.lastCheckedPrice = matched.price;
          if (matched.price <= alert.targetPrice) {
            await triggerAlertWithEmail(alert, matched.price);
          } else {
            await alert.save();
          }
        }
      } catch (innerErr) {
        console.warn(`[Alert Sweep] Skipped alert ${alert._id}:`, innerErr.message);
      }
    }
  } catch (err) {
    console.warn("[Alert Sweep] Background check notice:", err.message);
  }
}

module.exports = {
  triggerAlertWithEmail,
  evaluatePriceAlerts,
  runBackgroundAlertSweep,
};

