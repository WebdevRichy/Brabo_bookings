import React from "react";
import { Link } from "react-router-dom";
import { useBooking } from "../context/BookingContext";
import { formatPrice, formatRating } from "../data/staysData";

export default function CompactStayCard({ stay }) {
  const { currency, wishlistIds, toggleWishlist } = useBooking();
  const isSaved = wishlistIds.includes(stay.id);

  return (
    <article className="compact-card">
      <div className="compact-media">
        <Link to={`/stay/${stay.slug}`} className="compact-media-link">
          <img src={stay.image} alt={stay.title} loading="lazy" />
        </Link>

        {stay.badge && <span className="compact-badge">{stay.badge}</span>}

        <button
          type="button"
          className={`compact-heart ${isSaved ? "saved" : ""}`}
          onClick={() => toggleWishlist(stay.id)}
          aria-label={isSaved ? "Remove from saved" : "Save stay"}
        >
          {isSaved ? "♥" : "♡"}
        </button>
      </div>

      <Link to={`/stay/${stay.slug}`} className="compact-info">
        <h3 className="compact-title">{stay.title}</h3>
        <p className="compact-meta">
          {formatPrice(stay.priceUSD * 2, currency)} for 2 nights · ★{" "}
          {formatRating(stay.rating)}
        </p>
      </Link>
    </article>
  );
}