import React, { useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { STAYS_DATA, formatPrice } from "../data/staysData";
import { useBooking } from "../context/BookingContext";
import StayMap from "../components/StayMap";

export default function StayDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const stay = STAYS_DATA.find((item) => item.slug === slug);

  const {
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

  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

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

  const todayStr = new Date().toISOString().slice(0, 10);

const getNextDay = (dateStr) => {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
};

const minCheckOut = checkIn ? getNextDay(checkIn) : getNextDay(todayStr);

  return (
    <section className="page-section">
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
            {stay.location} · ★ {stay.rating} ({stay.reviews} verified reviews) ·{" "}
            {stay.bedrooms} {stay.bedrooms === 1 ? "Bedroom" : "Bedrooms"} · Up
            to {stay.maxGuests} Guests
          </p>
        </div>

        {/* GALLERY */}
        <div className="detail-gallery">
          <div className="detail-main-photo">
            <img src={photos[activePhotoIndex]} alt={stay.title} />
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
              <p className="detail-vibe-quote">“{stay.vibeNote}”</p>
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
                {stay.amenities.map((item) => (
                  <span key={item} className="amenity-tag">
                    ✓ {item}
                  </span>
                ))}
              </div>
            </div>

            {/* INTERACTIVE MAP */}
            <div className="detail-block">
              <StayMap
                coords={stay.coords}
                title={stay.title}
                location={stay.location}
              />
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
                      setCheckOut(getNextDay(nextIn));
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
              style={{ width: "100%" }}
              onClick={() => navigate(`/checkout/${stay.slug}`)}
            >
              Continue to Checkout →
            </button>

            <p
              style={{
                fontSize: "0.76rem",
                color: "var(--text-muted)",
                textAlign: "center",
                marginTop: "0.75rem",
              }}
            >
              0% rescheduling fees · 48h group split-pay available
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}