import React, { useState, useMemo } from "react";
import { useBooking } from "../context/BookingContext";
import {
  STAYS_DATA,
  CATEGORIES,
  searchStays,
  formatPrice,
} from "../data/staysData";
import StayCard from "../components/StayCard";
import StayMap from "../components/StayMap";

export default function ExplorePage() {
  const {
    searchQuery,
    setSearchQuery,
    activeCategory,
    setActiveCategory,
    guestsCount,
    setGuestsCount,
    currency,
    bookingMode,
    setBookingMode,
  } = useBooking();

  const [maxPriceUSD, setMaxPriceUSD] = useState(1000);
  const [showMap, setShowMap] = useState(false);

  const results = useMemo(
    () =>
      searchStays(STAYS_DATA, {
        query: searchQuery,
        category: activeCategory,
        maxPriceUSD,
        minGuests: guestsCount,
      }),
    [searchQuery, activeCategory, maxPriceUSD, guestsCount]
  );

  const featuredMapStay = results[0] || STAYS_DATA[0];
  const conciergeWhatsApp = `https://wa.me/?text=${encodeURIComponent(
    `Hi Brabo Concierge, can you source a boutique stay in "${searchQuery}" for ${guestsCount} guests?`
  )}`;

  return (
    <section className="page-section">
      <div className="container">
        <div className="explore-top-bar">
          <div>
            <p className="eyebrow">Global Curation Directory</p>
            <h1 className="section-title">Explore Sanctuaries</h1>
          </div>

          <div className="explore-toggles">
            <div className="mode-tabs">
              <button
                type="button"
                className={bookingMode === "stays" ? "active" : ""}
                onClick={() => setBookingMode("stays")}
              >
                Stays
              </button>
              <button
                type="button"
                className={bookingMode === "packages" ? "active" : ""}
                onClick={() => setBookingMode("packages")}
              >
                Packages
              </button>
            </div>

            <button
              type="button"
              className="btn-ghost"
              onClick={() => setShowMap((prev) => !prev)}
            >
              {showMap ? "Hide Map" : "Show Map"}
            </button>
          </div>
        </div>

        {/* FILTER TOOLBAR */}
        <div className="explore-filter-bar">
          <div className="field-box" style={{ flex: 2 }}>
            <label htmlFor="explore-search">Search Any Location or Property</label>
            <input
              id="explore-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="City, country, beach, villa name..."
            />
          </div>

          <div className="field-box">
            <label htmlFor="explore-guests">Min Guests</label>
            <select
              id="explore-guests"
              value={guestsCount}
              onChange={(e) => setGuestsCount(Number(e.target.value))}
            >
              <option value={1}>1+ Guest</option>
              <option value={2}>2+ Guests</option>
              <option value={4}>4+ Guests</option>
              <option value={6}>6+ Guests</option>
            </select>
          </div>

          <div className="field-box">
            <label htmlFor="price-range">
              Max Nightly: {formatPrice(maxPriceUSD, currency)}
            </label>
            <input
              id="price-range"
              type="range"
              min={250}
              max={1000}
              step={50}
              value={maxPriceUSD}
              onChange={(e) => setMaxPriceUSD(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="filter-pills" style={{ marginBottom: "1.75rem" }}>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`filter-pill ${activeCategory === cat ? "active" : ""}`}
              onClick={() => setActiveCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        {showMap && (
          <div style={{ marginBottom: "2rem" }}>
            <StayMap
              coords={featuredMapStay.coords}
              title={featuredMapStay.title}
              location={featuredMapStay.location}
            />
          </div>
        )}

        {results.length === 0 ? (
          <div className="empty-state">
            <h3>
              {searchQuery
                ? `No published villas in "${searchQuery}" yet`
                : "No stays match your current filters"}
            </h3>
            <p>
              Our private concierge desk sources off-market villas in Nairobi,
              Accra, Kigali, Lisbon, and 40+ cities within 2 hours.
            </p>
            <div className="empty-actions">
              {searchQuery && (
                <a
                  href={conciergeWhatsApp}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary search-cta"
                >
                  Request Custom Sourcing on WhatsApp ↗
                </a>
              )}
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setSearchQuery("");
                  setActiveCategory("All");
                  setMaxPriceUSD(1000);
                  setGuestsCount(1);
                }}
              >
                Reset All Filters
              </button>
            </div>
          </div>
        ) : (
          <div className="stays-grid">
            {results.map((stay) => (
              <StayCard key={stay.id} stay={stay} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}