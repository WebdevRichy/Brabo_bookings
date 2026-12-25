import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../api";
import { formatPrice } from "../data/staysData";
import { useBooking } from "../context/BookingContext";

export default function SplitPayPage() {
  const { bookingId } = useParams();
  const { currency, setToastMessage } = useBooking();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [paymentRail, setPaymentRail] = useState("stripe");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getBooking(bookingId)
      .then((data) => {
        if (active) setBooking(data);
      })
      .catch((err) => {
        if (active) setError(err.message || "Booking not found.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [bookingId]);

  if (loading) {
    return (
      <section className="page-section">
        <div className="container">
          <div className="empty-state">
            <h3>Loading group itinerary...</h3>
          </div>
        </div>
      </section>
    );
  }

  if (error || !booking) {
    return (
      <section className="page-section">
        <div className="container">
          <div className="empty-state">
            <h3>Group invite not found</h3>
            <p>{error || "Check the booking ID and try again."}</p>
            <Link to="/explore" className="btn-primary search-cta">
              Browse Sanctuaries
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const splits = booking.splits || [];
  const paidCount = splits.filter((s) => s.status === "paid").length;
  const nextPendingSplit = splits.find((s) => s.status === "pending");
  const isConfirmed = booking.status === "confirmed";

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    setToastMessage("Split-pay link copied to clipboard");
  };

  const handlePayShare = async (e) => {
    e.preventDefault();
    if (!nextPendingSplit) return;

    setSubmitting(true);
    try {
      const updated = await api.paySplitShare(booking.id, nextPendingSplit.id, {
        guestName,
        guestEmail,
        paymentRail,
      });
      setBooking(updated);
      setGuestName("");
      setGuestEmail("");
      setToastMessage(
        updated.allPaid
          ? "All shares settled! Booking is now Confirmed."
          : "Your share has been settled!"
      );
    } catch (err) {
      setToastMessage(err.message || "Payment failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="page-section">
      <div className="container">
        <div className="detail-topbar">
          <Link to="/explore" className="back-link">
            ← Explore Sanctuaries
          </Link>
          <button
            type="button"
            className="split-share-btn"
            onClick={handleCopyLink}
          >
            <span aria-hidden="true">⧉</span> Copy Invite Link
          </button>
        </div>

        <p className="eyebrow">
          Group Split-Pay · {booking.id} ·{" "}
          {isConfirmed ? "CONFIRMED" : "48H GROUP HOLD ACTIVE"}
        </p>
        <h1 className="detail-title" style={{ marginBottom: "1.75rem" }}>
          {isConfirmed
            ? "Group Booking Confirmed"
            : `Settle Your Share (${paidCount}/${splits.length} Paid)`}
        </h1>

        <div className="checkout-grid">
          <div className="checkout-form-col">
            {/* LIVE SPLIT TRACKER */}
            <div className="checkout-card">
              <h2 className="detail-block-heading">Group Payment Progress</h2>
              <div className="detail-inputs-stack">
                {splits.map((slot, idx) => (
                  <div
                    key={slot.id}
                    className="summary-row"
                    style={{
                      padding: "0.75rem 1rem",
                      borderRadius: "12px",
                      background:
                        slot.status === "paid"
                          ? "rgba(46, 125, 50, 0.08)"
                          : "var(--bg-subtle)",
                    }}
                  >
                    <div>
                      <strong style={{ display: "block", fontSize: "0.92rem" }}>
                        {slot.guest_name || `Guest ${idx + 1}`}
                      </strong>
                      <span
                        style={{
                          fontSize: "0.78rem",
                          color: "var(--text-muted)",
                        }}
                      >
                        {slot.status === "paid"
                          ? `Paid via ${slot.payment_rail?.toUpperCase() || "CARD"}`
                          : "Awaiting payment"}
                      </span>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <strong>{formatPrice(slot.amount_usd, currency)}</strong>
                      <span
                        style={{
                          display: "block",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          color:
                            slot.status === "paid"
                              ? "#2e7d32"
                              : "var(--accent-terracotta)",
                        }}
                      >
                        {slot.status === "paid" ? "✓ Paid" : "Pending"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* PAY NEXT SHARE FORM */}
            {nextPendingSplit ? (
              <form className="checkout-card" onSubmit={handlePayShare}>
                <h2 className="detail-block-heading">
                  Claim &amp; Pay Next Share (
                  {formatPrice(nextPendingSplit.amount_usd, currency)})
                </h2>

                <div className="form-two-col">
                  <div className="field-box">
                    <label htmlFor="split-name">Your Full Name</label>
                    <input
                      id="split-name"
                      type="text"
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="e.g. Chidi Okafor"
                    />
                  </div>
                  <div className="field-box">
                    <label htmlFor="split-email">Your Email</label>
                    <input
                      id="split-email"
                      type="email"
                      required
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      placeholder="friend@domain.com"
                    />
                  </div>
                </div>

                <div className="rail-grid" style={{ margin: "1rem 0 1.25rem" }}>
                  <button
                    type="button"
                    className={`rail-option ${
                      paymentRail === "paystack" ? "active" : ""
                    }`}
                    onClick={() => setPaymentRail("paystack")}
                  >
                    <strong>Paystack (NGN / Local)</strong>
                    <span>Bank Transfer, USSD &amp; Local Cards</span>
                  </button>
                  <button
                    type="button"
                    className={`rail-option ${
                      paymentRail === "stripe" ? "active" : ""
                    }`}
                    onClick={() => setPaymentRail("stripe")}
                  >
                    <strong>Stripe (USD / EUR / Global)</strong>
                    <span>Visa, Mastercard, Amex &amp; Apple Pay</span>
                  </button>
                </div>

                <button
                  type="submit"
                  className="btn-primary"
                  disabled={submitting}
                  style={{ width: "100%", minHeight: "54px" }}
                >
                  {submitting
                    ? "Processing Share..."
                    : `Pay My Share (${formatPrice(
                        nextPendingSplit.amount_usd,
                        currency
                      )})`}
                </button>
              </form>
            ) : (
              <div className="checkout-card">
                <h2 className="detail-block-heading">All Shares Settled</h2>
                <p style={{ color: "var(--text-muted)", marginBottom: "1rem" }}>
                  Every guest has paid their share. Your reservation at{" "}
                  <strong>{booking.stay_title}</strong> is fully confirmed.
                </p>
                <Link to="/trips" className="btn-primary">
                  Go to My Trips
                </Link>
              </div>
            )}
          </div>

          {/* RIGHT SUMMARY CARD */}
          <aside className="detail-booking-card">
            <img
              src={booking.stay_image}
              alt={booking.stay_title}
              className="drawer-hero-img"
            />
            <h3 className="drawer-stay-title">{booking.stay_title}</h3>
            <p className="drawer-stay-meta">
              {booking.stay_location} · {booking.guests_count} Guests
            </p>

            <div className="summary-card">
              <div className="summary-row">
                <span>Lead Guest</span>
                <strong>{booking.guest_name}</strong>
              </div>
              <div className="summary-row">
                <span>Dates</span>
                <strong>
                  {String(booking.check_in).slice(0, 10)} →{" "}
                  {String(booking.check_out).slice(0, 10)} ({booking.nights}n)
                </strong>
              </div>
              <div className="summary-row total">
                <span>Total Invoice</span>
                <span>{formatPrice(booking.total_usd, currency)}</span>
              </div>
              <div
                className="summary-row"
                style={{ color: "var(--accent-terracotta)", fontWeight: 700 }}
              >
                <span>Per-Person Share</span>
                <span>{formatPrice(booking.per_person_usd, currency)}</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}