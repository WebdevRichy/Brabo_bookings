import React, { useState, useEffect, useCallback, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { formatPrice } from "../data/staysData";
import { useBooking } from "../context/BookingContext";
import { api } from "../api";
import { buildConciergeUrl } from "../utils/whatsapp";
import StayMap from "../components/StayMap";
import PhotoLightbox from "../components/PhotoLightbox";
import AvailabilityCalendar, {
  addDaysISO,
  findNextAvailableRange,
  formatShortDate,
  getTodayISO,
  rangeHasConflict,
} from "../components/AvailabilityCalendar";
import "../styles/stayBookingExtras.css";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5050")
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

export default function StayDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const calendarSectionRef = useRef(null);

  const {
    stays,
    staysLoading,
    refreshStays,
    user,
    setToastMessage,
    currency,
    bookingMode,
    setBookingMode,
    checkIn,
    setCheckIn,
    checkOut,
    setCheckOut,
    guestsCount,
    setGuestsCount,
    nights,
    wishlistIds,
    toggleWishlist,
  } = useBooking();

  const stay = stays.find((item) => item.slug === slug);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Live booked dates from Neon
  const [bookedRanges, setBookedRanges] = useState([]);
  const [bookedDatesLoading, setBookedDatesLoading] = useState(false);

  // Dynamic Guest Reviews state
  const [reviewsList, setReviewsList] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [selectedRating, setSelectedRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState("");

  const fetchReviews = useCallback(async (stayId) => {
    setReviewsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/stays/${stayId}/reviews`);
      if (res.ok) {
        const data = await res.json();
        setReviewsList(Array.isArray(data) ? data : []);
      }
    } catch {
      // Silently keep existing list if offline
    } finally {
      setReviewsLoading(false);
    }
  }, []);

  const fetchBookedDates = useCallback(async (stayId) => {
    setBookedDatesLoading(true);
    try {
      const data = await api.getBookedDates(stayId);
      setBookedRanges(Array.isArray(data) ? data : []);
    } catch {
      setBookedRanges([]);
    } finally {
      setBookedDatesLoading(false);
    }
  }, []);

  useEffect(() => {
    setActivePhotoIndex(0);
    setLightboxOpen(false);
    if (stay?.id) {
      fetchReviews(stay.id);
      fetchBookedDates(stay.id);
    }
  }, [stay?.id, fetchReviews, fetchBookedDates]);

  // Pre-fill form if the signed-in user already reviewed this stay
  const myExistingReview = user
    ? reviewsList.find((r) => Number(r.userId) === Number(user.id))
    : null;

  useEffect(() => {
    if (myExistingReview) {
      setSelectedRating(myExistingReview.rating);
      setReviewComment(myExistingReview.comment || "");
    } else {
      setSelectedRating(5);
      setReviewComment("");
    }
  }, [myExistingReview?.id, stay?.id]);

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!stay || !user) return;

    const token = localStorage.getItem("brabo_token");
    if (!token) {
      setReviewError("Please sign in again to submit a review.");
      return;
    }

    setReviewSubmitting(true);
    setReviewError("");
    try {
      const res = await fetch(`${API_BASE}/api/stays/${stay.id}/reviews`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          rating: selectedRating,
          comment: reviewComment.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not submit review.");
      }

      await Promise.all([fetchReviews(stay.id), refreshStays()]);
      setToastMessage(
        myExistingReview
          ? "Your review has been updated"
          : "Thank you! Your review is now live"
      );
    } catch (err) {
      setReviewError(err.message || "Failed to submit review.");
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleDeleteReview = async (reviewId) => {
    if (!stay) return;
    const token = localStorage.getItem("brabo_token");
    if (!token) return;

    try {
      const res = await fetch(
        `${API_BASE}/api/stays/${stay.id}/reviews/${reviewId}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Could not delete review.");
      }
      await Promise.all([fetchReviews(stay.id), refreshStays()]);
      setToastMessage("Review deleted");
    } catch (err) {
      setReviewError(err.message || "Failed to delete review.");
    }
  };

  if (staysLoading && !stay) {
    return (
      <section className="page-section">
        <div className="container">
          <div className="empty-state">
            <h3>Loading sanctuary...</h3>
            <p>Fetching live availability and property details.</p>
          </div>
        </div>
      </section>
    );
  }

  if (!stay) {
    return (
      <section className="page-section">
        <div className="container">
          <div className="empty-state">
            <h3>Sanctuary not found</h3>
            <p>That property link may have moved or is no longer active.</p>
            <Link to="/explore" className="btn-primary search-cta">
              Back to Explore
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const isWishlisted = wishlistIds.includes(stay.id);
  const photos = stay.gallery?.length ? stay.gallery : [stay.image];
  const baseSubtotal = stay.priceUSD * nights;
  const flightTotal = bookingMode === "packages" ? stay.packageFlightUSD : 0;
  const preTax = baseSubtotal + flightTotal;
  const serviceFee = Math.round(preTax * 0.08);
  const estimatedTotal = preTax + serviceFee;
  const fourWaySplit = Math.round(estimatedTotal / 4);

  const todayStr = getTodayISO();
  const minCheckOut = checkIn ? addDaysISO(checkIn, 1) : addDaysISO(todayStr, 1);

  const hasDateConflict = rangeHasConflict(checkIn, checkOut, bookedRanges);

  const scrollToCalendar = () => {
    calendarSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const handleSelectCalendarRange = (nextIn, nextOut) => {
    setCheckIn(nextIn);
    setCheckOut(nextOut);
    setToastMessage(
      `Dates updated: ${formatShortDate(nextIn)} → ${formatShortDate(nextOut)}`
    );
  };

  const handleFindNextAvailable = () => {
    const nextOpen = findNextAvailableRange(bookedRanges, nights, todayStr);
    if (nextOpen) {
      setCheckIn(nextOpen.checkIn);
      setCheckOut(nextOpen.checkOut);
      setToastMessage(
        `Jumped to next open dates: ${formatShortDate(
          nextOpen.checkIn
        )} → ${formatShortDate(nextOpen.checkOut)}`
      );
    } else {
      setToastMessage("No open window found in the next 6 months.");
    }
  };

  const stayConciergeUrl = buildConciergeUrl(
    [
      `Hi Brabo Concierge, I have a question about ${stay.title} (${stay.location}):`,
      checkIn && checkOut
        ? `• Dates: ${checkIn} → ${checkOut} (${nights} ${
            nights === 1 ? "night" : "nights"
          })`
        : null,
      `• Guests: ${guestsCount}`,
      `• Mode: ${
        bookingMode === "packages" ? "Stay + Flight Bundle" : "Stay Only"
      }`,
      `• Link: ${window.location.href}`,
    ]
      .filter(Boolean)
      .join("\n")
  );

  return (
    <section className="page-section stay-detail-page">
      <div className="container">
        {/* Breadcrumb & Actions */}
        <div className="detail-topbar">
          <Link to="/explore" className="back-link">
            ← Back to Explore
          </Link>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => toggleWishlist(stay.id)}
          >
            {isWishlisted ? "♥ Saved" : "♡ Save Stay"}
          </button>
        </div>

        <div className="detail-header">
          <p className="eyebrow">
            {stay.badge ? `${stay.badge} · ` : ""}
            {stay.category}
          </p>
          <h1 className="detail-title">{stay.title}</h1>
          <p className="detail-submeta">
            {stay.location} ·{" "}
            {stay.reviews > 0
              ? `★ ${Number(stay.rating).toFixed(2)} (${stay.reviews} ${
                  stay.reviews === 1 ? "review" : "reviews"
                })`
              : "New Sanctuary"}{" "}
            · {stay.bedrooms} {stay.bedrooms === 1 ? "Bedroom" : "Bedrooms"} ·
            Up to {stay.maxGuests} Guests
          </p>
        </div>

        {/* GALLERY WITH LIGHTBOX TRIGGER */}
        <div className="detail-gallery">
          <div
            className="detail-main-photo detail-main-photo--interactive"
            onClick={() => setLightboxOpen(true)}
            role="button"
            tabIndex={0}
            aria-label="Open full-screen photo gallery"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setLightboxOpen(true);
              }
            }}
          >
            <img src={photos[activePhotoIndex]} alt={stay.title} />
            <button
              type="button"
              className="gallery-expand-btn"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxOpen(true);
              }}
            >
              View {photos.length > 1 ? `all ${photos.length} photos` : "photo"} ⤢
            </button>
          </div>
          <div className="detail-thumbs">
            {photos.map((photoUrl, idx) => (
              <button
                key={`${photoUrl}-${idx}`}
                type="button"
                className={`thumb-btn ${
                  activePhotoIndex === idx ? "active" : ""
                }`}
                onClick={() => setActivePhotoIndex(idx)}
              >
                <img src={photoUrl} alt={`${stay.title} view ${idx + 1}`} />
              </button>
            ))}
          </div>
        </div>

        {/* TWO-COLUMN CONTENT + STICKY BOOKING WIDGET */}
        <div className="detail-body-grid">
          <div className="detail-info-col">
            <div className="detail-block">
              <h2 className="detail-block-heading">Editorial Overview</h2>
              <p className="detail-description">{stay.description}</p>
              {stay.vibeNote && (
                <p className="detail-vibe-quote">“{stay.vibeNote}”</p>
              )}
            </div>

            {/* VERIFIED FIELD DOSSIER */}
            <div className="detail-block">
              <h2 className="detail-block-heading">
                Verified Infrastructure Dossier
              </h2>
              <div className="dossier-grid">
                <div className="dossier-tile">
                  <span>Tested Wi-Fi</span>
                  <strong>{stay.wifiMbps}</strong>
                </div>
                <div className="dossier-tile">
                  <span>Power Resilience</span>
                  <strong>{stay.powerBackup}</strong>
                </div>
                <div className="dossier-tile">
                  <span>Editor Suite Pick</span>
                  <strong>{stay.bestSuite}</strong>
                </div>
              </div>
            </div>

            {/* AMENITIES */}
            <div className="detail-block">
              <h2 className="detail-block-heading">Included Amenities</h2>
              <div className="amenity-tags">
                {(stay.amenities || []).map((item) => (
                  <span key={item} className="amenity-tag">
                    ✓ {item}
                  </span>
                ))}
              </div>
            </div>

            {/* VISUAL AVAILABILITY CALENDAR */}
            <div
              className="detail-block"
              ref={calendarSectionRef}
              style={{ scrollMarginTop: "96px" }}
            >
              <AvailabilityCalendar
                checkIn={checkIn}
                checkOut={checkOut}
                bookedRanges={bookedRanges}
                loading={bookedDatesLoading}
                onSelectRange={handleSelectCalendarRange}
              />
            </div>

            {/* INTERACTIVE MAP */}
            {stay.coords && (
              <div className="detail-block">
                <StayMap
                  coords={stay.coords}
                  title={stay.title}
                  location={stay.location}
                />
              </div>
            )}

            {/* THINGS TO KNOW (HOUSE RULES, FIELD NOTES & CANCELLATION) */}
            <div className="detail-block">
              <h2 className="detail-block-heading">Things to Know</h2>
              <div className="things-grid">
                <div className="things-card">
                  <h3>House Rules</h3>
                  <ul className="things-list">
                    <li>
                      <strong>Check-in:</strong> After 3:00 PM ·{" "}
                      <strong>Check-out:</strong> Before 11:00 AM
                    </li>
                    <li>
                      <strong>Max occupancy:</strong> {stay.maxGuests}{" "}
                      {stay.maxGuests === 1 ? "guest" : "guests"} (no
                      unregistered overnight visitors)
                    </li>
                    <li>
                      <strong>Quiet hours:</strong> 10:00 PM – 8:00 AM · No
                      indoor smoking or commercial parties
                    </li>
                  </ul>
                </div>

                <div className="things-card">
                  <h3>Good to Know</h3>
                  <ul className="things-list">
                    <li>
                      <strong>Infrastructure:</strong> Field-verified{" "}
                      {stay.wifiMbps || "high-speed Wi-Fi"} with{" "}
                      {stay.powerBackup || "24/7 backup power"}
                    </li>
                    <li>
                      <strong>Arrival transfers:</strong> Add Zero-Friction
                      Airport Pickup (+
                      {formatPrice(stay.arrivalAddonUSD || 150, currency)}) at
                      checkout
                    </li>
                    <li>
                      <strong>Concierge desk:</strong> Direct WhatsApp support
                      from booking confirmation through check-out
                    </li>
                  </ul>
                </div>

                <div className="things-card">
                  <h3>Cancellation &amp; Split-Pay</h3>
                  <ul className="things-list">
                    <li>
                      <strong>Flexible rescheduling:</strong> 0% date-change
                      fees up to 7 days before arrival
                    </li>
                    <li>
                      <strong>Free cancellation:</strong> Full refund when
                      cancelled at least 7 days prior to check-in
                    </li>
                    <li>
                      <strong>48h Group Hold:</strong> Locks the sanctuary while
                      friends pay their shares; incomplete holds release
                      automatically
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* GUEST REVIEWS */}
            <div className="detail-block">
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "0.5rem",
                  marginBottom: "1rem",
                }}
              >
                <h2 className="detail-block-heading" style={{ marginBottom: 0 }}>
                  Guest Reviews{" "}
                  {reviewsList.length > 0 ? `(${reviewsList.length})` : ""}
                </h2>
                {stay.reviews > 0 && (
                  <span
                    style={{
                      fontWeight: 600,
                      color: "var(--accent-terracotta)",
                      fontSize: "0.95rem",
                    }}
                  >
                    ★ {Number(stay.rating).toFixed(2)} average
                  </span>
                )}
              </div>

              {/* REVIEW FORM */}
              {user ? (
                <form
                  onSubmit={handleSubmitReview}
                  style={{
                    padding: "1.25rem",
                    borderRadius: "16px",
                    border: "1px solid rgba(0, 0, 0, 0.08)",
                    background: "rgba(255, 255, 255, 0.6)",
                    marginBottom: "1.5rem",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: "0.5rem",
                      marginBottom: "0.85rem",
                    }}
                  >
                    <strong style={{ fontSize: "0.95rem" }}>
                      {myExistingReview
                        ? "Update Your Rating & Review"
                        : "Rate This Sanctuary"}
                    </strong>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.2rem",
                      }}
                      aria-label="Star rating"
                    >
                      {[1, 2, 3, 4, 5].map((star) => {
                        const active = star <= (hoverRating || selectedRating);
                        return (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setSelectedRating(star)}
                            onMouseEnter={() => setHoverRating(star)}
                            onMouseLeave={() => setHoverRating(0)}
                            style={{
                              background: "none",
                              border: "none",
                              cursor: "pointer",
                              fontSize: "1.45rem",
                              lineHeight: 1,
                              padding: "0.15rem",
                              color: active
                                ? "var(--accent-terracotta)"
                                : "#d4cfc7",
                              transition: "transform 0.12s ease",
                            }}
                            aria-label={`Rate ${star} out of 5`}
                          >
                            ★
                          </button>
                        );
                      })}
                      <span
                        style={{
                          marginLeft: "0.4rem",
                          fontSize: "0.82rem",
                          color: "var(--text-muted)",
                        }}
                      >
                        {selectedRating}/5
                      </span>
                    </div>
                  </div>

                  <div className="field-box" style={{ marginBottom: "0.85rem" }}>
                    <label htmlFor="stay-review-comment">
                      Your Experience (Optional)
                    </label>
                    <textarea
                      id="stay-review-comment"
                      rows={3}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Share notes on the architecture, Wi-Fi, hospitality, or sunset views..."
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

                  {reviewError && (
                    <p
                      style={{
                        color: "var(--accent-terracotta)",
                        fontSize: "0.84rem",
                        fontWeight: 600,
                        marginBottom: "0.75rem",
                      }}
                    >
                      {reviewError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={reviewSubmitting}
                    style={{ padding: "0.65rem 1.35rem", fontSize: "0.88rem" }}
                  >
                    {reviewSubmitting
                      ? "Saving..."
                      : myExistingReview
                      ? "Update Review"
                      : "Post Review"}
                  </button>
                </form>
              ) : (
                <p
                  style={{
                    fontSize: "0.9rem",
                    color: "var(--text-muted)",
                    marginBottom: "1.25rem",
                    padding: "1rem 1.2rem",
                    borderRadius: "12px",
                    border: "1px dashed rgba(0, 0, 0, 0.14)",
                  }}
                >
                  Sign in from the top navigation bar to rate this sanctuary and
                  leave a review.
                </p>
              )}

              {/* REVIEWS LIST */}
              {reviewsLoading ? (
                <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
                  Loading guest reviews...
                </p>
              ) : reviewsList.length === 0 ? (
                <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
                  No written guest reviews yet. Be the first to rate {stay.title}.
                </p>
              ) : (
                <div style={{ display: "grid", gap: "1rem" }}>
                  {reviewsList.map((rev) => {
                    const canDelete =
                      user &&
                      (Number(user.id) === Number(rev.userId) ||
                        user.role === "admin");

                    return (
                      <article
                        key={rev.id}
                        style={{
                          padding: "1.1rem 1.25rem",
                          borderRadius: "14px",
                          border: "1px solid rgba(0, 0, 0, 0.08)",
                          background: "#fff",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            flexWrap: "wrap",
                            gap: "0.5rem",
                            marginBottom: "0.45rem",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "0.55rem",
                              flexWrap: "wrap",
                            }}
                          >
                            <strong style={{ fontSize: "0.94rem" }}>
                              {rev.guestName}
                            </strong>
                            {rev.verifiedGuest && (
                              <span
                                style={{
                                  fontSize: "0.72rem",
                                  fontWeight: 600,
                                  padding: "0.18rem 0.55rem",
                                  borderRadius: "999px",
                                  background: "rgba(198, 93, 59, 0.12)",
                                  color: "var(--accent-terracotta)",
                                }}
                              >
                                ✓ Verified Guest
                              </span>
                            )}
                            <span
                              style={{
                                fontSize: "0.78rem",
                                color: "var(--text-muted)",
                              }}
                            >
                              {new Date(rev.createdAt).toLocaleDateString(
                                undefined,
                                {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                }
                              )}
                            </span>
                          </div>

                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "0.75rem",
                            }}
                          >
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
                            {canDelete && (
                              <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => handleDeleteReview(rev.id)}
                                style={{
                                  padding: "0.2rem 0.6rem",
                                  fontSize: "0.74rem",
                                }}
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </div>

                        {rev.comment && (
                          <p
                            style={{
                              margin: 0,
                              fontSize: "0.92rem",
                              lineHeight: 1.55,
                              color: "var(--text-main)",
                            }}
                          >
                            {rev.comment}
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT STICKY BOOKING CARD */}
          <aside className="detail-booking-card">
            <div className="booking-card-price">
              <strong>{formatPrice(stay.priceUSD, currency)}</strong>{" "}
              <span>/ night</span>
            </div>

            <div className="mode-tabs" style={{ marginBottom: "1rem" }}>
              <button
                type="button"
                className={bookingMode === "stays" ? "active" : ""}
                onClick={() => setBookingMode("stays")}
              >
                Stay Only
              </button>
              <button
                type="button"
                className={bookingMode === "packages" ? "active" : ""}
                onClick={() => setBookingMode("packages")}
              >
                + Flight Bundle
              </button>
            </div>

            <div className="detail-inputs-stack">
              <div className="field-box">
                <label htmlFor="detail-checkin">Check-In</label>
                <input
                  id="detail-checkin"
                  type="date"
                  min={todayStr}
                  value={checkIn}
                  onChange={(e) => {
                    const nextIn = e.target.value;
                    setCheckIn(nextIn);
                    if (nextIn && checkOut <= nextIn) {
                      setCheckOut(addDaysISO(nextIn, 1));
                    }
                  }}
                />
              </div>

              <div className="field-box">
                <label htmlFor="detail-checkout">Check-Out</label>
                <input
                  id="detail-checkout"
                  type="date"
                  min={minCheckOut}
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                />
              </div>

              <div className="field-box">
                <label htmlFor="detail-guests">Guests</label>
                <select
                  id="detail-guests"
                  value={guestsCount}
                  onChange={(e) => setGuestsCount(Number(e.target.value))}
                >
                  <option value={1}>1 Guest</option>
                  <option value={2}>2 Guests</option>
                  <option value={3}>3 Guests</option>
                  <option value={4}>4 Guests</option>
                  <option value={6}>6 Guests</option>
                </select>
              </div>
            </div>

            {hasDateConflict && (
              <div className="booking-conflict-box">
                <strong>Selected dates are unavailable.</strong> Those nights
                overlap an existing reservation on this sanctuary.
                <div className="booking-conflict-actions">
                  <button
                    type="button"
                    className="booking-conflict-btn"
                    onClick={handleFindNextAvailable}
                  >
                    Find Next Open Dates
                  </button>
                  <button
                    type="button"
                    className="booking-conflict-btn"
                    onClick={scrollToCalendar}
                  >
                    View Calendar
                  </button>
                </div>
              </div>
            )}

            <div className="summary-card" style={{ marginTop: "1rem" }}>
              <div className="summary-row">
                <span>
                  {formatPrice(stay.priceUSD, currency)} × {nights}{" "}
                  {nights === 1 ? "night" : "nights"}
                </span>
                <span>{formatPrice(baseSubtotal, currency)}</span>
              </div>
              {bookingMode === "packages" && (
                <div className="summary-row">
                  <span>Return Flight Inclusion</span>
                  <span>{formatPrice(stay.packageFlightUSD, currency)}</span>
                </div>
              )}
              <div className="summary-row">
                <span>Concierge &amp; Taxes (8%)</span>
                <span>{formatPrice(serviceFee, currency)}</span>
              </div>
              <div className="summary-row total">
                <span>Est. Total ({currency})</span>
                <span>{formatPrice(estimatedTotal, currency)}</span>
              </div>
              <div
                className="summary-row"
                style={{
                  color: "var(--accent-terracotta)",
                  fontWeight: 600,
                  fontSize: "0.82rem",
                  paddingTop: "0.25rem",
                }}
              >
                <span>Or split 4 ways</span>
                <span>From {formatPrice(fourWaySplit, currency)} / guest</span>
              </div>
            </div>

            <button
              type="button"
              className="btn-primary"
              disabled={hasDateConflict}
              style={{
                width: "100%",
                opacity: hasDateConflict ? 0.55 : 1,
                cursor: hasDateConflict ? "not-allowed" : "pointer",
              }}
              onClick={() => navigate(`/checkout/${stay.slug}`)}
            >
              {hasDateConflict
                ? "Choose Open Dates to Continue"
                : "Continue to Checkout →"}
            </button>

            <a
              href={stayConciergeUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-ghost"
              style={{
                width: "100%",
                display: "block",
                textAlign: "center",
                marginTop: "0.6rem",
                boxSizing: "border-box",
              }}
            >
              Ask Concierge on WhatsApp ↗
            </a>

            <p
              style={{
                fontSize: "0.76rem",
                color: "var(--text-muted)",
                textAlign: "center",
                marginTop: "0.75rem",
              }}
            >
              Free cancellation up to 7 days prior · 48h group split-pay available
            </p>
          </aside>
        </div>
      </div>

      {/* FULL-SCREEN PHOTO LIGHTBOX */}
      <PhotoLightbox
        photos={photos}
        title={stay.title}
        isOpen={lightboxOpen}
        activeIndex={activePhotoIndex}
        onChangeIndex={setActivePhotoIndex}
        onClose={() => setLightboxOpen(false)}
      />

      {/* STICKY MOBILE RESERVE BAR */}
      <div className="mobile-reserve-bar" role="region" aria-label="Quick reserve">
        <button
          type="button"
          className="mobile-reserve-info"
          onClick={scrollToCalendar}
        >
          <strong className="mobile-reserve-price">
            {formatPrice(estimatedTotal, currency)}{" "}
            <span>· {nights}n total</span>
          </strong>
          <span className="mobile-reserve-dates">
            {hasDateConflict
              ? "Dates unavailable · Tap to change"
              : `${formatShortDate(checkIn)} → ${formatShortDate(
                  checkOut
                )} · Edit dates`}
          </span>
        </button>

        <button
          type="button"
          className="btn-primary mobile-reserve-cta"
          onClick={() => {
            if (hasDateConflict) {
              scrollToCalendar();
            } else {
              navigate(`/checkout/${stay.slug}`);
            }
          }}
        >
          {hasDateConflict ? "Pick Dates" : "Reserve →"}
        </button>
      </div>
    </section>
  );
}