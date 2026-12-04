const { chromium } = require("playwright");

const BASE = "https://www.amazon.in";

function toNumber(str) {
  if (!str) return null;
  const cleaned = String(str).replace(/[^\d.]/g, "").split(".")[0];
  const n = parseInt(cleaned, 10);
  return Number.isNaN(n) ? null : n;
}

async function searchAmazon(query, limit = 10, { headless = false } = {}) {
  const browser = await chromium.launch({
    headless,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-blink-features=AutomationControlled",
      "--disable-infobars",
    ],
  });

  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    locale: "en-IN",
    viewport: { width: 1366, height: 900 },
    extraHTTPHeaders: {
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
      "Accept-Language": "en-IN,en-US;q=0.9,en;q=0.8",
      "Sec-Ch-Ua": '"Chromium";v="124", "Google Chrome";v="124", "Not-A.Brand";v="99"',
      "Sec-Ch-Ua-Mobile": "?0",
      "Sec-Ch-Ua-Platform": '"Windows"',
    },
  });

  const page = await context.newPage();

  // Mask automation detection
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => undefined });
    Object.defineProperty(navigator, "languages", { get: () => ["en-IN", "en-US", "en"] });
  });

  try {
    const searchUrl = `${BASE}/s?k=${encodeURIComponent(query)}`;
    await page.goto(searchUrl, {
      waitUntil: "domcontentloaded",
      timeout: 35000,
    });

    // Check for Amazon captcha block
    const isCaptcha = await page
      .locator("form[action*='validateCaptcha'], input#captchacharacters")
      .count();
    if (isCaptcha > 0) {
      console.warn("[Amazon Scraper] Captcha encountered on query:", query);
      return [];
    }

    // Wait for product cards with relaxed selector
    try {
      await page.waitForSelector("div[data-asin]:not([data-asin=''])", {
        timeout: 15000,
      });
    } catch {
      const count = await page.locator("div[data-asin]").count();
      if (count === 0) return [];
    }

    const raw = await page.evaluate((max) => {
      // Find all cards with non-empty ASIN
      const cards = Array.from(
        document.querySelectorAll("div[data-asin]:not([data-asin=''])")
      );
      const items = [];
      const seenAsin = new Set();

      for (const card of cards) {
        const asin = card.getAttribute("data-asin");
        if (!asin || seenAsin.has(asin)) continue;

        const isSponsored = !!card.querySelector(
          ".puis-sponsored-label-text, .s-sponsored-label-info-icon"
        );
        const imgEl = card.querySelector("img.s-image");
        const brandEl = card.querySelector("h2");
        const brand = brandEl ? brandEl.innerText.trim() : "";

        // Find complete product title from product link, h2 or image alt
        let title = "";
        const dpLinks = Array.from(card.querySelectorAll('a[href*="/dp/"]'));
        for (const link of dpLinks) {
          const txt = (link.innerText || "").trim();
          if (
            txt &&
            txt.length > 8 &&
            !txt.startsWith("₹") &&
            !txt.includes("ratings") &&
            !txt.startsWith("(")
          ) {
            title = txt;
            break;
          }
        }

        if (!title && brandEl) {
          const h2Links = brandEl.querySelectorAll("a span, a");
          for (const l of h2Links) {
            const txt = (l.textContent || "").trim();
            if (txt && txt.length > 8) {
              title = txt;
              break;
            }
          }
        }

        if (!title && imgEl && imgEl.alt && imgEl.alt.length > 8) {
          title = imgEl.alt.trim();
        }

        if (!title && brand) {
          title = brand;
        } else if (brand && title && !title.toLowerCase().startsWith(brand.toLowerCase())) {
          title = `${brand} ${title}`;
        }

        // Clean up "Sponsored Ad - " noise
        title = title
          .replace(/\bSponsored\s*(Ad)?\s*[-:—]?\s*/gi, "")
          .replace(/\bSponsored\b/gi, "")
          .trim();

        // Price extraction (support .a-offscreen with fallback to .a-price-whole)
        const priceEl = card.querySelector(".a-price:not(.a-text-price) .a-offscreen");
        const originalPriceEl = card.querySelector(".a-price.a-text-price .a-offscreen");
        let priceStr = priceEl ? priceEl.textContent.trim() : null;
        if (!priceStr) {
          const whole = card.querySelector(".a-price-whole")?.textContent?.trim();
          if (whole) priceStr = `₹${whole}`;
        }

        const originalPriceStr = originalPriceEl ? originalPriceEl.textContent.trim() : null;

        // Rating
        let rating = null;
        const ratingEl =
          card.querySelector("i.a-icon-star-small span.a-icon-alt") ||
          card.querySelector("span.a-icon-alt") ||
          card.querySelector("[aria-label*='out of 5 stars']");
        if (ratingEl) {
          const match = (ratingEl.textContent || ratingEl.getAttribute("aria-label") || "").match(
            /([0-5](?:\.\d)?)\s*out of 5/i
          );
          if (match) rating = match[1];
        }

        // Reviews count
        let reviewsCount = null;
        const reviewsEl =
          card.querySelector("span[aria-label*='ratings']") ||
          card.querySelector("span.a-size-base.s-underline-text");
        if (reviewsEl) {
          const countMatch = (
            reviewsEl.getAttribute("aria-label") ||
            reviewsEl.textContent ||
            ""
          ).replace(/[^\d]/g, "");
          if (countMatch) reviewsCount = parseInt(countMatch, 10);
        }

        const image = imgEl ? (imgEl.getAttribute("src") || imgEl.currentSrc) : null;

        if (title && priceStr) {
          seenAsin.add(asin);
          items.push({
            asin,
            title,
            priceStr,
            originalPriceStr,
            rating,
            reviewsCount,
            image,
            isSponsored,
          });
        }

        // Scan up to 30 items so genuine products after sponsored ads are included
        if (items.length >= Math.max(max * 2, 25)) break;
      }
      return items;
    }, limit);

    const products = raw
      .map((item) => {
        const price = toNumber(item.priceStr);
        const originalPrice = toNumber(item.originalPriceStr);
        const discount =
          originalPrice && price && originalPrice > price
            ? `${Math.round(((originalPrice - price) / originalPrice) * 100)}% off`
            : null;

        return {
          title: item.title,
          price,
          originalPrice,
          discount,
          rating: item.rating ? parseFloat(item.rating) : null,
          reviewsCount: item.reviewsCount || null,
          image: item.image,
          url: `${BASE}/dp/${item.asin}`,
          website: "Amazon",
          isSponsored: item.isSponsored,
        };
      })
      .filter((p) => p.title && p.price && p.price > 0)
      .slice(0, limit);

    return products;
  } catch (err) {
    console.error("[Amazon Scraper] Error:", err.message);
    return [];
  } finally {
    await browser.close().catch(() => { });
  }
}

module.exports = { searchAmazon };
