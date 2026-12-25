import React from "react";
import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <section className="page-section">
      <div className="container">
        <div className="empty-state">
          <p className="eyebrow">404 — Off the Map</p>
          <h3>We couldn&apos;t find that page</h3>
          <p>
            The sanctuary or route you&apos;re looking for may have moved or no
            longer exists.
          </p>
          <div className="empty-actions">
            <Link to="/" className="btn-primary search-cta">
              Back to Home
            </Link>
            <Link to="/explore" className="btn-ghost">
              Explore All Stays
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}