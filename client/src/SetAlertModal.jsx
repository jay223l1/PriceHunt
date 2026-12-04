import { useState, useEffect } from 'react'

export default function SetAlertModal({
  isOpen,
  onClose,
  product,
  user,
  existingAlert,
  onAlertUpdated,
  formatPrice,
}) {
  const defaultSuggested = product?.price
    ? Math.max(1, Math.round(product.price * 0.9))
    : ''

  const [targetPrice, setTargetPrice] = useState(
    existingAlert?.targetPrice || defaultSuggested
  )
  const [loading, setLoading] = useState(false)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState(null)
  const [successInfo, setSuccessInfo] = useState(null)

  useEffect(() => {
    if (isOpen && product) {
      setTargetPrice(
        existingAlert?.targetPrice || Math.max(1, Math.round(product.price * 0.9))
      )
      setError(null)
      setSuccessInfo(null)
    }
  }, [isOpen, product, existingAlert])

  if (!isOpen || !product || !user) return null

  const token = localStorage.getItem('pricehunt_token')

  const applyDiscountPreset = (percent) => {
    if (!product.price) return
    const discounted = Math.max(1, Math.round(product.price * (1 - percent / 100)))
    setTargetPrice(discounted)
  }

  const handleSaveAlert = async (e) => {
    e.preventDefault()
    setError(null)
    setSuccessInfo(null)

    const numericTarget = Number(targetPrice)
    if (!Number.isFinite(numericTarget) || numericTarget <= 0) {
      setError('Please enter a valid target price greater than ₹0.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('http://localhost:5000/api/alerts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productTitle: product.title,
          productUrl: product.url,
          website: product.website,
          image: product.image,
          currentPrice: product.price,
          targetPrice: numericTarget,
        }),
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to save price alert.')
      }

      setSuccessInfo({
        message: data.message,
        previewUrl: data.emailPreviewUrl || null,
        triggered: data.triggeredImmediately,
      })

      if (onAlertUpdated) {
        onAlertUpdated(data.triggeredImmediately ? null : data.alert)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleCheckNow = async () => {
    if (!existingAlert?._id) return
    setError(null)
    setSuccessInfo(null)
    setChecking(true)

    try {
      const res = await fetch(
        `http://localhost:5000/api/alerts/${existingAlert._id}/check`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        }
      )
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to check live price.')
      }

      setSuccessInfo({
        message: data.message,
        previewUrl: data.emailPreviewUrl || null,
        triggered: data.triggered,
      })

      if (data.triggered && onAlertUpdated) {
        onAlertUpdated(null)
      } else if (data.alert && onAlertUpdated) {
        onAlertUpdated(data.alert)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setChecking(false)
    }
  }

  const handleDeleteAlert = async () => {
    if (!existingAlert?._id) return
    setError(null)
    setLoading(true)

    try {
      const res = await fetch(
        `http://localhost:5000/api/alerts/${existingAlert._id}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      )
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to remove alert.')
      }

      if (onAlertUpdated) onAlertUpdated(null)
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const savings =
    product.price && Number(targetPrice) > 0
      ? product.price - Number(targetPrice)
      : 0

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="alert-modal" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="auth-close-btn"
          onClick={onClose}
          aria-label="Close alert dialog"
        >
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
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>

        <div className="auth-header">
          <div className="alert-bell-badge">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
            </svg>
          </div>
          <h2 className="auth-title">
            {existingAlert ? 'Manage Price Alert' : 'Set Price Drop Alert'}
          </h2>
          <p className="auth-subtitle">
            Get notified immediately when this product hits your target price
          </p>
        </div>

        {/* Mini Product Preview */}
        <div className="alert-product-preview">
          <img
            src={product.image || 'https://via.placeholder.com/80?text=Item'}
            alt={product.title}
          />
          <div className="alert-product-meta">
            <div className="alert-product-title">{product.title}</div>
            <div className="alert-product-price-row">
              <span className="alert-store-chip">{product.website}</span>
              <span className="alert-current-label">
                Current: <strong>{formatPrice(product.price)}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Email Recipient Pill */}
        <div className="alert-recipient-box">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
            <polyline points="22,6 12,13 2,6"></polyline>
          </svg>
          <span>
            Email notification will be sent to <strong>{user.email}</strong>
          </span>
        </div>

        {error && (
          <div className="auth-alert error">
            <span>{error}</span>
          </div>
        )}

        {successInfo && (
          <div className="auth-alert success alert-success-stack">
            <span>{successInfo.message}</span>
            {successInfo.previewUrl && (
              <a
                href={successInfo.previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="email-preview-link"
              >
                Open Sent Email Preview ↗
              </a>
            )}
          </div>
        )}

        <form className="auth-form" onSubmit={handleSaveAlert}>
          <div className="form-group">
            <label htmlFor="target-price-input">Alert Me When Price Drops To (₹)</label>
            <div className="input-with-icon">
              <span className="field-icon currency-prefix">₹</span>
              <input
                id="target-price-input"
                type="number"
                min="1"
                step="1"
                className="auth-input"
                value={targetPrice}
                onChange={(e) => setTargetPrice(e.target.value)}
                placeholder="Enter target price in ₹"
                required
              />
            </div>
            {savings > 0 && (
              <span className="target-savings-hint">
                You save {formatPrice(savings)} (
                {Math.round((savings / product.price) * 100)}% below current price)
              </span>
            )}
          </div>

          {/* Quick Drop Presets */}
          <div className="alert-presets-row">
            <span className="presets-label">Quick targets:</span>
            {[5, 10, 15].map((pct) => (
              <button
                key={pct}
                type="button"
                className="preset-chip-btn"
                onClick={() => applyDiscountPreset(pct)}
              >
                -{pct}% ({formatPrice(Math.round(product.price * (1 - pct / 100)))})
              </button>
            ))}
          </div>

          <button
            type="submit"
            className="auth-submit-btn"
            disabled={loading || checking}
          >
            {loading
              ? 'Saving Alert...'
              : existingAlert
              ? 'Update Target Price'
              : 'Activate Price Alert'}
          </button>
        </form>

        {existingAlert && (
          <div className="alert-existing-actions">
            <button
              type="button"
              className="btn-alert-check"
              onClick={handleCheckNow}
              disabled={checking || loading}
            >
              {checking ? 'Checking Live Price...' : 'Check Price Now'}
            </button>
            <button
              type="button"
              className="btn-alert-remove"
              onClick={handleDeleteAlert}
              disabled={checking || loading}
            >
              Remove Alert
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

