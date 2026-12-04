import { useEffect, useState } from 'react'

export default function ProfileModal({ isOpen, user, onClose, onLogout }) {
  const [alerts, setAlerts] = useState([])
  const [loadingAlerts, setLoadingAlerts] = useState(false)

  useEffect(() => {
    if (!isOpen || !user) return
    const token = localStorage.getItem('pricehunt_token')
    if (!token) return

    setLoadingAlerts(true)
    fetch('http://localhost:5000/api/alerts', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success && Array.isArray(data.alerts)) {
          setAlerts(data.alerts)
        }
      })
      .catch(() => {})
      .finally(() => setLoadingAlerts(false))
  }, [isOpen, user])

  if (!isOpen || !user) return null

  const getInitials = (name) => {
    if (!name) return 'U'
    const parts = name.trim().split(/\s+/)
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase()
    }
    return parts[0].slice(0, 2).toUpperCase()
  }

  const memberSince = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-IN', {
        month: 'short',
        year: 'numeric',
      })
    : 'Recent'

  const handleDeleteAlert = async (id) => {
    const token = localStorage.getItem('pricehunt_token')
    if (!token) return
    try {
      const res = await fetch(`http://localhost:5000/api/alerts/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (res.ok && data.success) {
        setAlerts((prev) => prev.filter((a) => a._id !== id))
      }
    } catch {}
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="profile-modal profile-modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="profile-header">
          <span className="profile-header-title">User Account</span>
          <button className="auth-close-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="profile-body">
          {/* Avatar */}
          <div className="profile-avatar-circle">
            {getInitials(user.name)}
          </div>

          <h3 className="profile-user-name">{user.name}</h3>
          <p className="profile-user-email">{user.email}</p>

          <div className="profile-badge-row">
            <span className="profile-status-badge">✓ Active Hunter</span>
            <span className="profile-date-badge">Member since {memberSince}</span>
          </div>

          {/* Account Details Box */}
          <div className="profile-info-card">
            <div className="info-row">
              <span className="info-label">Account ID:</span>
              <span className="info-value">
                {user.id ? String(user.id).slice(-8) : 'Verified'}
              </span>
            </div>
            <div className="info-row">
              <span className="info-label">Alert Email:</span>
              <span className="info-value">{user.email}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Price Alerts:</span>
              <span className="info-value text-green">
                {alerts.filter((a) => a.isActive).length} Active
              </span>
            </div>
          </div>

          {/* Tracked Price Alerts List */}
          <div className="profile-alerts-section">
            <div className="profile-alerts-header">
              <span>Your Price Alerts</span>
              <span className="profile-alerts-count">{alerts.length}</span>
            </div>

            {loadingAlerts ? (
              <div className="profile-alerts-empty">Loading alerts...</div>
            ) : alerts.length === 0 ? (
              <div className="profile-alerts-empty">
                No alerts yet. Open any product page and click <strong>Set Alert</strong>.
              </div>
            ) : (
              <div className="profile-alerts-list">
                {alerts.map((alert) => (
                  <div
                    key={alert._id}
                    className={`profile-alert-item ${alert.isActive ? 'active' : 'triggered'}`}
                  >
                    <div className="profile-alert-info">
                      <div className="profile-alert-title" title={alert.productTitle}>
                        {alert.productTitle}
                      </div>
                      <div className="profile-alert-meta">
                        <span>{alert.website}</span>
                        <span>•</span>
                        <span>
                          Target: <strong>₹{alert.targetPrice.toLocaleString('en-IN')}</strong>
                        </span>
                        <span>•</span>
                        {alert.isActive ? (
                          <span className="alert-status-watching">Watching</span>
                        ) : (
                          <span className="alert-status-triggered">
                            Triggered at ₹{(alert.triggeredPrice || alert.targetPrice).toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>
                      {alert.emailPreviewUrl && (
                        <a
                          href={alert.emailPreviewUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="profile-alert-preview-link"
                        >
                          View Email Preview ↗
                        </a>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn-remove-mini-alert"
                      onClick={() => handleDeleteAlert(alert._id)}
                      title="Remove alert"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <button
            className="btn-profile-logout"
            onClick={() => {
              localStorage.removeItem('pricehunt_token')
              if (onLogout) onLogout()
              onClose()
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
            Sign Out
          </button>
        </div>
      </div>
    </div>
  )
}
