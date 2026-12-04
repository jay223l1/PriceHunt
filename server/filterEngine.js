// filterEngine.js - General Electronics Filtering & Multi-Store Comparison Engine

const STOP_WORDS = new Set([
  "for", "the", "with", "in", "and", "by", "on", "at", "to", "of", "a", "an", "all", "new"
]);

const BRAND_ALIASES = {
  apple: ["apple", "iphone", "macbook", "ipad", "airpods", "imac", "iwatch"],
  iphone: ["iphone", "apple"],
  macbook: ["macbook", "apple"],
  ipad: ["ipad", "apple"],
  airpods: ["airpods", "apple"],
  samsung: ["samsung", "galaxy"],
  galaxy: ["galaxy", "samsung"],
  sony: ["sony"],
  oneplus: ["oneplus"],
  redmi: ["redmi", "xiaomi"],
  xiaomi: ["xiaomi", "redmi"],
  google: ["google", "pixel"],
  pixel: ["pixel", "google"],
  dell: ["dell"],
  hp: ["hp", "hewlett"],
  lenovo: ["lenovo", "thinkpad", "legion", "ideapad"],
  asus: ["asus", "rog", "tuf", "zenbook"],
  acer: ["acer", "predator", "nitro", "aspire"],
  jbl: ["jbl"],
  boat: ["boat"],
  bose: ["bose"],
  sennheiser: ["sennheiser"],
  canon: ["canon"],
  nikon: ["nikon"],
  playstation: ["playstation", "ps5", "ps4", "sony"],
  xbox: ["xbox", "microsoft"],
  lg: ["lg"],
  motorola: ["motorola", "moto"],
  moto: ["moto", "motorola"],
  realme: ["realme"],
  vivo: ["vivo", "iqoo"],
  oppo: ["oppo"],
};

function cleanText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function getTokens(text) {
  return cleanText(text)
    .split(/\s+/)
    .filter((w) => w.length > 0 && !STOP_WORDS.has(w));
}

/**
 * Detects whether a product is an accessory, cover, tempered glass, or skin
 * rather than the actual electronic device.
 */
function isAccessory(title, query) {
  const queryLower = query.toLowerCase();
  const titleLower = title.toLowerCase();

  const isQueryForAccessory = /\b(case|cover|protector|guard|glass|skin|strap|stand|mount|cable|charger|adapter|earpad|cushion|pouch)\b/i.test(
    queryLower
  );
  if (isQueryForAccessory) return false;

  // 1) Accessory connector patterns: "X for [Device]" or "compatible with [Device]"
  if (
    /\b(case|cover|protector|guard|glass|skin|pouch|sleeve|strap|band|stand|mount|bracket|holder|earpads?|cushions?|cable|adapter|charger)\s+(for|compatible|suitable|designed\s+for)\b/i.test(
      titleLower
    )
  ) {
    return true;
  }

  // 2) Title begins with an accessory keyword
  if (
    /^(case|cover|back\s*cover|protector|screen\s*guard|tempered\s*glass|skin|pouch|sleeve|strap|band|stand|mount|bracket|holder|earpads?|cushions?|cable|charger|adapter)\b/i.test(
      titleLower
    )
  ) {
    return true;
  }

  // 3) Common standalone accessory descriptors
  if (
    /\b(back\s*cover|phone\s*case|flip\s*cover|silicone\s*cover|silicone\s*case|screen\s*protector|tempered\s*glass|screen\s*guard|lens\s*protector|camera\s*lens\s*protector|ear\s*cushions?|replacement\s*earpads?|dust\s*plug|anti-scratch\s*film)\b/i.test(
      titleLower
    )
  ) {
    return true;
  }

  return false;
}

/**
 * Validates if an electronic product matches user query intent with strict brand,
 * model number, and category enforcement (eliminating sponsored ad bleed-through).
 */
function isRelevantProduct(product, query) {
  if (!product || !product.title || !Number.isFinite(product.price) || product.price <= 0) {
    return false;
  }

  // 1. Reject accessories unless explicitly queried
  if (isAccessory(product.title, query)) {
    return false;
  }

  const titleClean = cleanText(product.title);
  const queryTokens = getTokens(query);

  if (queryTokens.length === 0) return true;

  // 2. Strict Brand / Core Product Line Verification
  // If the query mentions a brand or product line (e.g. "iphone", "sony", "samsung"),
  // the title MUST match that brand or an allowed alias.
  for (const token of queryTokens) {
    if (BRAND_ALIASES[token]) {
      const allowedAliases = BRAND_ALIASES[token];
      const hasBrand = allowedAliases.some((alias) => {
        const regex = new RegExp(`\\b${alias}\\b`, "i");
        return regex.test(titleClean);
      });
      if (!hasBrand) {
        return false; // Wrong brand (e.g., OnePlus or Redmi in an iPhone search)
      }
    }
  }

  // 3. Exact Model Number Verification (Standalone Whole Word)
  // Ensures "16" in "iPhone 16" does NOT match "16GB RAM" in "OnePlus 15R | 16GB RAM"
  const modelNumbers = queryTokens.filter((t) => /\d/.test(t));
  for (const num of modelNumbers) {
    const isSpec = /^\d+(gb|tb|mb|mp|hz|inch|cm|w|mah)$/i.test(num);
    if (!isSpec) {
      // Must match standalone word not followed by spec units
      const exactModelRegex = new RegExp(
        `\\b${num}\\b(?!\\s*(gb|tb|mb|mp|hz|inch|cm|w|mah))`,
        "i"
      );
      if (!exactModelRegex.test(titleClean)) {
        return false; // Wrong model (e.g., S23 when searching for S24)
      }
    }
  }

  // 4. Overlap Ratio Requirement
  let matched = 0;
  for (const token of queryTokens) {
    const tokenRegex = new RegExp(`\\b${token}\\b`, "i");
    if (tokenRegex.test(titleClean)) {
      matched++;
    }
  }

  return matched / queryTokens.length >= 0.7;
}

/**
 * Filters out extreme price outliers (e.g. ₹148 for an iPhone or MacBook)
 */
function filterPriceOutliers(products, query) {
  if (!products || products.length <= 1) return products || [];

  const queryClean = cleanText(query);
  const isHighValueDevice = /\b(iphone|macbook|galaxy\s*s|galaxy\s*z|ipad|laptop|television|smart\s*tv|oled|qled|playstation|ps5|xbox|camera|wh\s*1000|bose|pro\s*max)\b/i.test(
    queryClean
  );

  let filtered = products;
  if (isHighValueDevice) {
    filtered = filtered.filter((p) => p.price >= 2000);
  }

  if (filtered.length <= 1) return filtered;

  const sortedPrices = filtered.map((p) => p.price).sort((a, b) => a - b);
  const medianPrice = sortedPrices[Math.floor(sortedPrices.length / 2)];

  if (medianPrice >= 3000) {
    const minThreshold = Math.max(medianPrice * 0.2, 1000);
    filtered = filtered.filter((p) => p.price >= minThreshold);
  }

  return filtered;
}

/**
 * Extracts product identity based on Brand + Form Factor + Early Model Code
 */
function extractProductIdentity(title) {
  const tokens = getTokens(title);
  const brand = tokens[0] || "";
  const earlyTokens = tokens.slice(0, 7);

  const formFactor =
    earlyTokens.find((t) =>
      ["wh", "wf", "pro", "max", "plus", "ultra", "air", "mini", "tws", "oled", "qled"].includes(t)
    ) || "";

  const modelCode = earlyTokens.find((t) => /\d/.test(t)) || "";

  return { brand, formFactor, modelCode, earlyTokens };
}

/**
 * Calculates string similarity using Jaccard token overlap
 */
function calculateSimilarity(str1, str2) {
  const set1 = new Set(getTokens(str1));
  const set2 = new Set(getTokens(str2));
  if (set1.size === 0 || set2.size === 0) return 0;

  let intersection = 0;
  for (const token of set1) {
    if (set2.has(token)) intersection++;
  }
  const union = new Set([...set1, ...set2]).size;
  return intersection / union;
}

/**
 * Determines whether two product listings represent the same electronics product
 */
function isSameProduct(prodA, prodB) {
  const idA = extractProductIdentity(prodA.title);
  const idB = extractProductIdentity(prodB.title);

  if (
    idA.brand &&
    idA.brand === idB.brand &&
    idA.modelCode &&
    idA.modelCode === idB.modelCode &&
    idA.formFactor === idB.formFactor
  ) {
    return true;
  }

  const earlySim = calculateSimilarity(
    idA.earlyTokens.join(" "),
    idB.earlyTokens.join(" ")
  );
  return earlySim >= 0.6;
}

/**
 * Groups and matches products from Amazon and Flipkart into side-by-side comparisons
 */
function groupProducts(products) {
  const groups = [];

  for (const product of products) {
    let matchedGroup = null;

    for (const group of groups) {
      const hasDuplicateUrl = group.offers.some(
        (o) => o.website === product.website && o.url === product.url
      );
      if (hasDuplicateUrl) continue;

      if (isSameProduct(group, product)) {
        matchedGroup = group;
        break;
      }
    }

    const offer = {
      website: product.website,
      title: product.title,
      price: product.price,
      originalPrice: product.originalPrice || null,
      discount: product.discount || null,
      rating: product.rating || null,
      reviewsCount: product.reviewsCount || null,
      image: product.image || null,
      url: product.url,
      lastUpdated: product.lastUpdated || new Date(),
    };

    if (matchedGroup) {
      matchedGroup.offers.push(offer);
      if (!matchedGroup.image && product.image) {
        matchedGroup.image = product.image;
      }
    } else {
      groups.push({
        id: `prod_${groups.length + 1}`,
        title: product.title,
        image: product.image || null,
        offers: [offer],
      });
    }
  }

  return groups
    .map((group) => {
      group.offers.sort((a, b) => a.price - b.price);

      const lowestPrice = group.offers[0].price;
      const highestPrice = group.offers[group.offers.length - 1].price;
      const savings = highestPrice > lowestPrice ? highestPrice - lowestPrice : 0;
      const savingsPercent =
        savings > 0 && highestPrice > 0 ? Math.round((savings / highestPrice) * 100) : 0;

      const websites = [...new Set(group.offers.map((o) => o.website))];
      const isMultiStore = websites.length > 1;

      return {
        id: group.id,
        title: group.title,
        image: group.image,
        lowestPrice,
        highestPrice,
        savings,
        savingsPercent,
        cheapestStore: group.offers[0].website,
        isMultiStore,
        offerCount: group.offers.length,
        websites,
        cheapestOffer: group.offers[0],
        offers: group.offers,
      };
    })
    .sort((a, b) => {
      if (a.isMultiStore !== b.isMultiStore) {
        return a.isMultiStore ? -1 : 1;
      }
      return a.lowestPrice - b.lowestPrice;
    });
}

module.exports = {
  isRelevantProduct,
  filterPriceOutliers,
  groupProducts,
  cleanText,
  extractProductIdentity,
};
