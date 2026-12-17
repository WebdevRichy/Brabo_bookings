import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useBooking } from "../context/BookingContext";

export default function Footer() {
  const { setBookingMode, setToastMessage } = useBooking();
  const [dispatchEmail, setDispatchEmail] = useState("");

  const handleDispatchSubmit = (e) => {
    e.preventDefault();
    if (!dispatchEmail.trim()) return;
    setToastMessage("Subscribed to The Dispatch");
    setDispatchEmail("");
  };

  return (
    <footer className="footer footer-dark" id="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Link to="/" className="brand-logo footer-brand-logo">
              brabobookings<span>.com</span>
            </Link>
            <p className="footer-brand-desc">
              An editorial travel &amp; hospitality platform curating soulful
              boutique hotels and effortless holiday packages across Africa and
              beyond.
            </p>
          </div>

          <div>
            <h3 className="footer-heading">Explore</h3>
            <ul className="footer-links">
              <li>
                <Link to="/explore" onClick={() => setBookingMode("stays")}>
                  Boutique Stays
                </Link>
              </li>
              <li>
                <Link to="/explore" onClick={() => setBookingMode("packages")}>
                  Holiday Packages
                </Link>
              </li>
              <li>
                <Link to="/explore">Coastal Villas</Link>
              </li>
              <li>
                <Link to="/trips">Saved Itineraries</Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="footer-heading">Account &amp; Concierge</h3>
            <ul className="footer-links">
              <li>
                <Link to="/auth">Member Sign In</Link>
              </li>
              <li>
                <Link to="/auth">Create Traveler Profile</Link>
              </li>
              <li>
                <Link to="/trips">24/7 Concierge Desk</Link>
              </li>
              <li>
                <Link to="/explore">Curation Standard</Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="footer-heading">The Dispatch</h3>
            <p className="dispatch-copy">
              Receive seasonal edits, private villa openings, and member-only
              flight bundles.
            </p>
            <form className="dispatch-form" onSubmit={handleDispatchSubmit}>
              <input
                type="email"
                required
                value={dispatchEmail}
                onChange={(e) => setDispatchEmail(e.target.value)}
                placeholder="Enter your email"
                aria-label="Enter your email"
                className="dispatch-input"
              />
              <button type="submit" className="btn-primary dispatch-btn">
                Join
              </button>
            </form>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            © 2026 Brabo Bookings Atelier · Curated Boutique Stays &amp; Holiday
            Packages
          </span>
          <span>USD · NGN Direct Booking</span>
        </div>
      </div>
    </footer>
  );
}