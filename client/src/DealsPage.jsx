import { useState, useEffect } from 'react'

function MiniSparkline({ points = [], isHike = false }) {
  if (!Array.isArray(points) || points.length < 2) return null

  const width = 220
  const height = 46
  const pad = 6
  const prices = points.map((p) => p.price)
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  const span = max - min || 1

  const coords = points.map((p, idx) => {
    const x = pad + (idx / (points.length - 1)) * (width - pad * 2)
    const y = pad + (1 - (p.price - min) / span) * (height - pad * 2)
    return { x, y }
  })

  const pathD = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ')

  const strokeColor = isHike ? '#ea580c' : '#16a34a'
  const last = coords[coords.length - 1]

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="deal-sparkline-svg"
      aria-hidden="true"
    >
      <path
        d={pathD}
        fill="none"
        stroke={strokeColor}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={last.x}
        cy={last.y}
        r="3.5"
        fill={strokeColor}
        stroke="#ffffff"
        strokeWidth="1.5"
      />
    </svg>
  )
}

export default function DealsPage({
  onSelectProduct,
  onBack,
  formatPrice,
  AmazonIcon,
  FlipkartIcon,
}) {
  const [deals, setDeals] = useState([])
  const [counts, setCounts] = useState({
    total: 0,
    SUDDEN_DROP: 0,
    LOWEST_PRICE: 0,
    GOOD_DEAL: 0,
    SUDDEN_HIKE: 0,
  })
  const [typeFilter, setTypeFilter] = useState('ALL') // 'ALL' | 'DROPS' | 'SUDDEN_DROP' | 'LOWEST_PRICE' | 'SUDDEN_HIKE'
  const [storeFilter, setStoreFilter] = useState('ALL') // 'ALL' | 'Amazon' | 'Flipkart'
  const [loading, setLoading] = useState(true)
  const [rescanning, setRescanning] = useState(false)
  const [error, setError] = useState(null)

  const fetchDeals = async (forceRefresh = false) => {
    if (forceRefresh) {
      setRescanning(true)
    } else {
      setLoading(true)
    }
    setError(null)

    try {
      const url = `http://localhost:5000/api/deals?type=${encodeURIComponent(
        typeFilter
      )}&website=${encodeURIComponent(storeFilter)}${
        forceRefresh ? '&refresh=true' : ''
      }`
      const res = await fetch(url)
      const data = await res.json()

      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to load price graph deals')
      }

      setDeals(data.deals || [])
      if (data.counts) setCounts(data.counts)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
      setRescanning(false)
    }
  }

  useEffect(() => {
    fetchDeals(false)
  }, [typeFilter, storeFilter])

  const goodDropsCount =
    (counts.SUDDEN_DROP || 0) +
    (counts.LOWEST_PRICE || 0) +
    (counts.GOOD_DEAL || 0)

  return (
    <div className="deals-page-container">
      {/* Header Navigation */}
      <div className="deals-top-bar">
        <button type="button" className="btn-back-to-search" onClick={onBack}>
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
          Back to Search
        </button>

        <button
          type="button"
          className="btn-rescan-deals"
          disabled={rescanning || loading}
          onClick={() => fetchDeals(true)}
        >
          {rescanning ? 'Analyzing Price Graphs...' : '↻ Rescan Price Graphs'}
        </button>
      </div>

      {/* Hero Banner */}
      <div className="deals-hero-banner">
        <div>
          <span className="deals-eyebrow">Price Graph Radar</span>
          <h1 className="deals-page-title">Smart Deals & Sudden Price Swings</h1>
          <p className="deals-page-subtitle">
            Automatically observed from 30-day price graphs. Products experiencing
            sudden price drops, 30-day lows, or sudden price hikes appear here.
          </p>
        </div>

        <div className="deals-kpi-row">
          <div className="deals-kpi-box good">
            <span className="kpi-num">{goodDropsCount}</span>
            <span className="kpi-label">Good Deals</span>
          </div>
          <div className="deals-kpi-box hike">
            <span className="kpi-num">{counts.SUDDEN_HIKE || 0}</span>
            <span className="kpi-label">Sudden Hikes</span>
          </div>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="deals-controls-bar">
        <div className="deals-type-tabs">
          <button
            type="button"
            className={`deals-tab-btn ${typeFilter === 'ALL' ? 'active' : ''}`}
            onClick={() => setTypeFilter('ALL')}
          >
            All Signals ({counts.total || 0})
          </button>
          <button
            type="button"
            className={`deals-tab-btn ${typeFilter === 'DROPS' ? 'active' : ''}`}
            onClick={() => setTypeFilter('DROPS')}
          >
            🔥 Best Deals ({goodDropsCount})
          </button>
          <button
            type="button"
            className={`deals-tab-btn ${typeFilter === 'SUDDEN_DROP' ? 'active' : ''}`}
            onClick={() => setTypeFilter('SUDDEN_DROP')}
          >
            ⚡ Sudden Drops ({counts.SUDDEN_DROP || 0})
          </button>
          <button
            type="button"
            className={`deals-tab-btn ${typeFilter === 'LOWEST_PRICE' ? 'active' : ''}`}
            onClick={() => setTypeFilter('LOWEST_PRICE')}
          >
            ★ 30-Day Lowest ({counts.LOWEST_PRICE || 0})
          </button>
          <button
            type="button"
            className={`deals-tab-btn hike-tab ${
              typeFilter === 'SUDDEN_HIKE' ? 'active' : ''
            }`}
            onClick={() => setTypeFilter('SUDDEN_HIKE')}
          >
            📈 Sudden Hikes ({counts.SUDDEN_HIKE || 0})
          </button>
        </div>

        <div className="store-filters">
          {['ALL', 'Amazon', 'Flipkart'].map((store) => (
            <button
              key={store}
              type="button"
              className={`filter-btn ${storeFilter === store ? 'active' : ''}`}
              onClick={() => setStoreFilter(store)}
            >
              {store === 'ALL' ? 'All Stores' : store}
            </button>
          ))}
        </div>
      </div>

      {/* Loading / Error */}
      {(loading || rescanning) && (
        <div className="loader-box">
          <div className="spinner"></div>
          <h3>Observing Price Graphs...</h3>
          <p>
            Scanning 30-day price history curves for sudden drops, lows, and sudden spikes.
          </p>
        </div>
      )}

      {error && !loading && (
        <div className="error-card">
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* Deals Grid */}
      {!loading && !rescanning && deals.length > 0 && (
        <div className="deals-grid">
          {deals.map((deal) => {
            const isHike = deal.dealType === 'SUDDEN_HIKE'
            const isAmazon = deal.website === 'Amazon'
            const productPayload = {
              title: deal.title,
              price: deal.currentPrice,
              originalPrice: deal.originalPrice,
              discount: deal.discount,
              rating: deal.rating,
              reviewsCount: deal.reviewsCount,
              image: deal.image,
              url: deal.productUrl,
              website: deal.website,
            }

            return (
              <div
                key={deal._id || deal.productUrl}
                className={`deal-card ${isHike ? 'deal-hike' : 'deal-drop'}`}
                onClick={() => onSelectProduct(productPayload)}
              >
                {/* Signal Top Row */}
                <div className="deal-card-top">
                  <span
                    className={`deal-signal-badge ${
                      deal.dealType === 'SUDDEN_DROP'
                        ? 'sig-sudden-drop'
                        : deal.dealType === 'LOWEST_PRICE'
                        ? 'sig-lowest'
                        : deal.dealType === 'GOOD_DEAL'
                        ? 'sig-good'
                        : 'sig-hike'
                    }`}
                  >
                    {deal.dealType === 'SUDDEN_DROP' && '⚡ '}
                    {deal.dealType === 'LOWEST_PRICE' && '★ '}
                    {deal.dealType === 'GOOD_DEAL' && '✓ '}
                    {deal.dealType === 'SUDDEN_HIKE' && '📈 '}
                    {deal.signalLabel}
                  </span>

                  <span
                    className={`deal-pct-pill ${isHike ? 'pct-hike' : 'pct-drop'}`}
                  >
                    {deal.changeFromPrevPct > 0
                      ? `+${deal.changeFromPrevPct}%`
                      : `${deal.changeFromPrevPct}%`}{' '}
                    recent
                  </span>
                </div>

                {/* Product Image + Store */}
                <div className="deal-image-area">
                  <img
                    src={deal.image || 'https://via.placeholder.com/200?text=Product'}
                    alt={deal.title}
                  />
                  <div className="deal-store-corner">
                    {isAmazon ? <AmazonIcon /> : <FlipkartIcon />}
                  </div>
                </div>

                {/* Title */}
                <h3 className="deal-card-title" title={deal.title}>
                  {deal.title}
                </h3>

                {/* Sparkline Graph Preview */}
                <div className="deal-sparkline-box">
                  <div className="sparkline-caption">
                    <span>14-Day Graph Trend</span>
                    <span>
                      Avg: {formatPrice(deal.averagePrice)}
                    </span>
                  </div>
                  <MiniSparkline points={deal.sparkline} isHike={isHike} />
                </div>

                {/* Pricing & Insight Footer */}
                <div className="deal-price-footer">
                  <div>
                    <div className="deal-current-price">
                      {formatPrice(deal.currentPrice)}
                    </div>
                    <div className={`deal-vs-avg ${isHike ? 'text-hike' : 'text-drop'}`}>
                      {deal.savingsVsAvg > 0
                        ? `Save ${formatPrice(deal.savingsVsAvg)} (${Math.abs(
                            deal.diffFromAvgPct
                          )}% below avg)`
                        : `+${formatPrice(Math.abs(deal.savingsVsAvg))} (${Math.abs(
                            deal.diffFromAvgPct
                          )}% above avg)`}
                    </div>
                  </div>

                  <span className="deal-inspect-cta">View Graph →</span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {!loading && !rescanning && !error && deals.length === 0 && (
        <div className="empty-box">
          <h3>No matching price graph signals yet</h3>
          <p>
            Search a few products or click <strong>Rescan Price Graphs</strong> to
            analyze tracked products.
          </p>
        </div>
      )}
    </div>
  )
}

