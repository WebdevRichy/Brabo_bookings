import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useBooking } from "../context/BookingContext";
import { GoogleLogin } from "@react-oauth/google";

export default function AuthPage() {
  const {
    user,
    registerUser,
    loginUser,
    loginWithGoogle,
    logoutUser,
    currency,
    setCurrency,
  } = useBooking();
  const navigate = useNavigate();

  const [isRegister, setIsRegister] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [homeCity, setHomeCity] = useState("Lagos");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const googleWrapRef = useRef(null);
  const [googleBtnWidth, setGoogleBtnWidth] = useState(340);

  useEffect(() => {
    const updateWidth = () => {
      if (googleWrapRef.current) {
        const w = Math.floor(googleWrapRef.current.offsetWidth);
        setGoogleBtnWidth(Math.min(340, Math.max(200, w)));
      }
    };
    updateWidth();
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      if (isRegister) {
        await registerUser({
          name: name.trim(),
          email: email.trim(),
          password,
          whatsapp: whatsapp.trim(),
        });
      } else {
        await loginUser({
          email: email.trim(),
          password,
        });
      }
      navigate("/explore");
    } catch (err) {
      setError(err.message || "Authentication failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (user) {
    return (
      <section className="page-section">
        <div className="container" style={{ maxWidth: "620px" }}>
          <div className="checkout-card">
            <p className="eyebrow">{user.tier || "Atelier Member"}</p>
            <h1 className="detail-title">{user.name}</h1>
            <p className="drawer-stay-meta">
              {user.email}
              {user.whatsapp ? ` · ${user.whatsapp}` : ""}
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
                    className={currency === "EUR" ? "active" : ""}
                    onClick={() => setCurrency("EUR")}
                  >
                    EUR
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
                onClick={logoutUser}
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
              onClick={() => {
                setIsRegister(true);
                setError("");
              }}
            >
              Sign Up
            </button>
            <button
              type="button"
              className={!isRegister ? "active" : ""}
              onClick={() => {
                setIsRegister(false);
                setError("");
              }}
            >
              Sign In
            </button>
          </div>

          {error && (
            <div
              style={{
                background: "rgba(200, 90, 50, 0.1)",
                color: "var(--accent-terracotta)",
                padding: "0.75rem 1rem",
                borderRadius: "10px",
                fontSize: "0.85rem",
                fontWeight: 600,
                marginBottom: "1rem",
              }}
            >
              {error}
            </div>
          )}

          <div
            ref={googleWrapRef}
            style={{
              width: "100%",
              display: "flex",
              justifyContent: "center",
              overflow: "hidden",
              marginBottom: "1rem",
            }}
          >
            <GoogleLogin
              onSuccess={async (credentialResponse) => {
                try {
                  setError("");
                  await loginWithGoogle(
                    credentialResponse.credential,
                    isRegister ? "signup" : "login"
                  );
                  navigate("/explore");
                } catch (err) {
                  setError(err.message || "Google sign-in failed.");
                }
              }}
              onError={() =>
                setError("Google sign-in was cancelled or failed.")
              }
              shape="pill"
              text={isRegister ? "signup_with" : "signin_with"}
              width={String(googleBtnWidth)}
            />
          </div>

          <div
            style={{
              textAlign: "center",
              fontSize: "0.78rem",
              color: "var(--text-muted)",
              margin: "0.5rem 0 1rem",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            or continue with email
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

            <div className="field-box">
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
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
              disabled={submitting}
              style={{ width: "100%", marginTop: "0.5rem" }}
            >
              {submitting
                ? "Please wait..."
                : isRegister
                ? "Join Brabo Bookings →"
                : "Sign In →"}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}