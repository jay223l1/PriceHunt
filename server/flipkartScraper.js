const { chromium } = require("playwright");

const BASE = "https://www.flipkart.com";

function cleanUrl(href, pid) {
  try {
    const url = new URL(href, BASE);
    const resolvedPid = pid || url.searchParams.get("pid");
    if (resolvedPid) {
      return `${url.origin}${url.pathname}?pid=${resolvedPid}`;
    }
    return `${url.origin}${url.pathname}`;
  } catch {
    return href ? `${BASE}${href}` : "";
  }
}

function toNumber(str) {
  if (!str) return null;
  const cleaned = String(str).replace(/[^\d.]/g, "").split(".")[0];
  const n = parseInt(cleaned, 10);
  return Number.isNaN(n) ? null : n;
}

async function searchFlipkart(query, limit = 10, { headless = false } = {}) {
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

  try {
    const searchUrl = `${BASE}/search?q=${encodeURIComponent(query)}`;
    await page.goto(searchUrl, {
      waitUntil: "domcontentloaded",
      timeout: 35000,
    });

    // Dismiss any modal popup
    try {
      const closeBtn = page.locator("button:has-text('✕'), span[role='button']:has-text('✕')").first();
      if ((await closeBtn.count()) > 0) {
        await closeBtn.click({ timeout: 2000 });
      }
    } catch { }

    // Wait for card containers
    try {
      await page.waitForSelector("div[data-id], a[href*='/p/'][href*='pid=']", {
        timeout: 12000,
      });
    } catch {
      const count = await page.locator("div[data-id]").count();
      if (count === 0) return [];
    }

    const raw = await page.evaluate((max) => {
      const cards = Array.from(document.querySelectorAll("div[data-id]"));
      const items = [];
      const seenPid = new Set();

      for (const card of cards) {
        const pid = card.getAttribute("data-id");
        if (!pid || seenPid.has(pid)) continue;

        const imgEl = card.querySelector("img[src*='rukminim'], img[src*='flixcart'], img");
        const linkEl = card.querySelector("a[href*='/p/']") || card.querySelector("a");

        // Title: Image alt contains the full un-truncated product title on Flipkart
        let title = "";
        if (imgEl && imgEl.alt && imgEl.alt.length > 5) {
          title = imgEl.alt.trim();
        } else if (linkEl && linkEl.getAttribute("title")) {
          title = linkEl.getAttribute("title").trim();
        } else {
          const titleCandidate = card.querySelector(".KzDlHZ, .wjcEIp, ._4rR01T, .s1Q9rs");
          if (titleCandidate) title = titleCandidate.textContent.trim();
        }

        // Leaf node parsing for reliable price and rating extraction
        const leafNodes = Array.from(card.querySelectorAll("*"))
          .filter((n) => n.children.length === 0 && n.textContent && n.textContent.trim().length > 0)
          .map((n) => n.textContent.trim());

        const priceTexts = leafNodes.filter((txt) => /^₹\s?[\d,]+$/.test(txt));
        const priceStr = priceTexts[0] || null;
        const originalPriceStr = priceTexts[1] || null;

        const discountText = leafNodes.find((txt) => /^\d+%\s*off$/i.test(txt)) || null;

        // Rating: Look for pattern e.g. "4.5" or "4.5 ★"
        let rating = null;
        for (const txt of leafNodes) {
          if (/^[1-5](\.\d)?\s*[★⭐]?$/.test(txt)) {
            rating = txt.replace(/[^\d.]/g, "");
            break;
          }
        }

        // Reviews / ratings count
        let reviewsCount = null;
        const countTxt = leafNodes.find((txt) => /^\(?[\d,]+\)?$/.test(txt) && !txt.startsWith("₹"));
        if (countTxt) {
          const num = parseInt(countTxt.replace(/[^\d]/g, ""), 10);
          if (!Number.isNaN(num) && num > 0) reviewsCount = num;
        }

        const image = imgEl ? (imgEl.getAttribute("src") || imgEl.src) : null;
        const href = linkEl ? linkEl.getAttribute("href") : "";

        if (title && priceStr && href) {
          seenPid.add(pid);
          items.push({
            pid,
            title,
            priceStr,
            originalPriceStr,
            discount: discountText,
            rating,
            reviewsCount,
            image,
            href,
          });
        }

        if (items.length >= max * 2) break;
      }

      return items;
    }, limit);

    const products = raw
      .map((item) => {
        const price = toNumber(item.priceStr);
        const originalPrice = toNumber(item.originalPriceStr);

        return {
          title: item.title,
          price,
          originalPrice,
          discount:
            item.discount ||
            (originalPrice && price && originalPrice > price
              ? `${Math.round(((originalPrice - price) / originalPrice) * 100)}% off`
              : null),
          rating: item.rating ? parseFloat(item.rating) : null,
          reviewsCount: item.reviewsCount || null,
          image: item.image,
          url: cleanUrl(item.href, item.pid),
          website: "Flipkart",
        };
      })
      .filter((p) => p.title && p.price && p.price > 0)
      .slice(0, limit);

    return products;
  } catch (err) {
    console.error("[Flipkart Scraper] Error:", err.message);
    return [];
  } finally {
    await browser.close().catch(() => { });
  }
}

module.exports = { searchFlipkart, cleanUrl };
