import { useState, useMemo, useEffect } from 'react'
import { getPriceHistory } from './priceHistory'

export default function PriceHistoryChart({
  productUrl,
  currentPrice,
  title,
  website,
}) {
  const [days, setDays] = useState(30)
  const [hoverIndex, setHoverIndex] = useState(null)
  const [apiData, setApiData] = useState(null)
  const [loading, setLoading] = useState(false)

  // Local deterministic fallback
  const fallbackStats = useMemo(() => {
    return getPriceHistory(currentPrice, title, days)
  }, [currentPrice, title, days])

  // Fetch live price history from MongoDB backend API
  useEffect(() => {
    if (!productUrl) return

    let isMounted = true
    setApiData(null)
    setLoading(true)

    const fetchHistory = async () => {
      try {
        const url = `http://localhost:5000/api/products/history?url=${encodeURIComponent(
          productUrl
        )}&days=${days}&price=${currentPrice || 0}&title=${encodeURIComponent(
          title || ''
        )}&website=${encodeURIComponent(website || '')}`

        const res = await fetch(url)
        const json = await res.json()
        if (
          isMounted &&
          json.success &&
          Array.isArray(json.history) &&
          json.history.length >= 2
        ) {
          setApiData(json)
        }
      } catch (err) {
        console.warn('MongoDB history fetch fallback:', err.message)
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    fetchHistory()
    return () => {
      isMounted = false
    }
  }, [productUrl, days, currentPrice, title, website])

  const stats =
    apiData && Array.isArray(apiData.history) && apiData.history.length > 0
      ? apiData
      : fallbackStats

  const formatCurrency = (val) => {
    if (!val && val !== 0) return '₹0'
    return '₹' + Math.round(val).toLocaleString('en-IN')
  }

  // Chart Dimensions
  const svgWidth = 800
  const svgHeight = 250
  const padLeft = 72
  const padRight = 32
  const padTop = 30
  const padBottom = 42
  const plotWidth = svgWidth - padLeft - padRight
  const plotHeight = svgHeight - padTop - padBottom

  const historyList = Array.isArray(stats.history) ? stats.history : []
  const prices = historyList.map((d) => d.price).filter((p) => Number.isFinite(p))
  const safeMin = prices.length > 0 ? Math.min(...prices) : Number(currentPrice) || 1000
  const safeMax = prices.length > 0 ? Math.max(...prices) : Number(currentPrice) || 1000
  const priceRange = safeMax - safeMin || Math.max(safeMin * 0.05, 100)

  // Add 14% breathing buffer top and bottom
  const yMin = Math.max(0, safeMin - priceRange * 0.14)
  const yMax = safeMax + priceRange * 0.14
  const ySpan = yMax - yMin || 1

  const formatAxisCurrency = (val) => {
    if (val >= 100000) {
      return `₹${(val / 100000).toFixed(ySpan < 10000 ? 2 : 1)}L`
    }
    if (val >= 1000) {
      const decimals = ySpan < 5000 ? 1 : 0
      return `₹${(val / 1000).toFixed(decimals)}k`
    }
    return `₹${Math.round(val)}`
  }

  // Map data to coordinates safely (prevent division by zero if length === 1)
  const points = historyList.map((item, idx) => {
    const xRatio = historyList.length > 1 ? idx / (historyList.length - 1) : 0.5
    const x = padLeft + xRatio * plotWidth
    const y = padTop + (1 - (item.price - yMin) / ySpan) * plotHeight
    return { ...item, x, y, idx }
  })

  // Smooth SVG Path Generator
  const createSmoothPath = (pts) => {
    if (pts.length === 0) return ''
    if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`

    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i === 0 ? 0 : i - 1]
      const p1 = pts[i]
      const p2 = pts[i + 1]
      const p3 = pts[i + 2 < pts.length ? i + 2 : i + 1]

      const cp1x = p1.x + (p2.x - p0.x) / 6
      const cp1y = p1.y + (p2.y - p0.y) / 6
      const cp2x = p2.x - (p3.x - p1.x) / 6
      const cp2y = p2.y - (p3.y - p1.y) / 6

      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
    }
    return d
  }

  const linePath = createSmoothPath(points)
  const areaPath =
    points.length >= 2
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
          padTop + plotHeight
        ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotHeight).toFixed(1)} Z`
      : ''

  // 4 Horizontal Grid Lines & Y-Labels
  const gridTicks = [0, 0.33, 0.66, 1].map((ratio) => {
    const val = yMin + ratio * ySpan
    const y = padTop + (1 - ratio) * plotHeight
    return { val, y }
  })

  // Reference Y position for today's current price
  const numericCurrent = Number(currentPrice)
  const currentRefY =
    Number.isFinite(numericCurrent) && numericCurrent > 0
      ? padTop + (1 - (numericCurrent - yMin) / ySpan) * plotHeight
      : null

  // Smart X-axis labels that never overlap at the end
  const xAxisLabels = useMemo(() => {
    if (points.length <= 8) return points
    const step = Math.max(1, Math.round((points.length - 1) / 5))
    return points.filter((p, i) => {
      if (i === 0 || i === points.length - 1) return true
      if (points.length - 1 - i < Math.ceil(step * 0.65)) return false
      return i % step === 0
    })
  }, [points])

  const activePoint = hoverIndex !== null ? points[hoverIndex] : null

  // Prevent floating tooltip from clipping outside left/right chart borders
  const getTooltipTransform = (pt) => {
    if (!pt) return 'translate(-50%, -120%)'
    const ratio = pt.x / svgWidth
    const yShift = pt.y < padTop + 45 ? '18%' : '-120%'
    if (ratio < 0.16) return `translate(-12%, ${yShift})`
    if (ratio > 0.84) return `translate(-88%, ${yShift})`
    return `translate(-50%, ${yShift})`
  }

  const effectiveCurrent = numericCurrent || stats.currentPrice || stats.averagePrice
  const isCurrentLowest =
    typeof stats.isCurrentLowest === 'boolean'
      ? stats.isCurrentLowest
      : effectiveCurrent <= stats.lowestPrice

  return (
    <div className="price-history-section">
      <div className="history-header">
        <div>
          <div className="history-title-row">
            <h3 className="history-title">Price History & Analytics</h3>
            {stats.isFromDatabase ? (
              <span
                className="db-sync-badge"
                title="Historical snapshots verified & stored in MongoDB PriceHistory collection"
              >
                ⚡ MongoDB Tracked
              </span>
            ) : loading ? (
              <span className="db-sync-badge syncing">Syncing History...</span>
            ) : null}
          </div>
          <p className="history-subtitle">
            Track price trends, recorded dips, and optimal buying windows on {website || 'Store'}
          </p>
        </div>

        {/* Range Selector */}
        <div className="history-tabs">
          <button
            type="button"
            className={`tab-btn ${days === 7 ? 'active' : ''}`}
            onClick={() => {
              setDays(7)
              setHoverIndex(null)
            }}
          >
            Last 7 Days
          </button>
          <button
            type="button"
            className={`tab-btn ${days === 30 ? 'active' : ''}`}
            onClick={() => {
              setDays(30)
              setHoverIndex(null)
            }}
          >
            Last 30 Days
          </button>
        </div>
      </div>

      {/* 3 Summary Stat Boxes (Highest, Lowest, Average) */}
      <div className="stat-boxes-grid">
        {/* Lowest Price Box */}
        <div className="stat-box lowest-box">
          <div className="stat-box-header">
            <span className="stat-icon green-icon">📉</span>
            <span className="stat-label">Lowest Price</span>
          </div>
          <div className="stat-value text-green">
            {formatCurrency(stats.lowestPrice)}
          </div>
          <div className="stat-footnote">
            Recorded on <strong>{stats.lowestDate}</strong>
          </div>
        </div>

        {/* Average Price Box */}
        <div className="stat-box average-box">
          <div className="stat-box-header">
            <span className="stat-icon blue-icon">📊</span>
            <span className="stat-label">Average Price</span>
          </div>
          <div className="stat-value text-blue">
            {formatCurrency(stats.averagePrice)}
          </div>
          <div className="stat-footnote">
            Typical market rate ({days} days)
          </div>
        </div>

        {/* Highest Price Box */}
        <div className="stat-box highest-box">
          <div className="stat-box-header">
            <span className="stat-icon orange-icon">📈</span>
            <span className="stat-label">Highest Price</span>
          </div>
          <div className="stat-value text-orange">
            {formatCurrency(stats.highestPrice)}
          </div>
          <div className="stat-footnote">
            Recorded on <strong>{stats.highestDate}</strong>
          </div>
        </div>
      </div>

      {/* Interactive Price Chart */}
      <div className="chart-container">
        <div className="chart-legend-bar">
          <span className="legend-item">
            <span className="legend-dot primary"></span>
            Daily Price Trend
          </span>
          <span className="legend-item">
            <span className="legend-dot lowest"></span>
            Lowest
          </span>
          <span className="legend-item">
            <span className="legend-dot highest"></span>
            Highest
          </span>
          {currentRefY !== null && (
            <span className="legend-item">
              <span className="legend-line-dashed"></span>
              Current ({formatCurrency(effectiveCurrent)})
            </span>
          )}
        </div>

        <div className="chart-svg-stage">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="price-chart-svg"
            onMouseLeave={() => setHoverIndex(null)}
          >
          <defs>
            <linearGradient id="priceGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.0" />
            </linearGradient>
            <filter id="dotGlow" x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#4f46e5" floodOpacity="0.4" />
            </filter>
          </defs>

          {/* Grid lines and Y labels */}
          {gridTicks.map((tick, i) => (
            <g key={i}>
              <line
                x1={padLeft}
                y1={tick.y}
                x2={svgWidth - padRight}
                y2={tick.y}
                stroke="#e2e8f0"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text
                x={padLeft - 12}
                y={tick.y + 4}
                textAnchor="end"
                className="axis-label y-axis-label"
              >
                {formatAxisCurrency(tick.val)}
              </text>
            </g>
          ))}

          {/* Current Price Reference Line */}
          {currentRefY !== null &&
            currentRefY >= padTop &&
            currentRefY <= padTop + plotHeight && (
              <line
                x1={padLeft}
                y1={currentRefY}
                x2={svgWidth - padRight}
                y2={currentRefY}
                stroke="#10b981"
                strokeDasharray="6 4"
                strokeWidth="1.25"
                opacity="0.7"
              />
            )}

          {/* Area Fill */}
          {areaPath && <path d={areaPath} fill="url(#priceGradient)" />}

          {/* Line Curve */}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="#4f46e5"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* X Axis Labels */}
          {xAxisLabels.map((p, i) => (
            <text
              key={i}
              x={p.x}
              y={padTop + plotHeight + 24}
              textAnchor="middle"
              className="axis-label x-axis-label"
            >
              {p.date}
            </text>
          ))}

          {/* Data Points (Dots on line) */}
          {points.map((p, i) => {
            const isHovered = hoverIndex === i
            const isMin = p.price === stats.lowestPrice
            const isMax = p.price === stats.highestPrice

            return (
              <circle
                key={i}
                cx={p.x}
                cy={p.y}
                r={isHovered ? 6 : isMin || isMax ? 4.5 : days === 7 ? 3.8 : 2.5}
                fill={isMin ? '#16a34a' : isMax ? '#dc2626' : '#ffffff'}
                stroke={isMin ? '#16a34a' : isMax ? '#dc2626' : '#4f46e5'}
                strokeWidth={isHovered ? 2.5 : 2}
                filter={isHovered ? 'url(#dotGlow)' : undefined}
                className="chart-dot"
              />
            )
          })}

          {/* Hover Crosshair & Overlay columns for easy touch / hover */}
          {points.map((p, i) => {
            const colWidth = points.length > 0 ? plotWidth / points.length : plotWidth
            return (
              <rect
                key={i}
                x={p.x - colWidth / 2}
                y={padTop}
                width={colWidth}
                height={plotHeight}
                fill="transparent"
                onMouseEnter={() => setHoverIndex(i)}
                onClick={() => setHoverIndex(i)}
                style={{ cursor: 'pointer' }}
              />
            )
          })}

          {/* Active Hover Line and Tooltip */}
          {activePoint && (
            <g>
              <line
                x1={activePoint.x}
                y1={padTop}
                x2={activePoint.x}
                y2={padTop + plotHeight}
                stroke="#6366f1"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="7"
                fill="#4f46e5"
                stroke="#ffffff"
                strokeWidth="3"
                filter="url(#dotGlow)"
              />
            </g>
          )}
        </svg>

        {/* Dynamic Tooltip Badge floating above hovered point */}
        {activePoint && (
          <div
            className="chart-floating-tooltip"
            style={{
              left: `${(activePoint.x / svgWidth) * 100}%`,
              top: `${(activePoint.y / svgHeight) * 100}%`,
              transform: getTooltipTransform(activePoint),
            }}
          >
            <div className="tooltip-date">{activePoint.fullDate}</div>
            <div className="tooltip-price">
              {formatCurrency(activePoint.price)}
            </div>
            {activePoint.price === stats.lowestPrice && (
              <span className="tooltip-tag lowest-tag">Lowest Price ★</span>
            )}
            {activePoint.price === stats.highestPrice && (
              <span className="tooltip-tag highest-tag">Highest Price ▲</span>
            )}
          </div>
        )}
        </div>
      </div>

      {/* Buying Advice Note */}
      <div className="history-advice">
        <span className="advice-icon">💡</span>
        <div className="advice-content">
          <strong>Buying Advice:</strong>{' '}
          {isCurrentLowest ? (
            <span>
              Today's price of <strong>{formatCurrency(effectiveCurrent)}</strong> is at
              its <strong>recorded lowest</strong> in {days} days! This is an ideal
              time to purchase.
            </span>
          ) : effectiveCurrent < stats.averagePrice ? (
            <span>
              Current price (<strong>{formatCurrency(effectiveCurrent)}</strong>) is{' '}
              <strong>
                {formatCurrency(stats.averagePrice - effectiveCurrent)} lower
              </strong>{' '}
              than the {days}-day average. Good deal!
            </span>
          ) : (
            <span>
              Current price is close to the market average (
              {formatCurrency(stats.averagePrice)}). Consider setting a price alert or
              waiting for a dip.
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
