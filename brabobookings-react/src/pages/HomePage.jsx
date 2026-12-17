import React, { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useBooking } from "../context/BookingContext";
import { STAYS_DATA, CATEGORIES, searchStays } from "../data/staysData";
import StayCard from "../components/StayCard";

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

  const previewStays = useMemo(
    () =>
      searchStays(STAYS_DATA, {
        query: searchQuery,
        category: activeCategory,
        minGuests: guestsCount,
      }),
    [searchQuery, activeCategory, guestsCount]
  );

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
              <div>
                <p className="eyebrow">The Editorial Booking Atelier</p>
                <h1 className="hero-title">
                  Curated stays &amp; <em>effortless</em> escapes, tailored for
                  the modern traveler.
                </h1>
                <p className="hero-subtitle">
                  Discover hand-vetted boutique sanctuaries, private coastal
                  villas, and seamless flight-plus-stay itineraries across Africa
                  and the Mediterranean.
                </p>
              </div>

              <div className="hero-meta-row">
                <div className="meta-stat">
                  <strong>140+</strong>
                  <span>Vetted Boutique Stays</span>
                </div>
                <div className="meta-stat">
                  <strong>24/7</strong>
                  <span>Dedicated Travel Concierge</span>
                </div>
                <div className="meta-stat">
                  <strong>0%</strong>
                  <span>Rescheduling Fees</span>
                </div>
              </div>
            </div>

            <Link to="/stay/zuri-cliffside-sanctuary-zanzibar" className="hero-card">
              <img
                src="https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=1000&q=80"
                alt="The Zuri Cliffside Sanctuary overlooking turquoise ocean water"
              />
              <div className="hero-card-caption">
                <span>
                  <strong>Featured Sanctuary:</strong> The Zuri Cliffside,
                  Zanzibar
                </span>
                <span className="hero-rating">★ 4.96 →</span>
              </div>
            </Link>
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

      {/* CURATED STAYS (HORIZONTAL CAROUSEL ON MOBILE, GRID ON LAPTOP) */}
      <section className="stays-section" id="stays">
        <div className="container">
          <div className="section-header">
            <div>
              <p className="eyebrow">Curated Edit — Winter / Spring</p>
              <h2 className="section-title">
                {bookingMode === "packages"
                  ? "Flight + Stay Holiday Packages"
                  : "Handpicked Sanctuaries"}
              </h2>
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

          <div className="stays-grid mobile-snap-track">
            {previewStays.map((stay) => (
              <StayCard key={stay.id} stay={stay} />
            ))}
          </div>

          <div className="section-cta-center">
            <Link to="/explore" className="btn-ghost">
              Explore All Sanctuaries &amp; Map View →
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