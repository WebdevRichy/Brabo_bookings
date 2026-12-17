import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useBooking } from "../context/BookingContext";

export default function AuthPage() {
  const { user, setUser, currency, setCurrency, setToastMessage } =
    useBooking();
  const navigate = useNavigate();

  const [isRegister, setIsRegister] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [homeCity, setHomeCity] = useState("Lagos");

  const handleSubmit = (e) => {
    e.preventDefault();
    const profile = {
      name: isRegister ? name.trim() || "Brabo Member" : email.split("@")[0],
      email: email.trim(),
      whatsapp: whatsapp.trim() || "+234 800 000 0000",
      homeCity,
      tier: "Atelier Member",
    };
    setUser(profile);
    setToastMessage(`Welcome to Brabo Bookings, ${profile.name}`);
    navigate("/explore");
  };

  if (user) {
    return (
      <section className="page-section">
        <div className="container" style={{ maxWidth: "620px" }}>
          <div className="checkout-card">
            <p className="eyebrow">{user.tier}</p>
            <h1 className="detail-title">{user.name}</h1>
            <p className="drawer-stay-meta">
              {user.email} · {user.whatsapp} · Home Hub: {user.homeCity}
            </p>

            <div className="summary-card">
              <div className="summary-row">
                <span>Preferred Billing Currency</span>
                <div className="currency-pill">
                  <button
                    type="button"
                    className={currency === "USD" ? "active" : ""}
                    onClick={() => setCurrency("USD")}
                  >
                    USD
                  </button>
                  <button
                    type="button"
                    className={currency === "NGN" ? "active" : ""}
                    onClick={() => setCurrency("NGN")}
                  >
                    NGN
                  </button>
                </div>
              </div>
              <div className="summary-row">
                <span>Concierge Fast-Track</span>
                <strong>Enabled</strong>
              </div>
            </div>

            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => navigate("/trips")}
              >
                View My Trips
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setUser(null);
                  setToastMessage("Signed out");
                }}
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="page-section">
      <div className="container" style={{ maxWidth: "520px" }}>
        <div className="checkout-card">
          <p className="eyebrow">Atelier Membership</p>
          <h1 className="detail-title" style={{ fontSize: "2.25rem" }}>
            {isRegister ? "Create Your Traveler Profile" : "Welcome Back"}
          </h1>
          <p className="drawer-stay-meta">
            Save favorite villas, unlock split-pay group holds, and pre-fill
            airport transfer details.
          </p>

          <div className="mode-tabs" style={{ marginBottom: "1.25rem" }}>
            <button
              type="button"
              className={isRegister ? "active" : ""}
              onClick={() => setIsRegister(true)}
            >
              Sign Up
            </button>
            <button
              type="button"
              className={!isRegister ? "active" : ""}
              onClick={() => setIsRegister(false)}
            >
              Sign In
            </button>
          </div>

          <form onSubmit={handleSubmit} className="detail-inputs-stack">
            {isRegister && (
              <div className="field-box">
                <label htmlFor="auth-name">Full Name</label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Morakinyo Richard"
                />
              </div>
            )}

            <div className="field-box">
              <label htmlFor="auth-email">Email Address</label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>

            {isRegister && (
              <>
                <div className="field-box">
                  <label htmlFor="auth-wa">WhatsApp Number</label>
                  <input
                    id="auth-wa"
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+234 800 000 0000"
                  />
                </div>

                <div className="field-box">
                  <label htmlFor="auth-city">Departure Hub City</label>
                  <select
                    id="auth-city"
                    value={homeCity}
                    onChange={(e) => setHomeCity(e.target.value)}
                  >
                    <option>Lagos</option>
                    <option>Abuja</option>
                    <option>London</option>
                    <option>Johannesburg</option>
                    <option>Nairobi</option>
                    <option>New York</option>
                  </select>
                </div>
              </>
            )}

            <button
              type="submit"
              className="btn-primary"
              style={{ width: "100%", marginTop: "0.5rem" }}
            >
              {isRegister ? "Join Brabo Bookings →" : "Sign In →"}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}