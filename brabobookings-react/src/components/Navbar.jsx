import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useBooking } from "../context/BookingContext";

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function Navbar() {
  const {
    stays = [],
    currency,
    setCurrency,
    bookingMode = "stays",
    setBookingMode,
    searchQuery = "",
    setSearchQuery,
    checkIn = "",
    setCheckIn,
    checkOut = "",
    setCheckOut,
    guestsCount = 2,
    setGuestsCount,
    savedTrips,
    wishlistIds,
    user,
  } = useBooking();

  const navigate = useNavigate();
  const location = useLocation();
  const searchInputRef = useRef(null);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [draftQuery, setDraftQuery] = useState(searchQuery);
  const [draftMode, setDraftMode] = useState(bookingMode);
  const [draftCheckIn, setDraftCheckIn] = useState(checkIn);
  const [draftCheckOut, setDraftCheckOut] = useState(checkOut);
  const [draftGuests, setDraftGuests] = useState(guestsCount);

  const todayStr = new Date().toISOString().slice(0, 10);
  const isCheckout = location.pathname.startsWith("/checkout");
  const totalSaved = savedTrips.length + wishlistIds.length;

  // Build quick destination chips dynamically from live stays
  const quickDestinations = useMemo(() => {
    const cities = Array.from(
      new Set(
        stays
          .map((s) => (s.city || s.country || "").trim())
          .filter(Boolean)
      )
    );
    return cities.length > 0
      ? cities.slice(0, 6)
      : ["Lagos", "Santorini", "Cape Town", "Accra"];
  }, [stays]);

  const openSearchModal = () => {
    setDraftQuery(searchQuery || "");
    setDraftMode(bookingMode || "stays");
    setDraftCheckIn(checkIn || todayStr);
    setDraftCheckOut(checkOut || addDays(checkIn || todayStr, 3));
    setDraftGuests(guestsCount || 2);
    setIsSearchOpen(true);
  };

  // Auto-focus destination input & lock background scrolling while modal is open
  useEffect(() => {
    if (!isSearchOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 60);

    const handleKeyDown = (e) => {
      if (e.key === "Escape") setIsSearchOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isSearchOpen]);

  // Close modal if route changes
  useEffect(() => {
    setIsSearchOpen(false);
  }, [location.pathname]);

  const handleDraftCheckInChange = (nextIn) => {
    setDraftCheckIn(nextIn);
    if (draftCheckOut && nextIn >= draftCheckOut) {
      setDraftCheckOut(addDays(nextIn, 1));
    }
  };

  const handleClearSearch = () => {
    setDraftQuery("");
    setDraftMode("stays");
    setDraftGuests(2);
    setSearchQuery?.("");
    searchInputRef.current?.focus();
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setBookingMode?.(draftMode);
    setSearchQuery?.(draftQuery.trim());
    if (draftCheckIn) setCheckIn?.(draftCheckIn);
    if (draftCheckOut) setCheckOut?.(draftCheckOut);
    setGuestsCount?.(draftGuests);
    setIsSearchOpen(false);
    navigate("/explore");
  };

  const pillSummary = searchQuery
    ? `${searchQuery} · ${guestsCount} ${guestsCount === 1 ? "guest" : "guests"}`
    : "Where to? · Dates · Guests";

  if (isCheckout) {
    return (
      <header className="navbar navbar--checkout">
        <div className="container nav-inner nav-inner--checkout">
          <button
            type="button"
            className="checkout-back-btn"
            onClick={() => navigate(-1)}
          >
            ← Back
          </button>

          <Link to="/" className="brand-logo">
            brabobookings<span>.com</span>
          </Link>

          <div className="checkout-secure-badge">
            <span aria-hidden="true">🔒</span> Secure Checkout
          </div>
        </div>
      </header>
    );
  }

  return (
    <>
      <header className="navbar">
        <div className="container nav-inner">
          <Link to="/" className="brand-logo">
            brabobookings<span>.com</span>
          </Link>

          {/* Desktop Primary Links */}
          <nav className="nav-links" aria-label="Primary Navigation">
            <NavLink to="/explore" onClick={() => setBookingMode("stays")}>
              Stays
            </NavLink>
            <NavLink to="/explore" onClick={() => setBookingMode("packages")}>
              Curated Packages
            </NavLink>
            <NavLink to="/explore">Destinations</NavLink>
            <NavLink to="/trips">My Trips</NavLink>
          </nav>

          <div className="nav-actions">
            <div className="currency-pill" role="group" aria-label="Currency">
              <button
                type="button"
                className={currency === "USD" ? "active" : ""}
                onClick={() => setCurrency("USD")}
              >
                USD
              </button>
              <button
                type="button"
                className={currency === "EUR" ? "active" : ""}
                onClick={() => setCurrency("EUR")}
              >
                EUR
              </button>
            </div>

            <Link to="/trips" className="btn-ghost desktop-only-btn">
              My Trips
              {totalSaved > 0 && (
                <span className="trip-badge">{totalSaved}</span>
              )}
            </Link>

            <Link to="/auth" className="btn-ghost account-chip">
              {user ? user.name.split(" ")[0] : "Sign In"}
            </Link>
          </div>

          {/* Mobile Full-Width Search Pill (visible <= 768px) */}
          <button
            type="button"
            className="mobile-search-pill"
            onClick={openSearchModal}
            aria-label="Open destination search"
            aria-expanded={isSearchOpen}
          >
            <span className="pill-search-icon" aria-hidden="true">
              ⌕
            </span>
            <span className="pill-search-text">{pillSummary}</span>
          </button>
        </div>
      </header>

      {/* Mobile Full-Screen Search Sheet */}
      {isSearchOpen && (
        <div
          className="mobile-search-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Search Sanctuaries"
        >
          <div className="mobile-search-header">
            <div className="mode-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={draftMode === "stays"}
                className={draftMode === "stays" ? "active" : ""}
                onClick={() => setDraftMode("stays")}
              >
                Stays
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={draftMode === "packages"}
                className={draftMode === "packages" ? "active" : ""}
                onClick={() => setDraftMode("packages")}
              >
                Packages
              </button>
            </div>

            <button
              type="button"
              className="mobile-search-close"
              onClick={() => setIsSearchOpen(false)}
              aria-label="Close search"
            >
              ×
            </button>
          </div>

          <form className="mobile-search-form" onSubmit={handleSearchSubmit}>
            <div className="mobile-search-body">
              {/* Destination Search Input */}
              <div className="mobile-search-card">
                <label
                  htmlFor="mobile-destination-input"
                  className="mobile-search-card-title"
                >
                  Where to?
                </label>

                <div className="mobile-search-input-wrap">
                  <span className="pill-search-icon" aria-hidden="true">
                    ⌕
                  </span>
                  <input
                    ref={searchInputRef}
                    id="mobile-destination-input"
                    type="search"
                    enterKeyHint="search"
                    value={draftQuery}
                    onChange={(e) => setDraftQuery(e.target.value)}
                    placeholder="City, villa, or country..."
                    autoComplete="off"
                  />
                  {draftQuery && (
                    <button
                      type="button"
                      className="mobile-search-clear-input"
                      onClick={() => {
                        setDraftQuery("");
                        searchInputRef.current?.focus();
                      }}
                      aria-label="Clear search text"
                    >
                      ×
                    </button>
                  )}
                </div>

                <div className="mobile-search-chips">
                  {quickDestinations.map((dest) => (
                    <button
                      key={dest}
                      type="button"
                      className={`chip-btn ${
                        draftQuery.toLowerCase() === dest.toLowerCase()
                          ? "active"
                          : ""
                      }`}
                      onClick={() => setDraftQuery(dest)}
                    >
                      {dest}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dates Card */}
              <div className="mobile-search-card">
                <span className="mobile-search-card-title">When</span>
                <div className="mobile-search-dates">
                  <div className="field-box">
                    <label htmlFor="mobile-checkin">Check-in</label>
                    <input
                      id="mobile-checkin"
                      type="date"
                      min={todayStr}
                      value={draftCheckIn}
                      onChange={(e) => handleDraftCheckInChange(e.target.value)}
                    />
                  </div>
                  <div className="field-box">
                    <label htmlFor="mobile-checkout">Check-out</label>
                    <input
                      id="mobile-checkout"
                      type="date"
                      min={draftCheckIn ? addDays(draftCheckIn, 1) : todayStr}
                      value={draftCheckOut}
                      onChange={(e) => setDraftCheckOut(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Guests Card */}
              <div className="mobile-search-card mobile-search-guests-row">
                <div>
                  <span className="mobile-search-card-title" style={{ marginBottom: 2 }}>
                    Who
                  </span>
                  <span className="mobile-search-sublabel">
                    {draftGuests} {draftGuests === 1 ? "guest" : "guests"}
                  </span>
                </div>

                <div className="guest-stepper">
                  <button
                    type="button"
                    onClick={() =>
                      setDraftGuests((g) => Math.max(1, Number(g) - 1))
                    }
                    disabled={draftGuests <= 1}
                    aria-label="Decrease guests"
                  >
                    −
                  </button>
                  <span>{draftGuests}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftGuests((g) => Math.min(12, Number(g) + 1))
                    }
                    disabled={draftGuests >= 12}
                    aria-label="Increase guests"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Sticky Footer Actions */}
            <div className="mobile-search-footer">
              <button
                type="button"
                className="mobile-search-reset"
                onClick={handleClearSearch}
              >
                Clear all
              </button>
              <button type="submit" className="btn-primary mobile-search-submit">
                Search Sanctuaries
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}