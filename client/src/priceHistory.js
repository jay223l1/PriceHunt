/**
 * Price History Data Generator & Statistics Engine
 * Deterministically generates realistic 7-day and 30-day price history
 * based on product price, original price, and product signature.
 */

function hashString(str) {
  let hash = 0
  const s = String(str || '')
  for (let i = 0; i < s.length; i++) {
    hash = (hash << 5) - hash + s.charCodeAt(i)
    hash |= 0
  }
  return Math.abs(hash)
}

export function getPriceHistory(currentPrice, title, days = 30) {
  const price = Number(currentPrice) || 1000
  const seedBase = hashString(`${title}_${price}`)

  let seed = seedBase
  function pseudoRandom() {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }

  const history = []
  const now = new Date()

  // Generate plausible price fluctuations
  let p = price * (1 + (pseudoRandom() * 0.08 - 0.03))

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)

    if (i === 0) {
      // Today is always the current actual price
      p = price
    } else {
      // Step delta with occasional sales/promos
      const rand = pseudoRandom()
      let delta = (rand - 0.48) * 0.035 * price

      // 10% chance of a special flash sale dip
      if (rand < 0.12 && i > 2) {
        delta = -0.06 * price
      }

      p = Math.max(price * 0.88, Math.min(price * 1.15, p + delta))
    }

    // Clean rounding based on price magnitude
    let rounded = p
    if (price > 10000) {
      rounded = Math.round(p / 100) * 100
    } else if (price > 1000) {
      rounded = Math.round(p / 10) * 10
    } else {
      rounded = Math.round(p)
    }

    const dateStr = d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
    })

    const fullDateStr = d.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })

    history.push({
      dayIndex: days - 1 - i,
      date: dateStr,
      fullDate: fullDateStr,
      price: rounded,
    })
  }

  // Calculate high, low, average
  const prices = history.map((item) => item.price)
  const lowestPrice = Math.min(...prices)
  const highestPrice = Math.max(...prices)
  const sum = prices.reduce((acc, val) => acc + val, 0)
  const averagePrice = Math.round(sum / prices.length)

  // Find dates when lowest & highest occurred
  const lowestItem = history.find((item) => item.price === lowestPrice)
  const highestItem = history.find((item) => item.price === highestPrice)

  return {
    days,
    history,
    currentPrice: price,
    lowestPrice,
    highestPrice,
    averagePrice,
    lowestDate: lowestItem ? lowestItem.date : 'Recent',
    highestDate: highestItem ? highestItem.date : 'Recent',
    isCurrentLowest: price <= lowestPrice,
    diffFromAverage: price - averagePrice,
  }
}

