import React, { useState, useMemo, useEffect } from "react";
import { useBooking } from "../context/BookingContext";
import { CATEGORIES, searchStays, formatPrice } from "../data/staysData";
import StayCard from "../components/StayCard";
import StayMap from "../components/StayMap";
import { buildConciergeUrl } from "../utils/whatsapp";

const PAGE_SIZE = 12;

export default function ExplorePage() {
  const {
    stays,
    staysLoading,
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
  const [sortBy, setSortBy] = useState("recommended");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [showMap, setShowMap] = useState(false);

  // Reset pagination whenever filters or sort change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [searchQuery, activeCategory, maxPriceUSD, guestsCount, sortBy]);

  const results = useMemo(() => {
    const filtered = searchStays(stays, {
      query: searchQuery,
      category: activeCategory,
      maxPriceUSD,
      minGuests: guestsCount,
    });

    if (sortBy === "price-asc") {
      return [...filtered].sort((a, b) => a.priceUSD - b.priceUSD);
    }
    if (sortBy === "price-desc") {
      return [...filtered].sort((a, b) => b.priceUSD - a.priceUSD);
    }
    if (sortBy === "rating") {
      return [...filtered].sort((a, b) => b.rating - a.rating);
    }
    return filtered;
  }, [stays, searchQuery, activeCategory, maxPriceUSD, guestsCount, sortBy]);

  const visibleStays = results.slice(0, visibleCount);
  const hasMore = visibleCount < results.length;

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    activeCategory !== "All" ||
    maxPriceUSD < 1000 ||
    guestsCount > 1;

  const resetAllFilters = () => {
    setSearchQuery("");
    setActiveCategory("All");
    setMaxPriceUSD(1000);
    setGuestsCount(1);
    setSortBy("recommended");
  };

  const featuredMapStay = results[0] || stays[0];
  const conciergeWhatsApp = buildConciergeUrl(
    `Hi Brabo Concierge, can you source a boutique stay in "${searchQuery}" for ${guestsCount} ${
      guestsCount === 1 ? "guest" : "guests"
    }?`
  );

  return (
    <section className="page-section">
      <div className="container">
        <div className="explore-top-bar">
          <div>
            <p className="eyebrow">Global Curation Directory</p>
            <h1 className="section-title">
              Explore Sanctuaries ({results.length})
            </h1>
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
            <label htmlFor="explore-search">Search Location or Property</label>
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
            <label htmlFor="explore-sort">Sort By</label>
            <select
              id="explore-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="recommended">Recommended</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Top Rated</option>
            </select>
          </div>

          <div className="field-box">
            <label htmlFor="price-range">
              Max Nightly: {formatPrice(maxPriceUSD, currency)}
            </label>
            <input
              id="price-range"
              type="range"
              min={150}
              max={1000}
              step={50}
              value={maxPriceUSD}
              onChange={(e) => setMaxPriceUSD(Number(e.target.value))}
            />
          </div>
        </div>

        {/* CATEGORY PILLS + ACTIVE FILTER CHIPS */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "0.75rem",
            marginBottom: "1.5rem",
          }}
        >
          <div className="filter-pills">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`filter-pill ${
                  activeCategory === cat ? "active" : ""
                }`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              className="btn-ghost"
              onClick={resetAllFilters}
              style={{ fontSize: "0.8rem", padding: "0.4rem 0.9rem" }}
            >
              ✕ Clear Filters
            </button>
          )}
        </div>

        {showMap && featuredMapStay && (
          <div style={{ marginBottom: "2rem" }}>
            <StayMap
              coords={featuredMapStay.coords}
              title={featuredMapStay.title}
              location={featuredMapStay.location}
            />
          </div>
        )}

        {staysLoading && stays.length === 0 ? (
          <div className="empty-state">
            <h3>Loading sanctuaries...</h3>
            <p>Syncing live availability from our curated collection.</p>
          </div>
        ) : results.length === 0 ? (
          <div className="empty-state">
            <h3>
              {searchQuery
                ? `No published villas in "${searchQuery}" yet`
                : "No stays match your current filters"}
            </h3>
            <p>
              Our private concierge desk sources off-market villas in 40+ cities
              within 2 hours.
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
                onClick={resetAllFilters}
              >
                Reset All Filters
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="stays-grid">
              {visibleStays.map((stay) => (
                <StayCard key={stay.id} stay={stay} />
              ))}
            </div>

            {hasMore && (
              <div className="section-cta-center">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                >
                  Show More Sanctuaries ({results.length - visibleCount}{" "}
                  remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}