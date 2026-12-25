import React from "react";
import { Link, useParams } from "react-router-dom";
import { useBooking } from "../context/BookingContext";
import { formatPrice } from "../data/staysData";

export default function ConfirmationPage() {
  const { bookingId } = useParams();
  const { getTripById, currency, setToastMessage } = useBooking();
  const trip = getTripById(bookingId);

  if (!trip) {
    return (
      <section className="page-section">
        <div className="container">
          <div className="empty-state">
            <h3>Reservation not found</h3>
            <p>
              We couldn&apos;t locate booking reference{" "}
              <strong>{bookingId}</strong>. Check your saved trips or explore
              more sanctuaries.
            </p>
            <div className="empty-actions">
              <Link to="/trips" className="btn-primary search-cta">
                View My Trips
              </Link>
              <Link to="/explore" className="btn-ghost">
                Explore Sanctuaries
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const activeCurrency = trip.currencyPaid || currency;
  const isSplit = trip.splitCount > 1;

  const handleCopyInvite = () => {
    const shareText = `You're invited to ${trip.stay.title} (${trip.checkIn} → ${trip.checkOut}). Ref: ${trip.bookingId}. Your ${trip.splitCount}-way share is ${formatPrice(
      trip.perPersonUSD,
      activeCurrency
    )}. Lock your spot within 48 hours: ${window.location.origin}/stay/${trip.stay.slug}`;
    navigator.clipboard?.writeText(shareText);
    setToastMessage("Split-pay invite link copied to clipboard");
  };

  return (
    <section className="page-section">
      <div className="container">
        <div className="detail-topbar">
          <span className="eyebrow" style={{ marginBottom: 0 }}>
            {isSplit ? "48-Hour Group Hold Active" : "Reservation Confirmed"}
          </span>
          <span className="back-link">Ref: {trip.bookingId}</span>
        </div>

        <h1 className="detail-title" style={{ marginBottom: "0.5rem" }}>
          {isSplit
            ? `Your villa is held, ${trip.guestName.split(" ")[0]}.`
            : `Pack your bags, ${trip.guestName.split(" ")[0]}.`}
        </h1>
        <p className="detail-submeta" style={{ marginBottom: "2rem" }}>
          Confirmation sent to <strong>{trip.guestEmail}</strong> · WhatsApp
          concierge connected on <strong>{trip.whatsapp}</strong>
        </p>

        <div className="checkout-grid">
          <div>
            {isSplit && (
              <div className="checkout-card">
                <h2 className="detail-block-heading">
                  Group Split-Pay Tracker (1 of {trip.splitCount} Paid)
                </h2>
                <p
                  style={{
                    fontSize: "0.9rem",
                    color: "var(--text-muted)",
                    marginBottom: "1rem",
                  }}
                >
                  Share the invite link below with your group. Each guest pays{" "}
                  <strong>
                    {formatPrice(trip.perPersonUSD, activeCurrency)}
                  </strong>{" "}
                  directly within 48 hours to finalize the booking.
                </p>

                <div className="empty-actions" style={{ justifyContent: "flex-start" }}>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={handleCopyInvite}
                  >
                    Copy Group Invite Link
                  </button>
                  <Link to="/help" className="btn-ghost">
                    How Split-Pay Works
                  </Link>
                </div>
              </div>
            )}

            <div className="checkout-card">
              <h2 className="detail-block-heading">Itinerary Details</h2>
              <div className="summary-row">
                <span>Booking Reference</span>
                <strong>{trip.bookingId}</strong>
              </div>
              <div className="summary-row">
                <span>Status</span>
                <strong style={{ color: "var(--accent-terracotta)" }}>
                  {trip.status}
                </strong>
              </div>
              <div className="summary-row">
                <span>Check-In → Check-Out</span>
                <strong>
                  {trip.checkIn} → {trip.checkOut} ({trip.nights} nights)
                </strong>
              </div>
              <div className="summary-row">
                <span>Guests</span>
                <strong>{trip.guestsCount}</strong>
              </div>
              <div className="summary-row">
                <span>Arrival Logistics</span>
                <strong>
                  {trip.arrivalIncluded
                    ? "Zero-Friction Airport Pickup Included"
                    : "Self-Arranged"}
                </strong>
              </div>
              <div className="summary-row">
                <span>Payment Method</span>
                <strong style={{ textTransform: "capitalize" }}>
                  {trip.paymentRail} ({activeCurrency})
                </strong>
              </div>
              {trip.specialRequest && (
                <div className="summary-row">
                  <span>Guest Notes</span>
                  <strong>{trip.specialRequest}</strong>
                </div>
              )}
            </div>

            <div className="empty-actions" style={{ justifyContent: "flex-start" }}>
              <Link to="/trips" className="btn-primary search-cta">
                Manage in My Trips →
              </Link>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => window.print()}
              >
                Print / Save Receipt
              </button>
            </div>
          </div>

          <aside className="detail-booking-card">
            <img
              src={trip.stay.image}
              alt={trip.stay.title}
              className="drawer-hero-img"
            />
            <h3 className="drawer-stay-title">{trip.stay.title}</h3>
            <p className="drawer-stay-meta">{trip.stay.location}</p>

            <div className="summary-card" style={{ marginBottom: 0 }}>
              <div className="summary-row">
                <span>Total Booking Value</span>
                <strong>{formatPrice(trip.totalUSD, activeCurrency)}</strong>
              </div>
              {isSplit && (
                <div
                  className="summary-row total"
                  style={{ color: "var(--accent-terracotta)" }}
                >
                  <span>Your Share (1/{trip.splitCount})</span>
                  <span>{formatPrice(trip.perPersonUSD, activeCurrency)}</span>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}