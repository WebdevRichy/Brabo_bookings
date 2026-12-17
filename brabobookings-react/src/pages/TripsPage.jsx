import React from "react";
import { Link } from "react-router-dom";
import { useBooking } from "../context/BookingContext";
import { STAYS_DATA, formatPrice } from "../data/staysData";
import StayCard from "../components/StayCard";

export default function TripsPage() {
  const { savedTrips, removeTrip, wishlistIds, currency } = useBooking();

  const wishlistedStays = STAYS_DATA.filter((s) => wishlistIds.includes(s.id));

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
              Once you confirm a stay or flight bundle, your booking reference
              and direct concierge link appear here.
            </p>
            <Link to="/explore" className="btn-primary search-cta">
              Explore Curated Stays
            </Link>
          </div>
        ) : (
          <div className="trips-list-grid" style={{ marginBottom: "3.5rem" }}>
            {savedTrips.map((trip) => {
              const waMessage = encodeURIComponent(
                `Hello Brabo Concierge, I am checking in on reservation ${trip.bookingId} at ${trip.stay.title} (${trip.checkIn} to ${trip.checkOut}).`
              );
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
                              color: "var(--text-muted)",
                            }}
                          >
                            Split {trip.splitCount} ways (
                            {formatPrice(trip.perPersonUSD, currency)}/ea)
                          </span>
                        )}
                      </div>

                      <div className="trip-actions">
                        <a
                          href={`https://wa.me/?text=${waMessage}`}
                          target="_blank"
                          rel="noreferrer"
                          className="concierge-link"
                        >
                          WhatsApp Concierge ↗
                        </a>
                        <button
                          type="button"
                          className="btn-ghost"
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
        <h2 className="detail-block-heading" style={{ marginBottom: "1rem" }}>
          Saved Wishlist ({wishlistedStays.length})
        </h2>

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