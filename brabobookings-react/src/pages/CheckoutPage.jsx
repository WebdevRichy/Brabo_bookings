import React, { useEffect, useRef, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { formatPrice } from "../data/staysData";
import { useBooking } from "../context/BookingContext";
import { api } from "../api";
import "../styles/stayBookingExtras.css";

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
  } = useBooking();

  const stay = stays.find((item) => item.slug === slug);

  const touchedRef = useRef({
    fullName: false,
    email: false,
    whatsapp: false,
    specialRequest: false,
    includeArrival: false,
  });

  const [fullName, setFullName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [whatsapp, setWhatsapp] = useState(user?.whatsapp || "");
  const [specialRequest, setSpecialRequest] = useState(
    user?.preferences?.defaultArrivalNotes || ""
  );
  const [includeArrival, setIncludeArrival] = useState(() =>
    typeof user?.preferences?.defaultAirportPickup === "boolean"
      ? user.preferences.defaultAirportPickup
      : true
  );
  const [bookingError, setBookingError] = useState("");
  const [splitCount, setSplitCount] = useState(1);
  const [paymentRail, setPaymentRail] = useState("stripe");
  const [submitting, setSubmitting] = useState(false);

  // Promo code state
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoError, setPromoError] = useState("");
  const [promoLoading, setPromoLoading] = useState(false);

  // Sync saved profile details & travel preferences once /api/me hydrates
  useEffect(() => {
    if (!user) return;
    const prefs = user.preferences || {};

    if (!touchedRef.current.fullName && user.name) {
      setFullName(user.name);
    }
    if (!touchedRef.current.email && user.email) {
      setEmail(user.email);
    }
    if (!touchedRef.current.whatsapp && user.whatsapp) {
      setWhatsapp(user.whatsapp);
    }
    if (!touchedRef.current.specialRequest && prefs.defaultArrivalNotes) {
      setSpecialRequest(prefs.defaultArrivalNotes);
    }
    if (
      !touchedRef.current.includeArrival &&
      typeof prefs.defaultAirportPickup === "boolean"
    ) {
      setIncludeArrival(prefs.defaultAirportPickup);
    }
  }, [user]);

  const baseSubtotal = stay ? stay.priceUSD * nights : 0;
  const flightCost =
    stay && bookingMode === "packages" ? stay.packageFlightUSD : 0;
  const arrivalCost = stay && includeArrival ? stay.arrivalAddonUSD : 0;
  const preTax = baseSubtotal + flightCost + arrivalCost;
  const serviceFee = Math.round(preTax * 0.08);
  const discountUSD = appliedPromo ? Number(appliedPromo.discountUSD || 0) : 0;
  const totalUSD = Math.max(0, preTax + serviceFee - discountUSD);
  const perPersonUSD = Math.round(totalUSD / splitCount);

  // Re-validate applied promo if subtotal changes (e.g. toggling airport pickup)
  useEffect(() => {
    if (!appliedPromo?.code || !stay) return;
    let active = true;
    api
      .validatePromoCode({ code: appliedPromo.code, subtotalUSD: preTax })
      .then((res) => {
        if (active) setAppliedPromo(res);
      })
      .catch(() => {
        if (active) setAppliedPromo(null);
      });
    return () => {
      active = false;
    };
  }, [preTax]);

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

  const handleApplyPromo = async () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setPromoError("Enter a promo or referral code.");
      return;
    }
    setPromoError("");
    setPromoLoading(true);
    try {
      const res = await api.validatePromoCode({ code, subtotalUSD: preTax });
      setAppliedPromo(res);
      setPromoInput(res.code);
    } catch (err) {
      setAppliedPromo(null);
      setPromoError(err.message || "Invalid promo code.");
    } finally {
      setPromoLoading(false);
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoInput("");
    setPromoError("");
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
        promoCode: appliedPromo?.code || null,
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
        <div className="detail-topbar">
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
                  1. Primary Guest Details
                </h2>
                {user && (
                  <Link
                    to="/profile"
                    style={{
                      fontSize: "0.78rem",
                      color: "var(--accent-terracotta)",
                      fontWeight: 600,
                      textDecoration: "none",
                    }}
                  >
                    Pre-filled from Profile · Edit →
                  </Link>
                )}
              </div>

              <div className="form-two-col">
                <div className="field-box">
                  <label htmlFor="guest-name">Full Legal Name</label>
                  <input
                    id="guest-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => {
                      touchedRef.current.fullName = true;
                      setFullName(e.target.value);
                    }}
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
                    onChange={(e) => {
                      touchedRef.current.email = true;
                      setEmail(e.target.value);
                    }}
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
                    onChange={(e) => {
                      touchedRef.current.whatsapp = true;
                      setWhatsapp(e.target.value);
                    }}
                    placeholder="+234 800 000 0000"
                  />
                </div>

                <div className="field-box">
                  <label htmlFor="guest-notes">Arrival Flight / Notes</label>
                  <input
                    id="guest-notes"
                    type="text"
                    value={specialRequest}
                    onChange={(e) => {
                      touchedRef.current.specialRequest = true;
                      setSpecialRequest(e.target.value);
                    }}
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
                  onChange={(e) => {
                    touchedRef.current.includeArrival = true;
                    setIncludeArrival(e.target.checked);
                  }}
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
                  <p
                    style={{
                      margin: "0.65rem 0 0",
                      fontSize: "0.82rem",
                      color: "var(--accent-terracotta)",
                      fontWeight: 500,
                    }}
                  >
                    You&apos;ll pay your 1/{splitCount} share (
                    {formatPrice(perPersonUSD, currency)}) now to place the 48h
                    hold, then get a live payment link on the next screen for the
                    other {splitCount - 1}{" "}
                    {splitCount - 1 === 1 ? "guest" : "guests"}.
                  </p>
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

            <div className="checkout-card">
              <h2 className="detail-block-heading">5. Promo or Referral Code</h2>
              <div
                style={{
                  display: "flex",
                  gap: "0.6rem",
                  alignItems: "stretch",
                  flexWrap: "wrap",
                }}
              >
                <div className="field-box" style={{ flex: 1, minWidth: 180 }}>
                  <label htmlFor="promo-code-input">Discount Code</label>
                  <input
                    id="promo-code-input"
                    type="text"
                    value={promoInput}
                    disabled={Boolean(appliedPromo)}
                    onChange={(e) => {
                      setPromoInput(e.target.value.toUpperCase());
                      if (promoError) setPromoError("");
                    }}
                    placeholder="e.g. WELCOME10"
                  />
                </div>
                {appliedPromo ? (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={handleRemovePromo}
                    style={{ alignSelf: "center" }}
                  >
                    Remove
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-ghost"
                    disabled={promoLoading}
                    onClick={handleApplyPromo}
                    style={{ alignSelf: "center" }}
                  >
                    {promoLoading ? "Checking..." : "Apply Code"}
                  </button>
                )}
              </div>

              {appliedPromo && (
                <p
                  style={{
                    margin: "0.65rem 0 0",
                    fontSize: "0.82rem",
                    color: "#065f46",
                    fontWeight: 600,
                  }}
                >
                  ✓ {appliedPromo.code} applied — saving{" "}
                  {formatPrice(discountUSD, currency)} (
                  {appliedPromo.discountType === "percent"
                    ? `${appliedPromo.discountValue}% off`
                    : "flat discount"}
                  )
                </p>
              )}

              {promoError && (
                <p
                  style={{
                    margin: "0.65rem 0 0",
                    fontSize: "0.82rem",
                    color: "var(--accent-terracotta)",
                    fontWeight: 600,
                  }}
                >
                  {promoError}
                </p>
              )}
            </div>

            <div className="checkout-policy-strip">
              <strong>Cancellation &amp; Stay Terms</strong>
              Free cancellation and 0% rescheduling fees up to 7 days before
              check-in ({checkIn}). Check-in is after 3:00 PM and check-out is
              before 11:00 AM.
              {splitCount > 1
                ? " Group holds expire automatically after 48 hours if remaining guest shares aren't settled."
                : ""}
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
              {appliedPromo && discountUSD > 0 && (
                <div
                  className="summary-row"
                  style={{ color: "#065f46", fontWeight: 600 }}
                >
                  <span>Promo ({appliedPromo.code})</span>
                  <span>-{formatPrice(discountUSD, currency)}</span>
                </div>
              )}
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