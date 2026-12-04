import { useEffect, useState } from 'react'
import PriceHistoryChart from './PriceHistoryChart'
import SetAlertModal from './SetAlertModal'

export default function ProductDetailPage({
  product,
  comparisonOffers,
  specBadges,
  lowestPriceOffer,
  onBack,
  formatPrice,
  renderStars,
  AmazonIcon,
  FlipkartIcon,
  user,
  onRequireAuth,
}) {
  const [alertModalOpen, setAlertModalOpen] = useState(false)
  const [activeAlert, setActiveAlert] = useState(null)

  // Scroll to top when opening product detail page
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [product])

  // Load any existing active price alert for this product & signed-in user
  useEffect(() => {
    if (!user || !product?.url) {
      setActiveAlert(null)
      return
    }
    const token = localStorage.getItem('pricehunt_token')
    if (!token) return

    fetch(
      `http://localhost:5000/api/alerts?productUrl=${encodeURIComponent(
        product.url
      )}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    )
      .then((r) => r.json())
      .then((resData) => {
        if (resData.success && Array.isArray(resData.alerts)) {
          const active = resData.alerts.find((a) => a.isActive)
          setActiveAlert(active || null)
        }
      })
      .catch(() => { })
  }, [user, product?.url])

  const handleSetAlertClick = () => {
    if (!user) {
      if (onRequireAuth) onRequireAuth('LOGIN')
      return
    }
    setAlertModalOpen(true)
  }

  if (!product) return null

  const isAmazon = product.website === 'Amazon'

  return (
    <div className="product-page-container">
      {/* Top Navigation & Breadcrumb */}
      <div className="product-page-nav">
        <button className="btn-back-to-search" onClick={onBack}>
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
          Back to Search Results
        </button>

        <div className="breadcrumbs">
          <span className="crumb" onClick={onBack}>Home</span>
          <span className="crumb-sep">/</span>
          <span className="crumb" onClick={onBack}>Search</span>
          <span className="crumb-sep">/</span>
          <span className="crumb current">{product.title.slice(0, 45)}...</span>
        </div>
      </div>

      {/* Main Product Showcase Card */}
      <div className="product-detail-hero-card">
        {/* Left: Product Image Box */}
        <div className="hero-image-column">
          <div className="hero-image-wrapper">
            <img
              src={product.image || 'https://via.placeholder.com/350?text=Product'}
              alt={product.title}
              className="hero-main-image"
            />
            <div className="hero-store-badge">
              {isAmazon ? <AmazonIcon /> : <FlipkartIcon />}
            </div>
          </div>
        </div>

        {/* Right: Meta Details */}
        <div className="hero-meta-column">
          <div className="hero-store-pill">
            {isAmazon ? <AmazonIcon /> : <FlipkartIcon />}
            <span>Listed on {product.website}</span>
          </div>

          <h1 className="hero-product-title">{product.title}</h1>

          {/* Rating */}
          <div className="rating-row">
            <span className="rating-score">
              {product.rating ? product.rating.toFixed(1) : '4.7'}
            </span>
            {renderStars(product.rating)}
            <span className="reviews-count">
              ({product.reviewsCount ? `${product.reviewsCount} verified reviews` : '6.3K reviews'})
            </span>
          </div>

          {/* Exact Specification Badges */}
          {specBadges.length > 0 && (
            <div className="spec-badges-row">
              {specBadges.map((badge, idx) => (
                <span key={idx} className={`spec-badge spec-${badge.type}`}>
                  {badge.label}
                </span>
              ))}
            </div>
          )}

          {/* Price Block */}
          <div className="hero-price-block">
            <span className="hero-current-price">
              {formatPrice(product.price)}
            </span>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className="hero-original-price">
                {formatPrice(product.originalPrice)}
              </span>
            )}
            {product.discount && (
              <span className="hero-discount-pill">
                {product.discount}
              </span>
            )}
          </div>

          {/* Action CTAs */}
          <div className="hero-actions">
            <a
              href={product.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`btn-hero-buy ${isAmazon ? 'buy-amazon' : 'buy-flipkart'}`}
            >
              Buy on {product.website} ↗
            </a>

            <button
              type="button"
              onClick={handleSetAlertClick}
              className={`btn-hero-alert ${activeAlert ? 'alert-active' : ''}`}
              title={
                user
                  ? 'Receive an email when the price drops to your target'
                  : 'Sign in to set an email price alert'
              }
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill={activeAlert ? 'currentColor' : 'none'}
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
              </svg>
              {activeAlert
                ? `Alert Set: ≤ ${formatPrice(activeAlert.targetPrice)}`
                : 'Set Alert'}
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================
          PREVIOUSLY BUILT: EXACT SPECIFICATION COMPARISON SECTION
         ======================================================== */}
      <div className="product-section-card comparison-card">
        <div className="comparison-header">
          <div>
            <h2 className="comparison-title">
              Compare Prices for this Exact Specification
            </h2>
            {specBadges.length > 0 && (
              <span className="comparison-spec-subtext">
                Exact match: {specBadges.map((b) => b.label).join(' • ')}
              </span>
            )}
          </div>
          <span className="comparison-badge">
            {comparisonOffers.length > 0
              ? `${comparisonOffers.length} Other Store Listing${comparisonOffers.length > 1 ? 's' : ''
              }`
              : 'Exclusive Store Listing'}
          </span>
        </div>

        {/* Smart Recommendation Banner */}
        {lowestPriceOffer && (
          <div
            className={`recommendation-box ${lowestPriceOffer.website === product.website
                ? 'best-store'
                : 'cheaper-elsewhere'
              }`}
          >
            {lowestPriceOffer.website === product.website ? (
              comparisonOffers.length > 0 ? (
                <div>
                  <strong>★ Best Deal Available:</strong> You are already viewing the lowest price on{' '}
                  <strong>{product.website}</strong> ({formatPrice(product.price)}). Other stores are more expensive.
                </div>
              ) : (
                <div>
                  <strong>✓ Exclusive Listing:</strong> Available on <strong>{product.website}</strong> for{' '}
                  {formatPrice(product.price)}.
                </div>
              )
            ) : (
              <div>
                <strong>💡 Cheaper Option Found:</strong> Buy on{' '}
                <strong>{lowestPriceOffer.website}</strong> for{' '}
                <strong>{formatPrice(lowestPriceOffer.price)}</strong> — Save{' '}
                <span className="highlight-save">
                  {formatPrice(product.price - lowestPriceOffer.price)}
                </span>{' '}
                ({Math.round(((product.price - lowestPriceOffer.price) / product.price) * 100)}% cheaper)!
              </div>
            )}
          </div>
        )}

        {/* Store Comparison Rows */}
        <div className="price-comparison-list">
          {/* Currently Selected Offer */}
          <div className="compare-row active-viewing">
            <div className="compare-store">
              {product.website === 'Amazon' ? <AmazonIcon /> : <FlipkartIcon />}
              <div>
                <strong>{product.website}</strong>
                <span className="subtext">Currently viewing</span>
              </div>
            </div>

            <div className="compare-price-block">
              <span className="compare-price">
                {formatPrice(product.price)}
              </span>
              <span className="badge-status current">Selected</span>
            </div>

            <a
              href={product.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-view-deal"
            >
              Visit Store ↗
            </a>
          </div>

          {/* Other Stores Offering This Same Specification */}
          {comparisonOffers.length > 0 ? (
            comparisonOffers.map((offer, idx) => {
              const diff = offer.price - product.price
              const isCheaper = diff < 0
              const isCostlier = diff > 0
              const isIdentical = diff === 0
              const percentDiff = Math.round(
                (Math.abs(diff) / product.price) * 100
              )

              return (
                <div
                  key={idx}
                  className={`compare-row ${isCheaper ? 'cheaper-deal' : ''}`}
                >
                  <div className="compare-store">
                    {offer.website === 'Amazon' ? <AmazonIcon /> : <FlipkartIcon />}
                    <div>
                      <strong>{offer.website}</strong>
                      <span className="subtext">Direct seller listing</span>
                    </div>
                  </div>

                  <div className="compare-price-block">
                    <span className="compare-price">
                      {formatPrice(offer.price)}
                    </span>
                    {isCheaper && (
                      <span className="badge-status cheaper">
                        Save {formatPrice(Math.abs(diff))} ({percentDiff}% cheaper)
                      </span>
                    )}
                    {isCostlier && (
                      <span className="badge-status costlier">
                        +{formatPrice(diff)} costlier
                      </span>
                    )}
                    {isIdentical && (
                      <span className="badge-status identical">Same Price</span>
                    )}
                  </div>

                  <a
                    href={offer.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`btn-view-deal ${isCheaper ? 'highlight' : ''}`}
                  >
                    Buy on {offer.website} ↗
                  </a>
                </div>
              )
            })
          ) : (
            <div className="single-store-note">
              <div className="single-store-icon">ℹ️</div>
              <div>
                <strong>No other store listings for this exact configuration</strong>
                <p>
                  This specific configuration{' '}
                  {specBadges.length > 0 && (
                    <span>({specBadges.map((b) => b.label).join(' • ')}) </span>
                  )}
                  is currently only listed on <strong>{product.website}</strong>.
                  Other storage capacities or variant models are available in the search grid.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================
          NEW: PRICE HISTORY GRAPH & STAT BOXES (BELOW COMPARISON)
         ======================================================== */}
      <div className="product-section-card history-card">
        <PriceHistoryChart
          productUrl={product.url}
          currentPrice={product.price}
          title={product.title}
          website={product.website}
        />
      </div>

      {/* Price Alert Configuration Modal */}
      <SetAlertModal
        isOpen={alertModalOpen}
        onClose={() => setAlertModalOpen(false)}
        product={product}
        user={user}
        existingAlert={activeAlert}
        onAlertUpdated={(updated) => setActiveAlert(updated)}
        formatPrice={formatPrice}
      />
    </div>
  )
}

