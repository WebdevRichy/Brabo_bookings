import React from "react";
import { Link } from "react-router-dom";
import { useBooking } from "../context/BookingContext";
import { STAYS_DATA } from "../data/staysData";
import StayCard from "../components/StayCard";

export default function SavedPage() {
  const { wishlistIds, clearWishlist } = useBooking();
  const savedStays = STAYS_DATA.filter((stay) => wishlistIds.includes(stay.id));

  return (
    <section className="page-section">
      <div className="container">
        <div className="explore-top-bar">
          <div>
            <p className="eyebrow">Your Shortlist</p>
            <h1 className="detail-title" style={{ marginBottom: 0 }}>
              Saved Sanctuaries ({savedStays.length})
            </h1>
          </div>

          {savedStays.length > 0 && (
            <button
              type="button"
              className="btn-ghost"
              onClick={clearWishlist}
            >
              Clear Wishlist
            </button>
          )}
        </div>

        {savedStays.length === 0 ? (
          <div className="empty-state">
            <h3>No saved stays yet</h3>
            <p>
              Tap the heart icon on any villa or coastal sanctuary to shortlist
              options and compare them with your travel group.
            </p>
            <div className="empty-actions">
              <Link to="/explore" className="btn-primary search-cta">
                Explore Sanctuaries →
              </Link>
            </div>
          </div>
        ) : (
          <div className="stays-grid">
            {savedStays.map((stay) => (
              <StayCard key={stay.id} stay={stay} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}