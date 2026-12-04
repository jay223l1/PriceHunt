/**
 * Specification Extraction & Exact Matching Engine
 * Strictly matches products across stores by:
 * - Laptops: Brand, Series (TUF, Victus, LOQ, etc.), CPU (i7, i5, Ryzen 7), CPU Gen (13th Gen), GPU (RTX 4050, etc.), VRAM (6GB), RAM (16GB), Storage (512GB)
 * - Phones: Brand, Series Number (17, 16, 24), Variant (Standard, Pro, Pro Max, Plus, Ultra), Storage Tier (128GB, 256GB, 512GB, 1TB, 2TB), RAM Tier
 * - Headphones: Series (1000XM5 vs 1000XM4), Form Factor (Over-Ear vs Earbuds/TWS), Generation (AirPods Pro 2 vs 1)
 */

export function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[\u2018\u2019\u201C\u201D]/g, "'")
    .replace(/[^\w\s\.\+\-\/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function extractProductSpecs(title) {
  const clean = normalizeText(title)

  // 1. Detect device category
  const isLaptop =
    /\b(laptop|gaming laptop|notebook|macbook|ultrabook|chromebook)\b/i.test(clean) ||
    /\b(rtx\s*\d{4}|gtx\s*\d{4}|intel core|core\s*i[3579]|ryzen\s*[3579]|geforce)\b/i.test(clean) ||
    /\b(tuf|victus|loq|nitro|legion|omen|predator|ideapad|thinkpad|vivobook|zenbook|inspiron|pavilion|katana|cyborg|bravo)\b/i.test(clean)

  // 2. Brand Detection
  let brand = ''
  if (/\b(asus|rog|tuf)\b/i.test(clean)) brand = 'asus'
  else if (/\b(lenovo|loq|legion|ideapad|thinkpad)\b/i.test(clean)) brand = 'lenovo'
  else if (/\b(hp|victus|omen|pavilion)\b/i.test(clean)) brand = 'hp'
  else if (/\b(acer|nitro|predator|aspire|swift)\b/i.test(clean)) brand = 'acer'
  else if (/\b(dell|alienware|inspiron|xps)\b/i.test(clean)) brand = 'dell'
  else if (/\b(apple|iphone|ipad|macbook|airpods)\b/i.test(clean)) brand = 'apple'
  else if (/\b(samsung|galaxy)\b/i.test(clean)) brand = 'samsung'
  else if (/\b(sony)\b/i.test(clean)) brand = 'sony'
  else if (/\b(oneplus)\b/i.test(clean)) brand = 'oneplus'
  else if (/\b(xiaomi|redmi|mi|poco)\b/i.test(clean)) brand = 'xiaomi'
  else if (/\b(google|pixel)\b/i.test(clean)) brand = 'google'
  else if (/\b(bose)\b/i.test(clean)) brand = 'bose'
  else if (/\b(boat)\b/i.test(clean)) brand = 'boat'
  else if (/\b(jbl)\b/i.test(clean)) brand = 'jbl'
  else if (/\b(realme)\b/i.test(clean)) brand = 'realme'
  else if (/\b(msi|katana|bravo|cyborg|thin)\b/i.test(clean)) brand = 'msi'
  else {
    brand = clean.split(' ')[0] || ''
  }

  // 3. Laptop Specific Properties (CPU, CPU Gen, GPU, VRAM, Series)
  let laptopSeries = null
  let cpu = null
  let cpuGen = null
  let gpu = null
  let vram = null

  if (isLaptop) {
    // Laptop Series
    if (/\btuf\b/i.test(clean)) laptopSeries = 'tuf'
    else if (/\bvictus\b/i.test(clean)) laptopSeries = 'victus'
    else if (/\bloq\b/i.test(clean)) laptopSeries = 'loq'
    else if (/\bnitro\b/i.test(clean)) laptopSeries = 'nitro'
    else if (/\blegion\b/i.test(clean)) laptopSeries = 'legion'
    else if (/\brog\b/i.test(clean)) laptopSeries = 'rog'
    else if (/\bomen\b/i.test(clean)) laptopSeries = 'omen'
    else if (/\bpredator\b/i.test(clean)) laptopSeries = 'predator'
    else if (/\bmacbook\s*air\b/i.test(clean)) laptopSeries = 'macbook air'
    else if (/\bmacbook\s*pro\b/i.test(clean)) laptopSeries = 'macbook pro'
    else if (/\bideapad\b/i.test(clean)) laptopSeries = 'ideapad'
    else if (/\bthinkpad\b/i.test(clean)) laptopSeries = 'thinkpad'
    else if (/\bpavilion\b/i.test(clean)) laptopSeries = 'pavilion'
    else if (/\bvivobook\b/i.test(clean)) laptopSeries = 'vivobook'
    else if (/\bzenbook\b/i.test(clean)) laptopSeries = 'zenbook'
    else if (/\bkatana\b/i.test(clean)) laptopSeries = 'katana'
    else if (/\bcyborg\b/i.test(clean)) laptopSeries = 'cyborg'
    else if (/\bbravo\b/i.test(clean)) laptopSeries = 'bravo'

    // CPU Processor
    const intelMatch =
      clean.match(/\b(i[3579])(?:[-\s]?(\d{2,5}[a-z]{0,2}))?\b/i) ||
      clean.match(/\bcore\s*(i[3579])\b/i)
    if (intelMatch) {
      cpu = intelMatch[1].toLowerCase()
      const modelNum = intelMatch[2]
      if (modelNum) {
        if (modelNum.startsWith('14')) cpuGen = '14th gen'
        else if (modelNum.startsWith('13')) cpuGen = '13th gen'
        else if (modelNum.startsWith('12')) cpuGen = '12th gen'
        else if (modelNum.startsWith('11')) cpuGen = '11th gen'
      }
    }

    const ultraMatch = clean.match(/\bultra\s*([579])\b/i)
    if (ultraMatch) {
      cpu = `ultra ${ultraMatch[1]}`.toLowerCase()
    }

    const ryzenMatch = clean.match(/\bryzen\s*([3579])\b/i)
    if (ryzenMatch) {
      cpu = `ryzen ${ryzenMatch[1]}`.toLowerCase()
      const ryzenGenMatch = clean.match(/\bryzen\s*[3579]\s*(\d)\d{3}[a-z]{0,2}\b/i)
      if (ryzenGenMatch) {
        cpuGen = `${ryzenGenMatch[1]}000 series`
      }
    }

    if (!cpuGen) {
      const explicitGen = clean.match(/\b(1[1-4]|7|8)\s*th\s*gen\b/i)
      if (explicitGen) {
        cpuGen = `${explicitGen[1]}th gen`
      }
    }

    // Dedicated GPU
    const rtxMatch = clean.match(/\b(rtx\s*(?:40[5-9]0|30[5-9]0|2050))\b/i)
    if (rtxMatch) {
      gpu = rtxMatch[1].replace(/\s+/g, ' ').toLowerCase()
    } else {
      const gtxMatch = clean.match(/\b(gtx\s*1650)\b/i)
      if (gtxMatch) gpu = gtxMatch[1].replace(/\s+/g, ' ').toLowerCase()
      else if (/\biris\s*xe\b/i.test(clean)) gpu = 'iris xe'
      else if (/\bradeon\b/i.test(clean)) gpu = 'radeon'
    }

    // VRAM
    const vramMatch =
      clean.match(/\b([468]|12|16)\s*gb\s*(?:graphics|gpu|vram|gddr\d?)\b/i) ||
      clean.match(/\b([468]|12|16)\s*gb\s*(?:rtx|gtx)\b/i)
    if (vramMatch) {
      vram = `${vramMatch[1]}gb`
    }
  }

  // 4. RAM & Storage Extraction (Applies to both Laptops and Phones)
  let ram = null
  let storage = null

  // Dual combo pattern: (16 GB/512 GB SSD...) or 16GB RAM/512GB SSD or 16GB+512GB or 8gb/256gb or 16GB 512GB
  const dualMatch = clean.match(/\b(\d+)\s*gb\s*[\/\+\,\s\-]\s*(\d+)\s*(gb|tb)\b/i)
  if (dualMatch) {
    ram = `${dualMatch[1]}gb`.toLowerCase()
    storage = `${dualMatch[2]}${dualMatch[3]}`.toLowerCase()
  }

  if (!ram) {
    const ramExplicit = clean.match(/\b(\d+)\s*gb\s*(?:ram|ddr[45]|unified\s*memory)\b/i)
    if (ramExplicit) ram = `${ramExplicit[1]}gb`.toLowerCase()
  }

  if (!storage) {
    const tbMatch = clean.match(/\b([1-4])\s*tb\b/i)
    if (tbMatch) {
      storage = `${tbMatch[1]}tb`
    } else {
      const gbMatches = [...clean.matchAll(/\b(32|64|128|256|512)\s*gb\b/gi)]
      if (gbMatches.length > 0) {
        // Last GB mention is almost universally internal ROM/storage
        storage = gbMatches[gbMatches.length - 1][0].replace(/\s+/g, '').toLowerCase()
      }
    }
  }

  // 5. Phone Model Variant (Skip for laptops)
  let variant = 'standard'
  if (!isLaptop) {
    if (/\bpro\s*max\b/i.test(clean)) variant = 'pro max'
    else if (/\bpro\b/i.test(clean)) variant = 'pro'
    else if (/\bplus\b/i.test(clean)) variant = 'plus'
    else if (/\bultra\b/i.test(clean)) variant = 'ultra'
    else if (/\bmini\b/i.test(clean)) variant = 'mini'
    else if (/\bair\b/i.test(clean)) variant = 'air'
    else if (/\bfe\b/i.test(clean)) variant = 'fe'
    else if (/\bneo\b/i.test(clean)) variant = 'neo'
    else if (/\bse\b/i.test(clean)) variant = 'se'
    else if (/\blite\b/i.test(clean)) variant = 'lite'
    else if (/\bmax\b/i.test(clean)) variant = 'max'
  }

  // 6. Audio Form Factor
  let audioType = null
  if (!isLaptop) {
    if (/\b(wh\b|over\s*ear|around\s*ear|headphone|headphones)/i.test(clean)) {
      audioType = 'over-ear'
    } else if (/\b(wf\b|in\s*ear|earbud|earbuds|tws|airpods\b|buds\b)/i.test(clean)) {
      if (variant === 'max' && brand === 'apple') {
        audioType = 'over-ear'
      } else {
        audioType = 'earbuds'
      }
    }
  }

  // 7. Audio Generation
  let generation = null
  if (!isLaptop) {
    const genMatch =
      clean.match(/\b([1-5])(?:st|nd|rd|th)?\s*(?:gen|generation)\b/i) ||
      clean.match(/\bgen\s*([1-5])\b/i) ||
      clean.match(/\bairpods\s*([1-4])\b/i)
    if (genMatch) {
      generation = `gen${genMatch[1]}`
    }
  }

  // 8. Apple Chip
  const appleChip = clean.match(/\b(m[1-4])\s*(?:pro|max)?\b/i)
  const chip = appleChip ? appleChip[1].toLowerCase() : null

  // 9. Phone Model Code (Skip for laptops to prevent conflicting random specs)
  let modelCode = null
  if (!isLaptop) {
    const sonyHeadphone = clean.match(/(?:wh|wf)\s*[-]?\s*(1000xm[345])/i)
    if (sonyHeadphone) {
      modelCode = sonyHeadphone[1].toLowerCase()
    }

    const boseHeadphone =
      clean.match(/quietcomfort\s*(45|35|ultra)/i) || clean.match(/qc\s*(45|35)/i)
    if (boseHeadphone) {
      modelCode = `qc${boseHeadphone[1]}`.toLowerCase()
    }

    if (!modelCode) {
      const phoneSeries =
        clean.match(/\b(?:iphone|galaxy\s*s|oneplus|pixel|nord|turbo)\s*([0-9]{1,3}[a-z]?)\b/i) ||
        clean.match(/\b(1[1-7]|[2-9][0-9])\b/)
      if (phoneSeries) {
        modelCode = phoneSeries[1].toLowerCase()
      }
    }

    if (!modelCode) {
      const modelToken = clean
        .split(/\s+/)
        .find(
          (w) =>
            /\d/.test(w) && !/^\d+(gb|tb|mb|mah|w|hz|cm|k|fps|g)$/.test(w)
        )
      if (modelToken) {
        modelCode = modelToken.replace(/[^a-z0-9]/g, '')
      }
    }
  }

  // 10. Screen Size
  let screenSize = null
  const screenMatch = clean.match(/\b(1[3-7](?:\.[0-9])?|[3-8][0-9])\s*(?:inch|in|\")/i)
  if (screenMatch) {
    screenSize = Math.round(parseFloat(screenMatch[1]))
  }

  return {
    isLaptop,
    brand,
    laptopSeries,
    cpu,
    cpuGen,
    gpu,
    vram,
    modelCode,
    variant,
    storage,
    ram,
    chip,
    audioType,
    generation,
    screenSize,
  }
}

/**
 * Returns true only if both titles represent the exact same model and specifications.
 */
export function isExactSameSpec(titleA, titleB) {
  const specsA = extractProductSpecs(titleA)
  const specsB = extractProductSpecs(titleB)

  // 1. Brand Check
  if (specsA.brand !== specsB.brand) {
    const isAppleA = specsA.brand === 'apple' || specsA.brand === 'iphone'
    const isAppleB = specsB.brand === 'apple' || specsB.brand === 'iphone'
    if (!(isAppleA && isAppleB)) return false
  }

  // 2. LAPTOP SPECIFIC EXACT MATCHING
  if (specsA.isLaptop || specsB.isLaptop) {
    // Both items must be laptops
    if (specsA.isLaptop !== specsB.isLaptop) return false

    // Laptop line / series (TUF vs LOQ vs Victus vs Nitro)
    if (
      specsA.laptopSeries &&
      specsB.laptopSeries &&
      specsA.laptopSeries !== specsB.laptopSeries
    ) {
      return false
    }

    // CPU processor (i7 vs i5 vs i9 vs Ryzen 7)
    if (specsA.cpu && specsB.cpu && specsA.cpu !== specsB.cpu) {
      return false
    }

    // CPU generation (13th gen vs 12th gen)
    if (specsA.cpuGen && specsB.cpuGen && specsA.cpuGen !== specsB.cpuGen) {
      return false
    }

    // Dedicated GPU (RTX 4050 vs RTX 3050 vs RTX 4060)
    if (specsA.gpu && specsB.gpu && specsA.gpu !== specsB.gpu) {
      return false
    }

    // GPU VRAM (6GB vs 4GB)
    if (specsA.vram && specsB.vram && specsA.vram !== specsB.vram) {
      return false
    }

    // RAM (16GB vs 8GB vs 32GB)
    if (specsA.ram && specsB.ram && specsA.ram !== specsB.ram) {
      return false
    }

    // Storage / SSD (512GB vs 1TB)
    if (specsA.storage && specsB.storage && specsA.storage !== specsB.storage) {
      return false
    }

    // Apple Chip (M2 vs M3)
    if (specsA.chip && specsB.chip && specsA.chip !== specsB.chip) {
      return false
    }

    return true
  }

  // 3. NON-LAPTOP (Phones, Audio, TVs) MATCHING
  if (specsA.modelCode && specsB.modelCode && specsA.modelCode !== specsB.modelCode) {
    return false
  }

  if (specsA.variant !== specsB.variant) {
    return false
  }

  if (specsA.audioType && specsB.audioType && specsA.audioType !== specsB.audioType) {
    return false
  }

  if (specsA.generation && specsB.generation && specsA.generation !== specsB.generation) {
    return false
  }

  if (specsA.storage && specsB.storage && specsA.storage !== specsB.storage) {
    return false
  }

  if (specsA.storage && !specsB.storage) return false
  if (!specsA.storage && specsB.storage) return false

  if (specsA.ram && specsB.ram && specsA.ram !== specsB.ram) {
    return false
  }

  if (specsA.chip && specsB.chip && specsA.chip !== specsB.chip) {
    return false
  }

  if (specsA.screenSize && specsB.screenSize && specsA.screenSize !== specsB.screenSize) {
    return false
  }

  return true
}

/**
 * Helper to produce clean specification pills for the UI
 */
export function getSpecBadges(title) {
  const specs = extractProductSpecs(title)
  const badges = []

  // Laptop specific badges
  if (specs.isLaptop) {
    if (specs.laptopSeries) {
      badges.push({
        label: `${specs.brand.toUpperCase()} ${specs.laptopSeries.toUpperCase()}`,
        type: 'laptop-series',
      })
    }
    if (specs.cpu) {
      const cpuUpper = specs.cpu.toUpperCase()
      const cpuLabel = cpuUpper.startsWith('ULTRA')
        ? `CORE ${cpuUpper}`
        : cpuUpper.startsWith('RYZEN')
        ? cpuUpper
        : `CORE ${cpuUpper}`
      badges.push({ label: cpuLabel, type: 'cpu' })
    }
    if (specs.cpuGen) {
      badges.push({ label: specs.cpuGen.toUpperCase(), type: 'cpu-gen' })
    }
    if (specs.gpu) {
      const gpuLabel = specs.vram
        ? `${specs.gpu.toUpperCase()} ${specs.vram.toUpperCase()}`
        : specs.gpu.toUpperCase()
      badges.push({ label: gpuLabel, type: 'gpu' })
    }
    if (specs.ram) {
      badges.push({ label: `${specs.ram.toUpperCase()} RAM`, type: 'ram' })
    }
    if (specs.storage) {
      badges.push({ label: `${specs.storage.toUpperCase()} SSD`, type: 'storage' })
    }
    if (specs.chip) {
      badges.push({ label: `Apple ${specs.chip.toUpperCase()}`, type: 'chip' })
    }
    if (specs.screenSize) {
      badges.push({ label: `${specs.screenSize}" Display`, type: 'screen' })
    }
    return badges
  }

  // Non-laptop badges (Phones, Tablets, Audio, TVs)
  if (specs.variant && specs.variant !== 'standard') {
    badges.push({ label: specs.variant.toUpperCase(), type: 'variant' })
  }
  if (specs.ram) {
    badges.push({ label: `${specs.ram.toUpperCase()} RAM`, type: 'ram' })
  }
  if (specs.storage) {
    badges.push({ label: specs.storage.toUpperCase(), type: 'storage' })
  }
  if (specs.chip) {
    badges.push({ label: `Apple ${specs.chip.toUpperCase()}`, type: 'chip' })
  }
  if (specs.generation) {
    badges.push({ label: specs.generation.toUpperCase(), type: 'gen' })
  }
  if (specs.audioType) {
    badges.push({
      label: specs.audioType === 'over-ear' ? 'Over-Ear' : 'Earbuds',
      type: 'audio',
    })
  }
  if (specs.screenSize) {
    badges.push({ label: `${specs.screenSize}" Display`, type: 'screen' })
  }

  return badges
}
