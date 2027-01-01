import React, { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useBooking } from "../context/BookingContext";
import { LOCATION_SHELVES, CATEGORIES, formatRating } from "../data/staysData";
import CompactStayCard from "../components/CompactStayCard";

const QUICK_DESTINATIONS = [
  "Zanzibar",
  "Lagos",
  "Santorini",
  "Marrakech",
  "Cape Town",
  "Amalfi",
];

export default function HomePage() {
  const {
    stays,
    bookingMode,
    setBookingMode,
    searchQuery,
    setSearchQuery,
    activeCategory,
    setActiveCategory,
    checkIn,
    setCheckIn,
    checkOut,
    setCheckOut,
    guestsCount,
    setGuestsCount,
  } = useBooking();
  const navigate = useNavigate();

  // Populate destination shelves dynamically using live stays from Neon
  const liveShelves = useMemo(() => {
    const matchedIds = new Set();

    // 1. Preserve curated shelf titles & order for existing cities
    const curatedShelves = LOCATION_SHELVES.map((shelf) => {
      const cityKey = (
        shelf.city ||
        shelf.searchQuery ||
        shelf.query ||
        ""
      ).toLowerCase();
      const matchedStays = stays.filter((s) => {
        if (!cityKey) return false;
        const isMatch =
          s.city?.toLowerCase() === cityKey ||
          s.location?.toLowerCase().includes(cityKey);
        if (isMatch) matchedIds.add(s.id);
        return isMatch;
      });
      return { ...shelf, stays: matchedStays };
    }).filter((shelf) => shelf.stays.length > 0);

    // 2. Auto-generate shelves for any brand-new cities added via /admin
    const extraByCity = new Map();
    stays.forEach((s) => {
      if (matchedIds.has(s.id)) return;
      const cityName = (s.city || s.country || "Featured").trim();
      const key = cityName.toLowerCase();
      if (!extraByCity.has(key)) {
        extraByCity.set(key, {
          id: `shelf-${key.replace(/[^a-z0-9]+/g, "-")}`,
          heading: `Stay in ${cityName}`,
          city: cityName,
          category: s.category || "Coastal",
          query: cityName,
          searchQuery: cityName,
          stays: [],
        });
      }
      extraByCity.get(key).stays.push(s);
    });

    return [...curatedShelves, ...Array.from(extraByCity.values())];
  }, [stays]);

  // Apply category filter across both curated and auto-generated city shelves
  const visibleShelves = useMemo(() => {
    if (activeCategory === "All") return liveShelves;
    return liveShelves
      .map((shelf) => ({
        ...shelf,
        stays: shelf.stays.filter((s) => s.category === activeCategory),
      }))
      .filter((shelf) => shelf.stays.length > 0);
  }, [liveShelves, activeCategory]);

  const featuredStay = stays[0];

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    navigate("/explore");
  };

  return (
    <>
      {/* HERO + UNIVERSAL SEARCH BAR */}
      <section className="hero">
        <div className="container">
          <div className="hero-grid">
            <div className="hero-copy">
              <div className="hero-copy-main">
                <p className="eyebrow">Africa &amp; The Mediterranean</p>
                <h1 className="hero-title">
                  Book the villa.
                  <br />
                  <em>Split</em> the stay.
                </h1>
                <p className="hero-subtitle">
                  Hand-vetted coastal villas &amp; flight-plus-stay escapes—pay
                  in full or split up to 4 ways.
                </p>
              </div>

              <div className="hero-meta-row">
                <div className="meta-stat">
                  <strong>140+</strong>
                  <span>Vetted Stays</span>
                </div>
                <div className="meta-stat">
                  <strong>4-Way</strong>
                  <span>Flexible Split Pay</span>
                </div>
                <div className="meta-stat">
                  <strong>0%</strong>
                  <span>Rescheduling Fees</span>
                </div>
              </div>
            </div>

            {featuredStay && (
              <Link to={`/stay/${featuredStay.slug}`} className="hero-card">
                <img src={featuredStay.image} alt={featuredStay.title} />
                <div className="hero-card-caption">
                  <span>
                    <strong>Featured:</strong> {featuredStay.title}
                  </span>
                  <span className="hero-rating">
                    ★ {formatRating(featuredStay.rating)} →
                  </span>
                </div>
              </Link>
            )}
          </div>

          {/* UNIVERSAL SEARCH WIDGET */}
          <div className="booking-widget-wrapper">
            <form className="booking-widget" onSubmit={handleSearchSubmit}>
              <div className="widget-top-bar">
                <div className="mode-tabs">
                  <button
                    type="button"
                    className={bookingMode === "stays" ? "active" : ""}
                    onClick={() => setBookingMode("stays")}
                  >
                    Boutique Stays
                  </button>
                  <button
                    type="button"
                    className={bookingMode === "packages" ? "active" : ""}
                    onClick={() => setBookingMode("packages")}
                  >
                    Flight + Hotel Packages
                  </button>
                </div>

                <div className="widget-perk">
                  <span className="perk-dot" />
                  <span>
                    Complimentary breakfast &amp; late checkout on direct
                    bookings
                  </span>
                </div>
              </div>

              <div className="booking-form-grid">
                <div className="field-box">
                  <label htmlFor="universal-search">
                    Location, City or Sanctuary
                  </label>
                  <input
                    id="universal-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Try Zanzibar, Lagos, Oia, Cape Town..."
                  />
                </div>

                <div className="field-box">
                  <label htmlFor="checkin-input">Check-In</label>
                  <input
                    id="checkin-input"
                    type="date"
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                  />
                </div>

                <div className="field-box">
                  <label htmlFor="checkout-input">Check-Out</label>
                  <input
                    id="checkout-input"
                    type="date"
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                  />
                </div>

                <div className="field-box">
                  <label htmlFor="guests-select">Guests</label>
                  <select
                    id="guests-select"
                    value={guestsCount}
                    onChange={(e) => setGuestsCount(Number(e.target.value))}
                  >
                    <option value={1}>1 Guest · Solo</option>
                    <option value={2}>2 Guests · 1 Suite</option>
                    <option value={4}>4 Guests · 2 Suites</option>
                    <option value={6}>6 Guests · Private Villa</option>
                  </select>
                </div>

                <button type="submit" className="btn-primary search-cta">
                  Search Escapes →
                </button>
              </div>

              <div className="quick-chips-row">
                <span className="chips-label">Popular:</span>
                {QUICK_DESTINATIONS.map((place) => (
                  <button
                    key={place}
                    type="button"
                    className={`chip-btn ${
                      searchQuery.toLowerCase() === place.toLowerCase()
                        ? "active"
                        : ""
                    }`}
                    onClick={() => {
                      setSearchQuery(place);
                      navigate("/explore");
                    }}
                  >
                    {place}
                  </button>
                ))}
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* DYNAMIC LOCATION SHELVES */}
      <section className="shelves-section" id="stays">
        <div className="container">
          <div className="section-header" style={{ marginBottom: "1.5rem" }}>
            <div>
              <p className="eyebrow">Curated Collections</p>
              <h2 className="section-title">Explore by Destination</h2>
            </div>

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
          </div>

          {visibleShelves.map((shelf) => (
            <div key={shelf.id} className="location-shelf">
              <div className="shelf-header">
                <button
                  type="button"
                  className="shelf-title-btn"
                  onClick={() => {
                    setSearchQuery(shelf.city);
                    navigate("/explore");
                  }}
                >
                  <span>{shelf.heading || shelf.title}</span>
                  <span className="shelf-arrow">→</span>
                </button>
              </div>

              <div className="shelf-track">
                {shelf.stays.map((stay) => (
                  <CompactStayCard key={stay.id} stay={stay} />
                ))}
              </div>
            </div>
          ))}

          <div className="section-cta-center">
            <Link to="/explore" className="btn-ghost">
              Explore All {stays.length} Sanctuaries &amp; Map View →
            </Link>
          </div>
        </div>
      </section>

      {/* SIGNATURE HOLIDAY PACKAGES */}
      <section className="packages-section" id="packages">
        <div className="container">
          <div className="packages-grid">
            <div className="packages-copy">
              <p className="eyebrow">Signature Holiday Packages</p>
              <h2 className="hero-title">
                Flight, Chauffeur &amp; Villa—One <em>Seamless</em> Itinerary.
              </h2>
              <p className="hero-subtitle">
                Skip the friction of juggling multiple reservations. Our bundled
                holiday escapes pair flexible commercial or private flights with
                vetted boutique stays and private ground transfers.
              </p>

              <div className="package-highlights">
                <div className="highlight-card">
                  <strong>24/7 Concierge</strong>
                  <span>
                    Direct WhatsApp &amp; phone support from takeoff to
                    checkout.
                  </span>
                </div>
                <div className="highlight-card">
                  <strong>Zero-Fee Changes</strong>
                  <span>
                    Modify travel dates up to 72 hours before departure.
                  </span>
                </div>
                <div className="highlight-card">
                  <strong>Vetted Partners</strong>
                  <span>
                    Hand-picked properties with verified luxury standards.
                  </span>
                </div>
              </div>

              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setBookingMode("packages");
                  navigate("/explore");
                }}
              >
                Explore Holiday Packages →
              </button>
            </div>

            <div className="packages-media">
              <img
                src="https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1000&q=80"
                alt="Thatched coastal villa and pool deck for bundled holiday packages"
              />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}