import React from "react";
import { Link } from "react-router-dom";
import { useBooking } from "../context/BookingContext";
import { formatPrice, formatRating } from "../data/staysData";
import ShimmerImage from "./ShimmerImage";

export default function StayCard({ stay }) {
  const { currency, bookingMode, nights, wishlistIds, toggleWishlist } =
    useBooking();

  const isWishlisted = wishlistIds.includes(stay.id);
  const displayUnitUSD =
    bookingMode === "packages"
      ? stay.priceUSD * nights + stay.packageFlightUSD
      : stay.priceUSD;

  return (
    <article className="stay-card">
      <div className="stay-media">
        <Link to={`/stay/${stay.slug}`} className="stay-media-link">
          <ShimmerImage
  src={stay.image}
  alt={stay.title}
  className="stay-card-img"
/>
        </Link>
        <span className="stay-badge">{stay.badge}</span>
        <button
          type="button"
          className={`wishlist-btn ${isWishlisted ? "saved" : ""}`}
          onClick={() => toggleWishlist(stay.id)}
          aria-label={isWishlisted ? "Remove from wishlist" : "Save to wishlist"}
        >
          {isWishlisted ? "♥" : "♡"}
        </button>
      </div>

      <div className="stay-body">
        <div className="stay-top-meta">
          <span>{stay.location}</span>
          <span>
            ★ {formatRating(stay.rating)}
{stay.reviews > 0 ? ` (${stay.reviews})` : ""}
          </span>
        </div>

        <h3 className="stay-title">
          <Link to={`/stay/${stay.slug}`}>{stay.title}</Link>
        </h3>
        <p className="stay-specs">{stay.specs}</p>

        <div className="stay-footer">
          <div className="stay-price">
            <strong>{formatPrice(displayUnitUSD, currency)}</strong>{" "}
            <span>
              {bookingMode === "packages"
                ? `/ ${nights} nights + flight`
                : "/ night"}
            </span>
          </div>

          <Link to={`/stay/${stay.slug}`} className="btn-reserve">
            View Stay
          </Link>
        </div>
      </div>
    </article>
  );
}