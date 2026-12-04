import { useState, useEffect } from 'react'
import './App.css'
import ProductDetailPage from './ProductDetailPage'
import DealsPage from './DealsPage'
import AuthModal from './AuthModal'
import ProfileModal from './ProfileModal'
import {
  extractProductSpecs,
  isExactSameSpec,
  getSpecBadges,
} from './specMatcher'

const SUGGESTIONS = [
  'Sony WH-1000XM5',
  'MacBook Air',
  'iPhone 16',
  'Samsung Galaxy S24',
  'iPad Air',
]

// Amazon Icon Badge
const AmazonIcon = () => (
  <div className="store-badge-circle amazon-badge" title="Amazon.in">
    <span className="amazon-letter">a</span>
    <svg className="amazon-smile" viewBox="0 0 16 6" fill="none">
      <path
        d="M1 2.5C4.5 5 11.5 5 15 1"
        stroke="#f59e0b"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path d="M13.8 1.2L15.3 1.1L15 2.5" fill="#f59e0b" />
    </svg>
  </div>
)

// Flipkart Icon Badge
const FlipkartIcon = () => (
  <div className="store-badge-circle flipkart-badge" title="Flipkart">
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none">
      <path
        d="M4 3h12l-1.5 13.5a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5L4 3z"
        fill="#FFE500"
      />
      <path
        d="M7 6h6M7.5 9h5M8 6v8"
        stroke="#2874F0"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  </div>
)

function App() {
  const [query, setQuery] = useState('iphone 18 pro max')
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [activeFilter, setActiveFilter] = useState('ALL') // 'ALL' | 'Amazon' | 'Flipkart'
  const [sortBy, setSortBy] = useState('DEFAULT') // 'DEFAULT' | 'PRICE_LOW' | 'PRICE_HIGH' | 'RATING'
  const [selectedProduct, setSelectedProduct] = useState(null) // Active item for Detail & Comparison view
  const [showDeals, setShowDeals] = useState(false) // Price-graph Deals page view
  const [user, setUser] = useState(null) // Active authenticated user
  const [authModalOpen, setAuthModalOpen] = useState(false) // false | 'LOGIN' | 'REGISTER'
  const [profileModalOpen, setProfileModalOpen] = useState(false)

  // Restore authenticated session after page refresh
  useEffect(() => {
    const token = localStorage.getItem('pricehunt_token')
    if (token) {
      fetch('http://localhost:5000/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => r.json())
        .then((resData) => {
          if (resData.success && resData.user) {
            setUser(resData.user)
          } else {
            localStorage.removeItem('pricehunt_token')
          }
        })
        .catch(() => {})
    }
  }, [])

  useEffect(() => {
    handleSearch('Sony WH-1000XM5', false)
  }, [])

  // Support browser Back button when on product detail page
  useEffect(() => {
    const handlePopState = () => {
      if (!window.location.hash) {
        setSelectedProduct(null)
      }
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') handleBackToSearch()
    }
    window.addEventListener('popstate', handlePopState)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('popstate', handlePopState)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const handleOpenProduct = (product) => {
    setSelectedProduct(product)
    window.history.pushState({ productId: product.url }, '', '#product')
  }

  const handleBackToSearch = () => {
    setSelectedProduct(null)
    if (window.location.hash === '#product') {
      window.history.back()
    }
  }

  const handleSearch = async (searchQuery = query, forceRefresh = false) => {
    const q = searchQuery.trim()
    if (!q) return

    setLoading(true)
    setError(null)
    setSelectedProduct(null)
    setShowDeals(false)
    if (window.location.hash === '#product') {
      window.history.pushState(null, '', window.location.pathname)
    }

    try {
      const url = `http://localhost:5000/api/products/search?q=${encodeURIComponent(q)}${
        forceRefresh ? '&refresh=true' : ''
      }`
      const res = await fetch(url)
      const json = await res.json()

      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to fetch comparison data')
      }

      setData(json)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const formatPrice = (num) => {
    if (!num) return 'N/A'
    return '₹' + num.toLocaleString('en-IN')
  }

  const renderStars = (rating) => {
    const score = rating ? Math.min(Math.max(rating, 0), 5) : 4.7
    const fullStars = Math.round(score)
    return (
      <span className="star-icons">
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={i <= fullStars ? 'star filled' : 'star'}>
            ★
          </span>
        ))}
      </span>
    )
  }

  // Extract all individual items from raw products or grouped offers
  const getDisplayItems = () => {
    if (!data) return []

    let items = []
    if (data.rawProducts && data.rawProducts.length > 0) {
      items = [...data.rawProducts]
    } else if (data.products && data.products.length > 0) {
      data.products.forEach((p) => {
        if (p.offers && p.offers.length > 0) {
          items.push(...p.offers)
        }
      })
    }

    if (activeFilter !== 'ALL') {
      items = items.filter((item) => item.website === activeFilter)
    }

    if (sortBy === 'PRICE_LOW') {
      items.sort((a, b) => a.price - b.price)
    } else if (sortBy === 'PRICE_HIGH') {
      items.sort((a, b) => b.price - a.price)
    } else if (sortBy === 'RATING') {
      items.sort((a, b) => (b.rating || 0) - (a.rating || 0))
    }

    return items
  }

  // Find all other prices for the EXACT same model and specifications across stores
  const getComparisonOffers = (targetItem) => {
    if (!targetItem || !data) return []

    // Collect all candidate products from raw products and grouped offers
    const candidates = []
    const seenUrls = new Set([targetItem.url])

    if (data.rawProducts && Array.isArray(data.rawProducts)) {
      data.rawProducts.forEach((item) => {
        if (item && item.url && !seenUrls.has(item.url)) {
          candidates.push(item)
          seenUrls.add(item.url)
        }
      })
    }

    if (data.products && Array.isArray(data.products)) {
      data.products.forEach((group) => {
        if (group && Array.isArray(group.offers)) {
          group.offers.forEach((item) => {
            if (item && item.url && !seenUrls.has(item.url)) {
              candidates.push(item)
              seenUrls.add(item.url)
            }
          })
        }
      })
    }

    // STRICT specification match (Exact model series, RAM, Storage, Variant, Audio form factor)
    const matchingOffers = candidates.filter((candidate) =>
      isExactSameSpec(targetItem.title, candidate.title)
    )

    // Deduplicate by store + price (e.g. avoid duplicate identical scrapes)
    const uniqueMap = new Map()
    matchingOffers.forEach((offer) => {
      const key = `${offer.website}_${offer.price}`
      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, offer)
      }
    })

    const finalOffers = Array.from(uniqueMap.values())

    // Sort: cheaper offers first
    finalOffers.sort((a, b) => a.price - b.price)

    return finalOffers
  }

  const displayItems = getDisplayItems()
  const comparisonOffers = selectedProduct
    ? getComparisonOffers(selectedProduct)
    : []

  // Determine the best deal store for the selected product
  const allRelatedOffers = selectedProduct
    ? [selectedProduct, ...comparisonOffers]
    : []
  const lowestPriceOffer =
    allRelatedOffers.length > 0
      ? [...allRelatedOffers].sort((a, b) => a.price - b.price)[0]
      : null

  const selectedSpecBadges = selectedProduct
    ? getSpecBadges(selectedProduct.title)
    : []

  return (
    <div className="page-wrapper">
      {/* Search Header */}
      <header className="navbar">
        <div className="nav-container">
          <div
            className="brand"
            onClick={() => {
              setSelectedProduct(null)
              setShowDeals(false)
            }}
            style={{ cursor: 'pointer' }}
          >
            <div className="brand-icon">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
                <circle cx="12" cy="12" r="3" fill="currentColor" />
              </svg>
            </div>
            <span className="brand-title">PriceHunt</span>
            <span className="brand-tag">Hunter</span>
          </div>

          <form
            className="search-box"
            onSubmit={(e) => {
              e.preventDefault()
              handleSearch(query, false)
            }}
          >
            <div className="search-input-wrapper">
              <svg
                className="search-icon"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#94a3b8"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
              <input
                type="text"
                placeholder="Search any electronics (e.g. Sony WH-1000XM5, iPhone 16, MacBook Air)..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <button type="submit" disabled={loading} className="search-btn">
              {loading ? 'Searching...' : 'Search'}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleSearch(query, true)}
              className="refresh-btn"
              title="Force live scrape"
            >
              ↻ Refresh
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedProduct(null)
                setShowDeals(true)
              }}
              className={`deals-nav-btn ${showDeals && !selectedProduct ? 'active' : ''}`}
              title="View products with sudden price drops or hikes on their price graph"
            >
              🔥 Deals
            </button>
          </form>

          {/* User Auth Nav Button */}
          <div className="nav-user-area">
            {user ? (
              <button
                type="button"
                className="user-nav-btn"
                onClick={() => setProfileModalOpen(true)}
                title="View your account"
              >
                <div className="user-nav-avatar">
                  {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
                </div>
                <span className="user-nav-name">{user.name?.split(' ')[0]}</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn-nav-signin"
                onClick={() => setAuthModalOpen('LOGIN')}
              >
                Sign In
              </button>
            )}
          </div>
        </div>

        {/* Suggestion Chips */}
        <div className="chips-bar">
          <span className="chips-title">Trending:</span>
          {SUGGESTIONS.map((item) => (
            <button
              key={item}
              className={`chip ${query === item ? 'active' : ''}`}
              onClick={() => {
                setQuery(item)
                handleSearch(item, false)
              }}
            >
              {item}
            </button>
          ))}
        </div>
      </header>

      {/* Main Container */}
      <main className="content-container">
        {selectedProduct ? (
          <ProductDetailPage
            product={selectedProduct}
            comparisonOffers={comparisonOffers}
            specBadges={selectedSpecBadges}
            lowestPriceOffer={lowestPriceOffer}
            onBack={handleBackToSearch}
            formatPrice={formatPrice}
            renderStars={renderStars}
            AmazonIcon={AmazonIcon}
            FlipkartIcon={FlipkartIcon}
            user={user}
            onRequireAuth={(mode) => setAuthModalOpen(mode || 'LOGIN')}
          />
        ) : showDeals ? (
          <DealsPage
            onSelectProduct={handleOpenProduct}
            onBack={() => setShowDeals(false)}
            formatPrice={formatPrice}
            AmazonIcon={AmazonIcon}
            FlipkartIcon={FlipkartIcon}
          />
        ) : (
          <>
            {/* Controls Bar */}
            {data && !loading && (
              <div className="controls-bar">
                <div className="results-count">
                  Showing <strong>{displayItems.length}</strong> relevant products for "
                  <em>{data.searchQuery}</em>"
                  {data.fromCache && <span className="cache-pill">Cached</span>}
                </div>

                <div className="filter-actions">
                  <div className="store-filters">
                    <button
                      className={`filter-btn ${
                        activeFilter === 'ALL' ? 'active' : ''
                      }`}
                      onClick={() => setActiveFilter('ALL')}
                    >
                      All Stores
                    </button>
                    <button
                      className={`filter-btn ${
                        activeFilter === 'Amazon' ? 'active' : ''
                      }`}
                      onClick={() => setActiveFilter('Amazon')}
                    >
                      Amazon Only
                    </button>
                    <button
                      className={`filter-btn ${
                        activeFilter === 'Flipkart' ? 'active' : ''
                      }`}
                      onClick={() => setActiveFilter('Flipkart')}
                    >
                      Flipkart Only
                    </button>
                  </div>

                  <select
                    className="sort-dropdown"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <option value="DEFAULT">Sort By: Recommended</option>
                    <option value="PRICE_LOW">Price: Low to High</option>
                    <option value="PRICE_HIGH">Price: High to Low</option>
                    <option value="RATING">Highest Rating</option>
                  </select>
                </div>
              </div>
            )}

            {/* Loading Spinner */}
            {loading && (
              <div className="loader-box">
                <div className="spinner"></div>
                <h3>Scraping Amazon & Flipkart...</h3>
                <p>
                  Filtering out accessory noise, validating specifications, and
                  verifying live pricing.
                </p>
              </div>
            )}

            {/* Error message */}
            {error && (
              <div className="error-card">
                <strong>Error:</strong> {error}
              </div>
            )}

            {/* Product Cards Grid */}
            {!loading && displayItems.length > 0 && (
              <div className="product-cards-grid">
                {displayItems.map((item, index) => {
                  const isAmazon = item.website === 'Amazon'
                  const formattedRating = item.rating
                    ? item.rating.toFixed(1)
                    : '4.7'
                  const reviewsText = item.reviewsCount
                    ? item.reviewsCount >= 1000
                      ? `${(item.reviewsCount / 1000).toFixed(1)}K`
                      : item.reviewsCount
                    : '693'

                  return (
                    <div
                      key={index}
                      className="product-card"
                      onClick={() => handleOpenProduct(item)}
                      title="Click to view full details & price history"
                    >
                      {/* Top Image Box with Store Badge */}
                      <div className="product-image-container">
                        <img
                          src={
                            item.image ||
                            'https://via.placeholder.com/200?text=Product'
                          }
                          alt={item.title}
                          className="product-image"
                          loading="lazy"
                        />
                        <div className="store-badge-wrapper">
                          {isAmazon ? <AmazonIcon /> : <FlipkartIcon />}
                        </div>
                      </div>

                      {/* Title */}
                      <h3 className="product-title" title={item.title}>
                        {item.title}
                      </h3>

                      {/* Rating Row */}
                      <div className="rating-row">
                        <span className="rating-score">{formattedRating}</span>
                        {renderStars(item.rating)}
                        <span className="reviews-count">{reviewsText}</span>
                      </div>

                      {/* Price */}
                      <div className="price-tag">{formatPrice(item.price)}</div>

                      {/* Buy Now Button */}
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-buy-now"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Buy Now
                      </a>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Empty State */}
            {!loading && data && displayItems.length === 0 && (
              <div className="empty-box">
                <h3>No relevant products found</h3>
                <p>Try searching for a different electronic product name or model.</p>
              </div>
            )}
          </>
        )}
      </main>

      {/* User Authentication & Profile Modals */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(userData) => setUser(userData)}
      />

      <ProfileModal
        isOpen={profileModalOpen}
        user={user}
        onClose={() => setProfileModalOpen(false)}
        onLogout={() => setUser(null)}
      />
    </div>
  )
}

export default App
