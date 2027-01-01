import React, { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useBooking } from "../context/BookingContext";
import { api } from "../api";
import { buildConciergeUrl } from "../utils/whatsapp";

const HUB_CITIES = [
  "Lagos",
  "Abuja",
  "London",
  "Lisbon",
  "Dubai",
  "Johannesburg",
  "Nairobi",
  "New York",
  "Paris",
  "Other",
];

function getInitials(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "BB";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function ProfilePage() {
  const {
    user,
    currency,
    savedTrips,
    wishlistIds,
    updateProfile,
    changePassword,
    logoutUser,
    refreshStays,
    setToastMessage,
  } = useBooking();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("details");

  // Personal Details state
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [homeCity, setHomeCity] = useState("Lagos");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [savingDetails, setSavingDetails] = useState(false);

  // Travel & Concierge Preferences state
  const [preferredCurrency, setPreferredCurrency] = useState(currency || "USD");
  const [defaultGuests, setDefaultGuests] = useState(2);
  const [defaultAirportPickup, setDefaultAirportPickup] = useState(false);
  const [defaultArrivalNotes, setDefaultArrivalNotes] = useState("");
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Security / Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  // My Reviews state
  const [myReviews, setMyReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    const prefs = user.preferences || {};
    setName(user.name || "");
    setWhatsapp(user.whatsapp || "");
    setHomeCity(prefs.homeCity || "Lagos");
    setEmergencyContact(prefs.emergencyContact || "");
    setPreferredCurrency(prefs.preferredCurrency || currency || "USD");
    setDefaultGuests(Number(prefs.defaultGuests || 2));
    setDefaultAirportPickup(Boolean(prefs.defaultAirportPickup));
    setDefaultArrivalNotes(prefs.defaultArrivalNotes || "");
  }, [user, currency]);

  useEffect(() => {
    if (!user?.id || !localStorage.getItem("brabo_token")) return;
    let active = true;
    setReviewsLoading(true);
    api
      .getMyReviews()
      .then((data) => {
        if (active && Array.isArray(data)) setMyReviews(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setReviewsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  const memberSince = user.createdAt || user.created_at;
  const memberSinceLabel = memberSince
    ? new Date(memberSince).toLocaleDateString(undefined, {
        month: "long",
        year: "numeric",
      })
    : "Atelier Member";

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    setSavingDetails(true);
    try {
      await updateProfile({
        name: name.trim(),
        whatsapp: whatsapp.trim(),
        preferences: {
          homeCity,
          emergencyContact: emergencyContact.trim(),
        },
      });
    } catch (err) {
      setToastMessage(err.message || "Could not update profile.");
    } finally {
      setSavingDetails(false);
    }
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      await updateProfile({
        preferences: {
          preferredCurrency,
          defaultGuests: Number(defaultGuests),
          defaultAirportPickup,
          defaultArrivalNotes: defaultArrivalNotes.trim(),
        },
      });
    } catch (err) {
      setToastMessage(err.message || "Could not save travel preferences.");
    } finally {
      setSavingPrefs(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError("");
    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPasswordError(err.message || "Failed to update password.");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteReview = async (review) => {
    if (!window.confirm(`Delete your review of "${review.stayTitle}"?`)) return;
    try {
      await api.deleteReview(review.stayId, review.id);
      setMyReviews((prev) => prev.filter((r) => r.id !== review.id));
      await refreshStays();
      setToastMessage("Review deleted");
    } catch (err) {
      setToastMessage(err.message || "Could not delete review.");
    }
  };

  const handleSignOut = () => {
    logoutUser();
    navigate("/");
  };

  const conciergeHelpUrl = buildConciergeUrl(
    `Hi Brabo Concierge, this is ${user.name} (${user.email}). I'd like assistance with my traveler account.`
  );

  return (
    <section className="page-section">
      <div className="container" style={{ maxWidth: "980px" }}>
        {/* PROFILE HEADER CARD */}
        <div
          className="checkout-card"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "1.25rem",
            marginBottom: "1.75rem",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: "50%",
                background: "#1e1e1e",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "1.25rem",
                fontWeight: 700,
                letterSpacing: "0.04em",
                flexShrink: 0,
              }}
            >
              {getInitials(user.name)}
            </div>

            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  flexWrap: "wrap",
                  marginBottom: "0.2rem",
                }}
              >
                <span className="eyebrow" style={{ margin: 0 }}>
                  {user.role === "admin" ? "Executive Admin" : "Atelier Member"}
                </span>
                {user.authProvider === "google" && (
                  <span
                    style={{
                      fontSize: "0.72rem",
                      fontWeight: 600,
                      padding: "0.15rem 0.55rem",
                      borderRadius: "999px",
                      background: "#f1efe9",
                      color: "#444",
                    }}
                  >
                    Google Verified
                  </span>
                )}
              </div>
              <h1
                className="detail-title"
                style={{ fontSize: "1.85rem", margin: 0 }}
              >
                {user.name}
              </h1>
              <p
                style={{
                  margin: "0.25rem 0 0",
                  fontSize: "0.86rem",
                  color: "var(--text-muted)",
                }}
              >
                {user.email} · Member since {memberSinceLabel}
              </p>
            </div>
          </div>

          <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
            {user.role === "admin" && (
              <Link to="/admin" className="btn-primary search-cta">
                Admin Console
              </Link>
            )}
            <a
              href={conciergeHelpUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-ghost"
            >
              Concierge ↗
            </a>
            <button
              type="button"
              className="btn-ghost"
              onClick={handleSignOut}
            >
              Sign Out
            </button>
          </div>
        </div>

        {/* QUICK ACTIVITY STATS */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: "0.85rem",
            marginBottom: "1.75rem",
          }}
        >
          <Link
            to="/trips"
            className="checkout-card"
            style={{
              marginBottom: 0,
              textDecoration: "none",
              color: "inherit",
              padding: "1.1rem 1.25rem",
            }}
          >
            <span
              style={{
                fontSize: "0.75rem",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: "var(--text-muted)",
              }}
            >
              Active Trips
            </span>
            <strong
              style={{
                display: "block",
                fontSize: "1.6rem",
                marginTop: "0.2rem",
              }}
            >
              {savedTrips.length}
            </strong>
          </Link>

          <Link
            to="/saved"
            className="checkout-card"
            style={{
              marginBottom: 0,
              textDecoration: "none",
              color: "inherit",
              padding: "1.1rem 1.25rem",
            }}
          >
            <span
              style={{
                fontSize: "0.75rem",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: "var(--text-muted)",
              }}
            >
              Saved Stays
            </span>
            <strong
              style={{
                display: "block",
                fontSize: "1.6rem",
                marginTop: "0.2rem",
              }}
            >
              {wishlistIds.length}
            </strong>
          </Link>

          <button
            type="button"
            onClick={() => setActiveTab("reviews")}
            className="checkout-card"
            style={{
              marginBottom: 0,
              textAlign: "left",
              cursor: "pointer",
              padding: "1.1rem 1.25rem",
              fontFamily: "inherit",
            }}
          >
            <span
              style={{
                fontSize: "0.75rem",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: "var(--text-muted)",
              }}
            >
              My Reviews
            </span>
            <strong
              style={{
                display: "block",
                fontSize: "1.6rem",
                marginTop: "0.2rem",
              }}
            >
              {myReviews.length}
            </strong>
          </button>

          <div
            className="checkout-card"
            style={{ marginBottom: 0, padding: "1.1rem 1.25rem" }}
          >
            <span
              style={{
                fontSize: "0.75rem",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: "var(--text-muted)",
              }}
            >
              Billing Currency
            </span>
            <strong
              style={{
                display: "block",
                fontSize: "1.6rem",
                marginTop: "0.2rem",
                color: "var(--accent-terracotta)",
              }}
            >
              {currency}
            </strong>
          </div>
        </div>

        {/* PROFILE NAVIGATION TABS */}
        <div
          style={{
            display: "flex",
            gap: "0.5rem",
            borderBottom: "1px solid #e6e1d8",
            marginBottom: "1.5rem",
            overflowX: "auto",
          }}
        >
          {[
            { id: "details", label: "Personal Details" },
            { id: "preferences", label: "Travel & Concierge" },
            { id: "reviews", label: `My Reviews (${myReviews.length})` },
            { id: "security", label: "Security" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: "0.75rem 1.1rem",
                border: "none",
                background: "transparent",
                cursor: "pointer",
                fontSize: "0.9rem",
                fontWeight: activeTab === tab.id ? 600 : 400,
                color:
                  activeTab === tab.id
                    ? "var(--accent-terracotta)"
                    : "var(--text-muted)",
                borderBottom:
                  activeTab === tab.id
                    ? "2px solid var(--accent-terracotta)"
                    : "2px solid transparent",
                whiteSpace: "nowrap",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: PERSONAL DETAILS */}
        {activeTab === "details" && (
          <form onSubmit={handleSaveDetails} className="checkout-card">
            <h2 className="detail-block-heading">Personal Details</h2>
            <p
              style={{
                fontSize: "0.88rem",
                color: "var(--text-muted)",
                marginBottom: "1.25rem",
              }}
            >
              Used on your check-in vouchers, split-pay invites, and WhatsApp
              concierge handoffs.
            </p>

            <div className="form-two-col" style={{ marginBottom: "1rem" }}>
              <div className="field-box">
                <label htmlFor="profile-name">Full Name</label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="field-box">
                <label htmlFor="profile-email">Email Address (Verified)</label>
                <input
                  id="profile-email"
                  type="email"
                  value={user.email}
                  disabled
                  style={{ opacity: 0.7, cursor: "not-allowed" }}
                />
              </div>
            </div>

            <div className="form-two-col" style={{ marginBottom: "1rem" }}>
              <div className="field-box">
                <label htmlFor="profile-wa">WhatsApp Number</label>
                <input
                  id="profile-wa"
                  type="tel"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="+234 800 000 0000"
                />
              </div>

              <div className="field-box">
                <label htmlFor="profile-city">Departure Hub City</label>
                <select
                  id="profile-city"
                  value={homeCity}
                  onChange={(e) => setHomeCity(e.target.value)}
                >
                  {HUB_CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field-box" style={{ marginBottom: "1.25rem" }}>
              <label htmlFor="profile-emergency">
                Emergency Contact (Optional)
              </label>
              <input
                id="profile-emergency"
                type="text"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                placeholder="Name & phone number (e.g. Tunde · +234 801 234 5678)"
              />
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={savingDetails}
            >
              {savingDetails ? "Saving..." : "Save Personal Details"}
            </button>
          </form>
        )}

        {/* TAB 2: TRAVEL & CONCIERGE PREFERENCES */}
        {activeTab === "preferences" && (
          <form onSubmit={handleSavePreferences} className="checkout-card">
            <h2 className="detail-block-heading">
              Travel &amp; Concierge Preferences
            </h2>
            <p
              style={{
                fontSize: "0.88rem",
                color: "var(--text-muted)",
                marginBottom: "1.25rem",
              }}
            >
              Saved preferences speed up checkout and help our concierge prepare
              each sanctuary before you land.
            </p>

            <div className="summary-card" style={{ marginBottom: "1.25rem" }}>
              <div className="summary-row">
                <span>Preferred Billing Currency</span>
                <div className="currency-pill">
                  <button
                    type="button"
                    className={preferredCurrency === "USD" ? "active" : ""}
                    onClick={() => setPreferredCurrency("USD")}
                  >
                    USD
                  </button>
                  <button
                    type="button"
                    className={preferredCurrency === "EUR" ? "active" : ""}
                    onClick={() => setPreferredCurrency("EUR")}
                  >
                    EUR
                  </button>
                </div>
              </div>

              <div className="summary-row">
                <span>Default Airport Pickup</span>
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    cursor: "pointer",
                    fontSize: "0.88rem",
                    fontWeight: 600,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={defaultAirportPickup}
                    onChange={(e) => setDefaultAirportPickup(e.target.checked)}
                  />
                  {defaultAirportPickup ? "Auto-select at checkout" : "Off"}
                </label>
              </div>
            </div>

            <div className="field-box" style={{ marginBottom: "1rem" }}>
              <label htmlFor="profile-guests">Typical Party Size</label>
              <select
                id="profile-guests"
                value={defaultGuests}
                onChange={(e) => setDefaultGuests(Number(e.target.value))}
              >
                <option value={1}>Solo Traveler (1 Guest)</option>
                <option value={2}>Couple / Duo (2 Guests)</option>
                <option value={3}>Small Group (3 Guests)</option>
                <option value={4}>Group Escape (4 Guests)</option>
                <option value={6}>Large Villa Group (6+ Guests)</option>
              </select>
            </div>

            <div className="field-box" style={{ marginBottom: "1.25rem" }}>
              <label htmlFor="profile-notes">
                Default Arrival &amp; Concierge Notes
              </label>
              <textarea
                id="profile-notes"
                rows={3}
                value={defaultArrivalNotes}
                onChange={(e) => setDefaultArrivalNotes(e.target.value)}
                placeholder="e.g. Prefer late check-in when available, quiet workspace for calls, non-smoking suites..."
                style={{
                  width: "100%",
                  resize: "vertical",
                  border: "none",
                  outline: "none",
                  background: "transparent",
                  fontFamily: "inherit",
                  fontSize: "0.92rem",
                }}
              />
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={savingPrefs}
            >
              {savingPrefs ? "Saving..." : "Save Travel Preferences"}
            </button>
          </form>
        )}

        {/* TAB 3: MY REVIEWS */}
        {activeTab === "reviews" && (
          <div className="checkout-card">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "0.5rem",
                marginBottom: "1rem",
              }}
            >
              <h2 className="detail-block-heading" style={{ marginBottom: 0 }}>
                Reviews You&apos;ve Published ({myReviews.length})
              </h2>
              <Link to="/trips" className="back-link">
                View My Trips →
              </Link>
            </div>

            {reviewsLoading ? (
              <p style={{ color: "var(--text-muted)" }}>
                Loading your reviews...
              </p>
            ) : myReviews.length === 0 ? (
              <div className="empty-state" style={{ margin: 0 }}>
                <h3>No reviews written yet</h3>
                <p>
                  After staying at any Brabo sanctuary, your ratings and guest
                  notes appear here.
                </p>
                <Link to="/explore" className="btn-primary search-cta">
                  Explore Sanctuaries
                </Link>
              </div>
            ) : (
              <div style={{ display: "grid", gap: "0.9rem" }}>
                {myReviews.map((rev) => (
                  <article
                    key={rev.id}
                    style={{
                      display: "flex",
                      gap: "1rem",
                      alignItems: "flex-start",
                      flexWrap: "wrap",
                      padding: "1rem",
                      borderRadius: "14px",
                      border: "1px solid rgba(0, 0, 0, 0.08)",
                      background: "#faf8f5",
                    }}
                  >
                    <img
                      src={rev.stayImage}
                      alt={rev.stayTitle}
                      style={{
                        width: 84,
                        height: 64,
                        borderRadius: "10px",
                        objectFit: "cover",
                        background: "#eae4dc",
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          flexWrap: "wrap",
                          gap: "0.4rem",
                        }}
                      >
                        <Link
                          to={`/stay/${rev.staySlug}`}
                          style={{
                            fontWeight: 700,
                            color: "var(--text-main)",
                            textDecoration: "none",
                          }}
                        >
                          {rev.stayTitle}
                        </Link>
                        <span
                          style={{
                            color: "var(--accent-terracotta)",
                            fontWeight: 700,
                            fontSize: "0.9rem",
                          }}
                        >
                          {"★".repeat(rev.rating)}
                          {"☆".repeat(5 - rev.rating)}
                        </span>
                      </div>
                      <small
                        style={{
                          display: "block",
                          color: "var(--text-muted)",
                          marginBottom: "0.45rem",
                        }}
                      >
                        {rev.stayLocation} ·{" "}
                        {new Date(rev.createdAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </small>
                      {rev.comment && (
                        <p
                          style={{
                            margin: "0 0 0.65rem",
                            fontSize: "0.9rem",
                            lineHeight: 1.5,
                          }}
                        >
                          {rev.comment}
                        </p>
                      )}
                      <div style={{ display: "flex", gap: "0.6rem" }}>
                        <Link
                          to={`/stay/${rev.staySlug}`}
                          className="concierge-link"
                          style={{ fontSize: "0.8rem" }}
                        >
                          Edit on Listing →
                        </Link>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => handleDeleteReview(rev)}
                          style={{
                            padding: "0.2rem 0.65rem",
                            fontSize: "0.76rem",
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: SECURITY */}
        {activeTab === "security" && (
          <div className="checkout-card">
            <h2 className="detail-block-heading">Account Security</h2>

            {user.authProvider === "google" ? (
              <div
                style={{
                  padding: "1rem 1.2rem",
                  borderRadius: "12px",
                  background: "#faf8f5",
                  border: "1px solid #e6e1d8",
                  marginBottom: "1.25rem",
                }}
              >
                <strong style={{ display: "block", marginBottom: "0.25rem" }}>
                  Signed in with Google
                </strong>
                <p
                  style={{
                    margin: 0,
                    fontSize: "0.88rem",
                    color: "var(--text-muted)",
                  }}
                >
                  Your password and 2-step verification are managed directly
                  through your Google account ({user.email}).
                </p>
              </div>
            ) : (
              <form
                onSubmit={handlePasswordSubmit}
                className="detail-inputs-stack"
                style={{ maxWidth: 440, marginBottom: "1.5rem" }}
              >
                <div className="field-box">
                  <label htmlFor="sec-current">Current Password</label>
                  <input
                    id="sec-current"
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </div>
                <div className="field-box">
                  <label htmlFor="sec-new">New Password</label>
                  <input
                    id="sec-new"
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                  />
                </div>
                <div className="field-box">
                  <label htmlFor="sec-confirm">Confirm New Password</label>
                  <input
                    id="sec-confirm"
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>

                {passwordError && (
                  <p
                    style={{
                      margin: 0,
                      color: "var(--accent-terracotta)",
                      fontSize: "0.85rem",
                      fontWeight: 600,
                    }}
                  >
                    {passwordError}
                  </p>
                )}

                <button
                  type="submit"
                  className="btn-primary"
                  disabled={savingPassword}
                >
                  {savingPassword ? "Updating..." : "Update Password"}
                </button>
              </form>
            )}

            <div
              style={{
                borderTop: "1px solid #f0ece4",
                paddingTop: "1.1rem",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "0.75rem",
              }}
            >
              <div>
                <strong style={{ fontSize: "0.92rem" }}>Active Session</strong>
                <p
                  style={{
                    margin: "0.2rem 0 0",
                    fontSize: "0.82rem",
                    color: "var(--text-muted)",
                  }}
                >
                  Sign out of Brabo Bookings on this browser.
                </p>
              </div>
              <button
                type="button"
                className="btn-ghost"
                onClick={handleSignOut}
              >
                Sign Out
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}