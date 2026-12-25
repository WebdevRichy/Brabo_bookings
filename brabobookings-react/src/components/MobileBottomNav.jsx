import React from "react";
import { NavLink } from "react-router-dom";
import { useBooking } from "../context/BookingContext";

export default function MobileBottomNav() {
  const { savedTrips, wishlistIds, user, setBookingMode } = useBooking();

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
      <NavLink to="/" end className="bottom-tab">
        <span className="tab-icon">⌂</span>
        <span>Home</span>
      </NavLink>

      <NavLink
        to="/explore"
        className="bottom-tab"
        onClick={() => setBookingMode("stays")}
      >
        <span className="tab-icon">⌕</span>
        <span>Explore</span>
      </NavLink>

      <NavLink to="/saved" className="bottom-tab">
        <span className="tab-icon">
          ♡{wishlistIds.length > 0 && <em className="tab-dot">{wishlistIds.length}</em>}
        </span>
        <span>Saved</span>
      </NavLink>

      <NavLink to="/trips" className="bottom-tab">
        <span className="tab-icon">
          ✈{savedTrips.length > 0 && <em className="tab-dot">{savedTrips.length}</em>}
        </span>
        <span>Trips</span>
      </NavLink>

      <NavLink to="/auth" className="bottom-tab">
        <span className="tab-icon">☺</span>
        <span>{user ? "Profile" : "Sign In"}</span>
      </NavLink>
    </nav>
  );
}