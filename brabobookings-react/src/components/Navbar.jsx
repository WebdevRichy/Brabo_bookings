import React from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useBooking } from "../context/BookingContext";

export default function Navbar() {
  const {
    currency,
    setCurrency,
    setBookingMode,
    searchQuery,
    savedTrips,
    wishlistIds,
    user,
  } = useBooking();
  const navigate = useNavigate();
  const location = useLocation();

  const isCheckout = location.pathname.startsWith("/checkout");
  const totalSaved = savedTrips.length + wishlistIds.length;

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
            {totalSaved > 0 && <span className="trip-badge">{totalSaved}</span>}
          </Link>

          <Link to="/auth" className="btn-ghost account-chip">
            {user ? user.name.split(" ")[0] : "Sign In"}
          </Link>
        </div>

        {/* Mobile Full-Width Search Pill (visible <= 768px) */}
        <button
          type="button"
          className="mobile-search-pill"
          onClick={() => navigate("/explore")}
          aria-label="Search destinations"
        >
          <span className="pill-search-icon">⌕</span>
          <span className="pill-search-text">
            {searchQuery ? searchQuery : "Where to? · Dates · Guests"}
          </span>
        </button>
      </div>
    </header>
  );
}