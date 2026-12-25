import React from "react";
import { Link } from "react-router-dom";

const FAQS = [
  {
    q: "How does 48-Hour Group Split-Pay work?",
    a: "When you choose Split 2, 3, or 4 Ways at checkout, you only pay your individual share to lock the sanctuary for 48 hours. We generate a shareable invite link so your friends can pay their portions directly—no one has to front the full bill.",
  },
  {
    q: "What happens if a friend doesn't pay within 48 hours?",
    a: "You are never automatically charged for someone else's share. If the group balance isn't completed within 48 hours, the hold expires and your initial share is refunded in full.",
  },
  {
    q: "What is your cancellation and rescheduling policy?",
    a: "All direct bookings include 0% rescheduling fees up to 72 hours before check-in. Full refunds are available for cancellations made at least 7 days prior to arrival.",
  },
  {
    q: "Which currencies and payment methods are supported?",
    a: "You can browse and settle in USD or EUR via Stripe (Visa, Mastercard, Amex, SEPA, Apple Pay), or pay locally via Paystack (Bank Transfer, USSD, and local cards).",
  },
];

export default function HelpPage() {
  return (
    <section className="page-section">
      <div className="container">
        <p className="eyebrow">Concierge &amp; Policies</p>
        <h1 className="detail-title" style={{ marginBottom: "0.75rem" }}>
          How Brabo Bookings Works
        </h1>
        <p className="hero-subtitle" style={{ marginBottom: "2.25rem" }}>
          Transparent rules for group split payments, flexible rescheduling, and
          24/7 WhatsApp concierge support.
        </p>

        <div style={{ display: "grid", gap: "1rem", maxWidth: "780px" }}>
          {FAQS.map((item) => (
            <div key={item.q} className="checkout-card" style={{ marginBottom: 0 }}>
              <h2
                className="detail-block-heading"
                style={{ fontSize: "1.3rem", marginBottom: "0.45rem" }}
              >
                {item.q}
              </h2>
              <p style={{ fontSize: "0.94rem", lineHeight: 1.65, color: "var(--text-muted)" }}>
                {item.a}
              </p>
            </div>
          ))}
        </div>

        <div style={{ marginTop: "2rem" }}>
          <Link to="/explore" className="btn-primary search-cta">
            Start Exploring Sanctuaries →
          </Link>
        </div>
      </div>
    </section>
  );
}