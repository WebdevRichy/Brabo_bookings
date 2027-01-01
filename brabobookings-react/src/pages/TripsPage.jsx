import React from "react";
import { Link } from "react-router-dom";
import { useBooking } from "../context/BookingContext";
import { formatPrice } from "../data/staysData";
import StayCard from "../components/StayCard";
import { buildBookingConciergeUrl } from "../utils/whatsapp";

export default function TripsPage() {
  const { stays, savedTrips, removeTrip, wishlistIds, currency } = useBooking();

  const wishlistedStays = stays.filter((s) => wishlistIds.includes(s.id));

  return (
    <section className="page-section">
      <div className="container">
        <div className="section-header">
          <div>
            <p className="eyebrow">Traveler Dashboard</p>
            <h1 className="section-title">My Trips &amp; Saved Stays</h1>
          </div>
          <Link to="/explore" className="btn-primary search-cta">
            + Plan Another Escape
          </Link>
        </div>

        {/* BOOKED ITINERARIES */}
        <h2 className="detail-block-heading" style={{ marginBottom: "1rem" }}>
          Active Itineraries ({savedTrips.length})
        </h2>

        {savedTrips.length === 0 ? (
          <div className="empty-state" style={{ marginBottom: "3rem" }}>
            <h3>No active reservations yet</h3>
            <p>
              Once you confirm a stay or flight bundle, your booking reference,
              split-pay link, and direct concierge contact appear here.
            </p>
            <Link to="/explore" className="btn-primary search-cta">
              Explore Curated Stays
            </Link>
          </div>
        ) : (
          <div className="trips-list-grid" style={{ marginBottom: "3.5rem" }}>
            {savedTrips.map((trip) => {
              const conciergeUrl = buildBookingConciergeUrl({
                bookingId: trip.bookingId,
                stayTitle: trip.stay.title,
                checkIn: trip.checkIn,
                checkOut: trip.checkOut,
                guestsCount: trip.guestsCount,
                arrivalAddon: trip.arrivalAddon,
                hotelConfirmationCode: trip.hotelConfirmationCode,
                status: trip.status,
              });
              return (
                <article className="trip-ticket-card" key={trip.bookingId}>
                  <img
                    src={trip.stay.image}
                    alt={trip.stay.title}
                    className="trip-ticket-img"
                  />
                  <div className="trip-ticket-body">
                    <div className="trip-card-top">
                      <span>{trip.bookingId}</span>
                      <span>{trip.status}</span>
                    </div>

                    <h3 className="stay-title" style={{ fontSize: "1.35rem" }}>
                      {trip.stay.title}
                    </h3>
                    <p className="trip-card-dates">
                      {trip.stay.location} · {trip.checkIn} → {trip.checkOut} (
                      {trip.nights}n)
                    </p>

                    <div className="trip-card-footer">
                      <div>
                        <strong style={{ fontSize: "1.1rem" }}>
                          {formatPrice(trip.totalUSD, currency)}
                        </strong>
                        {trip.splitCount > 1 && (
                          <span
                            style={{
                              display: "block",
                              fontSize: "0.75rem",
                              color: "var(--accent-terracotta)",
                              fontWeight: 600,
                            }}
                          >
                            Split {trip.splitCount} ways (
                            {formatPrice(trip.perPersonUSD, currency)}/ea)
                          </span>
                        )}
                      </div>

                      <div className="trip-actions" style={{ flexWrap: "wrap" }}>
                        <Link
                          to={`/confirmation/${trip.bookingId}`}
                          className="concierge-link"
                        >
                          {trip.splitCount > 1
                            ? "Receipt & Split Link"
                            : "View Receipt"}
                        </Link>
                        <a
                          href={conciergeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="concierge-link"
                        >
                          Concierge ↗
                        </a>
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{
                            padding: "0.4rem 0.85rem",
                            fontSize: "0.78rem",
                          }}
                          onClick={() => removeTrip(trip.bookingId)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* WISHLISTED STAYS */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "1rem",
          }}
        >
          <h2 className="detail-block-heading" style={{ marginBottom: 0 }}>
            Saved Wishlist ({wishlistedStays.length})
          </h2>
          {wishlistedStays.length > 0 && (
            <Link to="/saved" className="back-link">
              View All Saved →
            </Link>
          )}
        </div>

        {wishlistedStays.length === 0 ? (
          <p className="drawer-empty">
            Tap the heart icon on any sanctuary card to save it for later.
          </p>
        ) : (
          <div className="stays-grid">
            {wishlistedStays.map((stay) => (
              <StayCard key={stay.id} stay={stay} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}