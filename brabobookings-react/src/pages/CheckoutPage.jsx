import React, { useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { formatPrice } from "../data/staysData";
import { useBooking } from "../context/BookingContext";

export default function CheckoutPage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const {
    stays,
    staysLoading,
    currency,
    bookingMode,
    checkIn,
    checkOut,
    guestsCount,
    nights,
    user,
    createBooking,
    setToastMessage,
  } = useBooking();

  const stay = stays.find((item) => item.slug === slug);

  const [fullName, setFullName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [whatsapp, setWhatsapp] = useState(user?.whatsapp || "");
  const [specialRequest, setSpecialRequest] = useState("");
  const [includeArrival, setIncludeArrival] = useState(true);
  const [bookingError, setBookingError] = useState("");
  const [splitCount, setSplitCount] = useState(1);
  const [paymentRail, setPaymentRail] = useState("stripe");
  const [submitting, setSubmitting] = useState(false);

  if (staysLoading && !stay) {
    return (
      <section className="page-section">
        <div className="container">
          <div className="empty-state">
            <h3>Loading checkout...</h3>
            <p>Preparing your reservation details.</p>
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
            <h3>Stay not found for checkout</h3>
            <Link to="/explore" className="btn-primary search-cta">
              Browse Sanctuaries
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const baseSubtotal = stay.priceUSD * nights;
  const flightCost = bookingMode === "packages" ? stay.packageFlightUSD : 0;
  const arrivalCost = includeArrival ? stay.arrivalAddonUSD : 0;
  const preTax = baseSubtotal + flightCost + arrivalCost;
  const serviceFee = Math.round(preTax * 0.08);
  const totalUSD = preTax + serviceFee;
  const perPersonUSD = Math.round(totalUSD / splitCount);

  const handleCopySplitLink = () => {
    const shareText = `Join my Brabo Bookings trip to ${stay.title} (${checkIn} -> ${checkOut}). Your ${splitCount}-way split share is ${formatPrice(
      perPersonUSD,
      currency
    )}: ${window.location.href}`;
    navigator.clipboard?.writeText(shareText);
    setToastMessage("Group split-pay invite copied to clipboard");
  };

  const handlePlaceBooking = async (e) => {
    e.preventDefault();
    setBookingError("");
    setSubmitting(true);

    try {
      const payload = {
        stayId: stay.id,
        guestName: fullName.trim(),
        guestEmail: email.trim(),
        guestWhatsapp: whatsapp.trim(),
        arrivalNotes: specialRequest.trim(),
        bookingMode,
        checkIn,
        checkOut,
        nights,
        guestsCount,
        arrivalAddon: includeArrival,
        totalUSD,
        currencyPaid: currency,
        splitCount,
        perPersonUSD,
        paymentRail,
      };

      const confirmedTrip = await createBooking(payload, stay);
      navigate(`/confirmation/${confirmedTrip.bookingId}`);
    } catch (err) {
      setBookingError(err.message || "Could not complete booking.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="page-section">
      <div className="container">
        <div className="-topbar">
          <Link to={`/stay/${stay.slug}`} className="back-link">
            ← Back to {stay.title}
          </Link>
          <span className="eyebrow" style={{ marginBottom: 0 }}>
            Encrypted Direct Reservation
          </span>
        </div>

        <h1 className="detail-title" style={{ marginBottom: "1.75rem" }}>
          Confirm Your Itinerary
        </h1>

        <div className="checkout-grid">
          <form className="checkout-form-col" onSubmit={handlePlaceBooking}>
            <div className="checkout-card">
              <h2 className="detail-block-heading">1. Primary Guest Details</h2>

              <div className="form-two-col">
                <div className="field-box">
                  <label htmlFor="guest-name">Full Legal Name</label>
                  <input
                    id="guest-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Tunde Bakare"
                  />
                </div>

                <div className="field-box">
                  <label htmlFor="guest-email">Confirmation Email</label>
                  <input
                    id="guest-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                  />
                </div>
              </div>

              <div className="form-two-col" style={{ marginTop: "0.85rem" }}>
                <div className="field-box">
                  <label htmlFor="guest-wa">WhatsApp Number (Concierge)</label>
                  <input
                    id="guest-wa"
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+234 800 000 0000"
                  />
                </div>

                <div className="field-box">
                  <label htmlFor="guest-notes">Arrival Flight / Notes</label>
                  <input
                    id="guest-notes"
                    type="text"
                    value={specialRequest}
                    onChange={(e) => setSpecialRequest(e.target.value)}
                    placeholder="Flight number, dietary needs..."
                  />
                </div>
              </div>
            </div>

            <div className="checkout-card">
              <h2 className="detail-block-heading">2. Door-to-Villa Logistics</h2>
              <label className="addon-toggle" style={{ marginBottom: 0 }}>
                <div>
                  <strong style={{ display: "block", fontSize: "0.92rem" }}>
                    Zero-Friction Arrival (+
                    {formatPrice(stay.arrivalAddonUSD, currency)})
                  </strong>
                  <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                    Private airport tarmac/terminal pickup, luggage handling, and local eSIM readiness.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={includeArrival}
                  onChange={(e) => setIncludeArrival(e.target.checked)}
                />
              </label>
            </div>

            <div className="checkout-card">
              <h2 className="detail-block-heading">3. Group Split-Pay Option</h2>
              <p
                style={{
                  fontSize: "0.85rem",
                  color: "var(--text-muted)",
                  marginBottom: "0.85rem",
                }}
              >
                Traveling with friends? Lock the villa for 48 hours and split the
                invoice evenly without fronting the full bill.
              </p>

              <div className="split-controls">
                <div className="split-pills">
                  {[1, 2, 3, 4].map((count) => (
                    <button
                      key={count}
                      type="button"
                      className={`split-pill ${splitCount === count ? "active" : ""}`}
                      onClick={() => setSplitCount(count)}
                    >
                      {count === 1 ? "Pay in Full" : `Split ${count} Ways`}
                    </button>
                  ))}
                </div>

                {splitCount > 1 && (
                  <button
                    type="button"
                    className="split-share-btn"
                    onClick={handleCopySplitLink}
                  >
                    <span aria-hidden="true">⧉</span> Copy Group Invite Link
                  </button>
                )}
              </div>
            </div>

            <div className="checkout-card">
              <h2 className="detail-block-heading">4. Settlement Method</h2>
              <div className="rail-grid">
                <button
                  type="button"
                  className={`rail-option ${paymentRail === "paystack" ? "active" : ""}`}
                  onClick={() => setPaymentRail("paystack")}
                >
                  <strong>Paystack (NGN / Local Cards)</strong>
                  <span>Instant Bank Transfer, USSD &amp; Verve/Mastercard</span>
                </button>

                <button
                  type="button"
                  className={`rail-option ${paymentRail === "stripe" ? "active" : ""}`}
                  onClick={() => setPaymentRail("stripe")}
                >
                  <strong>Stripe (USD / EUR / Global Cards)</strong>
                  <span>Visa, Mastercard, Amex, SEPA &amp; Apple Pay</span>
                </button>
              </div>
            </div>

            {bookingError && (
              <div
                style={{
                  background: "rgba(200, 90, 50, 0.1)",
                  color: "var(--accent-terracotta)",
                  padding: "0.85rem 1rem",
                  borderRadius: "12px",
                  fontSize: "0.88rem",
                  fontWeight: 600,
                  marginBottom: "1rem",
                }}
              >
                {bookingError}
              </div>
            )}

            <button
              type="submit"
              className="btn-primary"
              disabled={submitting}
              style={{ width: "100%", minHeight: "58px", fontSize: "1rem" }}
            >
              {submitting
                ? "Securing Reservation..."
                : splitCount > 1
                ? `Place 48h Group Hold (${formatPrice(perPersonUSD, currency)} / guest)`
                : `Confirm & Pay ${formatPrice(totalUSD, currency)}`}
            </button>
          </form>

          <aside className="detail-booking-card">
            <img src={stay.image} alt={stay.title} className="drawer-hero-img" />
            <h3 className="drawer-stay-title">{stay.title}</h3>
            <p className="drawer-stay-meta">
              {stay.location} · {guestsCount}{" "}
              {guestsCount === 1 ? "Guest" : "Guests"}
            </p>

            <div className="summary-card">
              <div className="summary-row">
                <span>Dates</span>
                <strong>
                  {checkIn} → {checkOut} ({nights}n)
                </strong>
              </div>
              <div className="summary-row">
                <span>
                  {formatPrice(stay.priceUSD, currency)} × {nights} nights
                </span>
                <span>{formatPrice(baseSubtotal, currency)}</span>
              </div>
              {bookingMode === "packages" && (
                <div className="summary-row">
                  <span>Return Flight Bundle</span>
                  <span>{formatPrice(flightCost, currency)}</span>
                </div>
              )}
              {includeArrival && (
                <div className="summary-row">
                  <span>Zero-Friction Arrival</span>
                  <span>{formatPrice(arrivalCost, currency)}</span>
                </div>
              )}
              <div className="summary-row">
                <span>Concierge &amp; Taxes (8%)</span>
                <span>{formatPrice(serviceFee, currency)}</span>
              </div>
              <div className="summary-row total">
                <span>Total ({currency})</span>
                <span>{formatPrice(totalUSD, currency)}</span>
              </div>
              {splitCount > 1 && (
                <div
                  className="summary-row"
                  style={{ color: "var(--accent-terracotta)", fontWeight: 700 }}
                >
                  <span>Your {splitCount}-Way Share</span>
                  <span>{formatPrice(perPersonUSD, currency)}</span>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}