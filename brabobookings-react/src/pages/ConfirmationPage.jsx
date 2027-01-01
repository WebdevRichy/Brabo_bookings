import React, { useEffect, useRef, useState, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { useBooking } from "../context/BookingContext";
import { formatPrice } from "../data/staysData";
import { buildBookingConciergeUrl } from "../utils/whatsapp";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5050")
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

function formatStatusLabel(rawStatus) {
  if (rawStatus === "group_hold") return "48h Group Hold";
  if (rawStatus === "confirmed") return "Confirmed";
  if (rawStatus === "expired") return "Hold Expired";
  if (rawStatus === "cancelled") return "Cancelled";
  return rawStatus || "Confirmed";
}

function normalizeServerBooking(data) {
  return {
    bookingId: data.id,
    userId: data.user_id || null,
    stayId: data.stay_id,
    guestName: data.guest_name,
    guestEmail: data.guest_email,
    guestWhatsapp: data.guest_whatsapp || "",
    arrivalNotes: data.arrival_notes || "",
    bookingMode: data.booking_mode || "stays",
    checkIn: String(data.check_in).slice(0, 10),
    checkOut: String(data.check_out).slice(0, 10),
    nights: Number(data.nights || 1),
    guestsCount: Number(data.guests_count || 1),
    arrivalAddon: Boolean(data.arrival_addon),
    totalUSD: Number(data.total_usd || 0),
    currencyPaid: data.currency_paid || "USD",
    splitCount: Number(data.split_count || 1),
    perPersonUSD: Number(data.per_person_usd || data.total_usd || 0),
    paymentRail: data.payment_rail || "stripe",
    rawStatus: data.status,
    status: formatStatusLabel(data.status),
    holdExpiresAt: data.hold_expires_at || null,
    hotelConfirmationCode: data.hotel_confirmation_code || null,
    stay: {
      id: data.stay_id,
      slug: data.stay_slug,
      title: data.stay_title,
      location: data.stay_location,
      image: data.stay_image,
    },
    splits: Array.isArray(data.splits) ? data.splits : [],
  };
}

export default function ConfirmationPage() {
  const { bookingId } = useParams();
  const { getTripById, currency, user, setToastMessage } = useBooking();
  const localFallback = getTripById(bookingId);

  const [trip, setTrip] = useState(localFallback || null);
  const [loading, setLoading] = useState(true);

  // Friend share payment form state
  const [activeSplitId, setActiveSplitId] = useState(null);
  const [payerName, setPayerName] = useState("");
  const [payerEmail, setPayerEmail] = useState("");
  const [payerRail, setPayerRail] = useState("stripe");
  const [payingSplit, setPayingSplit] = useState(false);
  const [payError, setPayError] = useState("");
  const [justPaidShare, setJustPaidShare] = useState(false);
  const hasAutoOpenedSlot = useRef(false);

  const fetchLiveBooking = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/bookings/${bookingId}`);
      if (res.ok) {
        const data = await res.json();
        setTrip(normalizeServerBooking(data));
      } else if (!localFallback) {
        setTrip(null);
      }
    } catch {
      // Keep local fallback if API is unreachable
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    hasAutoOpenedSlot.current = false;
    fetchLiveBooking();
  }, [fetchLiveBooking]);

  const isLeadGuest = Boolean(
    trip &&
      ((user?.email &&
        trip.guestEmail &&
        user.email.toLowerCase() === trip.guestEmail.toLowerCase()) ||
        (user?.id && trip.userId && Number(user.id) === Number(trip.userId)) ||
        (!user && localFallback))
  );

  const splits = trip?.splits || [];
  const viewerAlreadyPaid =
    justPaidShare ||
    Boolean(
      user?.email &&
        splits.some(
          (s) =>
            s.status === "paid" &&
            s.guest_email &&
            s.guest_email.toLowerCase() === user.email.toLowerCase()
        )
    );

  // Pre-fill signed-in friend's name & email
  useEffect(() => {
    if (!isLeadGuest && user) {
      setPayerName((prev) => prev || user.name || "");
      setPayerEmail((prev) => prev || user.email || "");
    }
  }, [isLeadGuest, user]);

  // Auto-open the first pending share for an invited friend so they see the payment form immediately
  useEffect(() => {
    if (
      !loading &&
      trip &&
      !isLeadGuest &&
      !viewerAlreadyPaid &&
      !hasAutoOpenedSlot.current &&
      trip.rawStatus === "group_hold"
    ) {
      const firstPending = splits.find((s) => s.status !== "paid");
      if (firstPending) {
        setActiveSplitId(firstPending.id);
        hasAutoOpenedSlot.current = true;
      }
    }
  }, [loading, trip, isLeadGuest, viewerAlreadyPaid, splits]);

  if (loading && !trip) {
    return (
      <section className="page-section">
        <div className="container">
          <div className="empty-state">
            <h3>Loading reservation {bookingId}...</h3>
            <p>Fetching live booking and split-pay status.</p>
          </div>
        </div>
      </section>
    );
  }

  if (!trip) {
    return (
      <section className="page-section">
        <div className="container">
          <div className="empty-state">
            <h3>Reservation not found</h3>
            <p>
              We couldn&apos;t locate booking reference{" "}
              <strong>{bookingId}</strong>. Double-check the invite link or
              explore more sanctuaries.
            </p>
            <div className="empty-actions">
              <Link to="/trips" className="btn-primary search-cta">
                View My Trips
              </Link>
              <Link to="/explore" className="btn-ghost">
                Explore Sanctuaries
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const activeCurrency = trip.currencyPaid || currency;
  const isSplit = trip.splitCount > 1;
  const paidCount = splits.length
    ? splits.filter((s) => s.status === "paid").length
    : 1;
  const isExpiredOrCancelled =
    trip.rawStatus === "expired" || trip.rawStatus === "cancelled";
  const allPaid =
    !isSplit ||
    (splits.length > 0 && paidCount === splits.length) ||
    trip.rawStatus === "confirmed";

  const inviteUrl = `${window.location.origin}/confirmation/${trip.bookingId}`;

  const handleCopyInviteLink = () => {
    navigator.clipboard?.writeText(inviteUrl);
    setToastMessage("Split-pay link copied — paste it directly in any chat");
  };

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `You're invited to ${trip.stay.title} (${trip.checkIn} → ${trip.checkOut}). Ref: ${trip.bookingId}. Your ${trip.splitCount}-way share is ${formatPrice(
      trip.perPersonUSD,
      activeCurrency
    )}. Claim and pay your spot here: ${inviteUrl}`
  )}`;

  const conciergeUrl = buildBookingConciergeUrl({
    bookingId: trip.bookingId,
    stayTitle: trip.stay.title,
    checkIn: trip.checkIn,
    checkOut: trip.checkOut,
    guestsCount: trip.guestsCount,
    arrivalAddon: trip.arrivalAddon ?? trip.arrivalIncluded,
    hotelConfirmationCode: trip.hotelConfirmationCode,
    status: trip.status,
  });

  const handlePaySplitShare = async (e) => {
    e.preventDefault();
    if (!activeSplitId) return;

    setPayError("");
    setPayingSplit(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/bookings/${trip.bookingId}/splits/${activeSplitId}/pay`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            guestName: payerName.trim(),
            guestEmail: payerEmail.trim(),
            paymentRail: payerRail,
          }),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not complete share payment.");
      }

      setTrip(normalizeServerBooking(data));
      setActiveSplitId(null);
      setJustPaidShare(true);
      setToastMessage(
        data.allPaid
          ? "All shares paid! This reservation is now fully confirmed."
          : "Share paid! Your spot is locked in."
      );
    } catch (err) {
      setPayError(err.message || "Payment failed.");
    } finally {
      setPayingSplit(false);
    }
  };

  const leadFirstName = (trip.guestName || "Your host").split(" ")[0];
  const whatsappDisplay = trip.guestWhatsapp || trip.whatsapp;
  const arrivalIncluded = trip.arrivalAddon ?? trip.arrivalIncluded;
  const notesDisplay = trip.arrivalNotes || trip.specialRequest;
  const expiresLabel = trip.holdExpiresAt
    ? new Date(trip.holdExpiresAt).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  // Dynamic eyebrow & heading based on who is viewing
  const eyebrowText = isExpiredOrCancelled
    ? trip.status
    : allPaid
    ? "Reservation Confirmed"
    : isLeadGuest
    ? "48-Hour Group Hold Active"
    : viewerAlreadyPaid
    ? "Your Share Is Paid"
    : "Group Split-Pay Invite";

  const headlineText = isExpiredOrCancelled
    ? `This hold is ${trip.status.toLowerCase()}.`
    : isLeadGuest
    ? isSplit && !allPaid
      ? `Your villa is held, ${leadFirstName}.`
      : `Pack your bags, ${leadFirstName}.`
    : allPaid
    ? `You're all set for ${trip.stay.title}.`
    : viewerAlreadyPaid
    ? `Your spot is locked in for ${trip.stay.title}.`
    : `${leadFirstName} invited you to ${trip.stay.title}.`;

  return (
    <section className="page-section">
      <div className="container">
        <div className="detail-topbar">
          <span className="eyebrow" style={{ marginBottom: 0 }}>
            {eyebrowText}
          </span>
          <span className="back-link">Ref: {trip.bookingId}</span>
        </div>

        <h1 className="detail-title" style={{ marginBottom: "0.5rem" }}>
          {headlineText}
        </h1>

        {isLeadGuest ? (
          <p className="detail-submeta" style={{ marginBottom: "2rem" }}>
            Confirmation sent to <strong>{trip.guestEmail}</strong>
            {whatsappDisplay ? (
              <>
                {" "}
                · WhatsApp concierge connected on{" "}
                <strong>{whatsappDisplay}</strong>
              </>
            ) : null}
          </p>
        ) : (
          <p className="detail-submeta" style={{ marginBottom: "2rem" }}>
            Hosted by <strong>{trip.guestName}</strong> · {trip.checkIn} →{" "}
            {trip.checkOut} ({trip.nights} nights)
            {!allPaid && !isExpiredOrCancelled && expiresLabel
              ? ` · Hold expires ${expiresLabel}`
              : ""}
          </p>
        )}

        <div className="checkout-grid">
          <div>
            {isSplit && (
              <div className="checkout-card">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "0.5rem",
                    marginBottom: "0.6rem",
                  }}
                >
                  <h2
                    className="detail-block-heading"
                    style={{ marginBottom: 0 }}
                  >
                    {isLeadGuest
                      ? `Group Split-Pay Tracker (${paidCount} of ${trip.splitCount} Paid)`
                      : `Claim Your Share (${paidCount} of ${trip.splitCount} Paid)`}
                  </h2>
                  {expiresLabel && !allPaid && !isExpiredOrCancelled && (
                    <span
                      style={{
                        fontSize: "0.78rem",
                        color: "var(--accent-terracotta)",
                        fontWeight: 600,
                      }}
                    >
                      Expires {expiresLabel}
                    </span>
                  )}
                </div>

                <p
                  style={{
                    fontSize: "0.9rem",
                    color: "var(--text-muted)",
                    marginBottom: "1rem",
                  }}
                >
                  {allPaid
                    ? "Every group member has settled their share. This sanctuary is officially confirmed."
                    : isLeadGuest
                    ? `Share the link below with your group. Each guest opens it to pay their ${formatPrice(
                        trip.perPersonUSD,
                        activeCurrency
                      )} share directly.`
                    : viewerAlreadyPaid
                    ? "Your share is settled. Once the remaining guests pay before the hold expires, the reservation confirms automatically."
                    : `Select an open guest spot below to pay your ${formatPrice(
                        trip.perPersonUSD,
                        activeCurrency
                      )} share and lock in your place on this trip.`}
                </p>

                {/* LIVE SPLIT SLOTS */}
                {splits.length > 0 && (
                  <div
                    style={{
                      display: "grid",
                      gap: "0.65rem",
                      marginBottom: isLeadGuest ? "1.2rem" : "0.25rem",
                    }}
                  >
                    {splits.map((slot, index) => {
                      const isPaid = slot.status === "paid";
                      const isPayingThis = activeSplitId === slot.id;

                      return (
                        <div
                          key={slot.id}
                          style={{
                            border: isPayingThis
                              ? "1px solid var(--accent-terracotta)"
                              : "1px solid rgba(0, 0, 0, 0.08)",
                            borderRadius: "12px",
                            padding: "0.85rem 1rem",
                            background: isPaid
                              ? "rgba(255, 255, 255, 0.85)"
                              : "#faf8f5",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              flexWrap: "wrap",
                              gap: "0.5rem",
                            }}
                          >
                            <div>
                              <strong style={{ fontSize: "0.92rem" }}>
                                {slot.guest_name || `Guest ${index + 1}`}
                                {index === 0 ? " (Trip Organizer)" : ""}
                              </strong>
                              <span
                                style={{
                                  display: "block",
                                  fontSize: "0.8rem",
                                  color: "var(--text-muted)",
                                }}
                              >
                                {formatPrice(slot.amount_usd, activeCurrency)}
                                {isLeadGuest && slot.guest_email
                                  ? ` · ${slot.guest_email}`
                                  : ""}
                              </span>
                            </div>

                            {isPaid ? (
                              <span
                                style={{
                                  fontSize: "0.78rem",
                                  fontWeight: 700,
                                  padding: "0.25rem 0.7rem",
                                  borderRadius: "999px",
                                  background: "rgba(34, 139, 87, 0.12)",
                                  color: "#1b6b43",
                                }}
                              >
                                ✓ Paid
                              </span>
                            ) : isExpiredOrCancelled ? (
                              <span
                                style={{
                                  fontSize: "0.78rem",
                                  color: "var(--text-muted)",
                                }}
                              >
                                Unpaid
                              </span>
                            ) : (
                              <button
                                type="button"
                                className="btn-primary"
                                style={{
                                  padding: "0.45rem 0.95rem",
                                  fontSize: "0.82rem",
                                }}
                                onClick={() => {
                                  setPayError("");
                                  setActiveSplitId(
                                    isPayingThis ? null : slot.id
                                  );
                                }}
                              >
                                {isPayingThis ? "Close" : "Pay This Share"}
                              </button>
                            )}
                          </div>

                          {/* INLINE FRIEND PAYMENT FORM */}
                          {isPayingThis && !isPaid && (
                            <form
                              onSubmit={handlePaySplitShare}
                              style={{
                                marginTop: "0.95rem",
                                paddingTop: "0.95rem",
                                borderTop: "1px solid rgba(0, 0, 0, 0.08)",
                                display: "grid",
                                gap: "0.75rem",
                              }}
                            >
                              <div className="form-two-col">
                                <div className="field-box">
                                  <label htmlFor={`split-name-${slot.id}`}>
                                    Your Full Name
                                  </label>
                                  <input
                                    id={`split-name-${slot.id}`}
                                    type="text"
                                    required
                                    value={payerName}
                                    onChange={(e) =>
                                      setPayerName(e.target.value)
                                    }
                                    placeholder="e.g. Chidi Okonkwo"
                                  />
                                </div>
                                <div className="field-box">
                                  <label htmlFor={`split-email-${slot.id}`}>
                                    Your Email
                                  </label>
                                  <input
                                    id={`split-email-${slot.id}`}
                                    type="email"
                                    required
                                    value={payerEmail}
                                    onChange={(e) =>
                                      setPayerEmail(e.target.value)
                                    }
                                    placeholder="friend@domain.com"
                                  />
                                </div>
                              </div>

                              <div className="rail-grid">
                                <button
                                  type="button"
                                  className={`rail-option ${
                                    payerRail === "paystack" ? "active" : ""
                                  }`}
                                  onClick={() => setPayerRail("paystack")}
                                >
                                  <strong>Paystack</strong>
                                  <span>Bank Transfer / Local Cards</span>
                                </button>
                                <button
                                  type="button"
                                  className={`rail-option ${
                                    payerRail === "stripe" ? "active" : ""
                                  }`}
                                  onClick={() => setPayerRail("stripe")}
                                >
                                  <strong>Stripe</strong>
                                  <span>USD / EUR / Global Cards</span>
                                </button>
                              </div>

                              {payError && (
                                <p
                                  style={{
                                    margin: 0,
                                    color: "var(--accent-terracotta)",
                                    fontSize: "0.84rem",
                                    fontWeight: 600,
                                  }}
                                >
                                  {payError}
                                </p>
                              )}

                              <button
                                type="submit"
                                className="btn-primary"
                                disabled={payingSplit}
                                style={{ width: "100%" }}
                              >
                                {payingSplit
                                  ? "Processing Share..."
                                  : `Confirm & Pay ${formatPrice(
                                      slot.amount_usd,
                                      activeCurrency
                                    )}`}
                              </button>
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {isLeadGuest && !allPaid && !isExpiredOrCancelled && (
                  <div
                    className="empty-actions"
                    style={{ justifyContent: "flex-start" }}
                  >
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={handleCopyInviteLink}
                    >
                      Copy Split-Pay Link
                    </button>
                    <a
                      href={whatsappShareUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-ghost"
                    >
                      Share on WhatsApp ↗
                    </a>
                  </div>
                )}
              </div>
            )}

            <div className="checkout-card">
              <h2 className="detail-block-heading">Itinerary Details</h2>
              <div className="summary-row">
                <span>Booking Reference</span>
                <strong>{trip.bookingId}</strong>
              </div>
              <div className="summary-row">
                <span>Status</span>
                <strong style={{ color: "var(--accent-terracotta)" }}>
                  {trip.status}
                </strong>
              </div>
              {trip.hotelConfirmationCode && (
                <div className="summary-row">
                  <span>Property Confirmation Code</span>
                  <strong>{trip.hotelConfirmationCode}</strong>
                </div>
              )}
              <div className="summary-row">
                <span>Check-In → Check-Out</span>
                <strong>
                  {trip.checkIn} → {trip.checkOut} ({trip.nights} nights)
                </strong>
              </div>
              <div className="summary-row">
                <span>Guests</span>
                <strong>{trip.guestsCount}</strong>
              </div>
              <div className="summary-row">
                <span>Arrival Logistics</span>
                <strong>
                  {arrivalIncluded
                    ? "Zero-Friction Airport Pickup Included"
                    : "Self-Arranged"}
                </strong>
              </div>
              {isLeadGuest && (
                <div className="summary-row">
                  <span>Payment Method</span>
                  <strong style={{ textTransform: "capitalize" }}>
                    {trip.paymentRail} ({activeCurrency})
                  </strong>
                </div>
              )}
              {isLeadGuest && notesDisplay && (
                <div className="summary-row">
                  <span>Guest Notes</span>
                  <strong>{notesDisplay}</strong>
                </div>
              )}
            </div>

            <div
              className="empty-actions"
              style={{ justifyContent: "flex-start" }}
            >
              {isLeadGuest ? (
                <Link to="/trips" className="btn-primary search-cta">
                  Manage in My Trips →
                </Link>
              ) : (
                <Link
                  to={`/stay/${trip.stay.slug}`}
                  className="btn-primary search-cta"
                >
                  View Property Details →
                </Link>
              )}
              <a
                href={conciergeUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-ghost"
              >
                Message Concierge on WhatsApp ↗
              </a>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => window.print()}
              >
                Print / Save Receipt
              </button>
            </div>
          </div>

          <aside className="detail-booking-card">
            <img
              src={trip.stay.image}
              alt={trip.stay.title}
              className="drawer-hero-img"
            />
            <h3 className="drawer-stay-title">{trip.stay.title}</h3>
            <p className="drawer-stay-meta">{trip.stay.location}</p>

            <div className="summary-card" style={{ marginBottom: 0 }}>
              <div className="summary-row">
                <span>Total Booking Value</span>
                <strong>{formatPrice(trip.totalUSD, activeCurrency)}</strong>
              </div>
              {isSplit && (
                <div
                  className="summary-row total"
                  style={{ color: "var(--accent-terracotta)" }}
                >
                  <span>
                    {isLeadGuest
                      ? `Per-Guest Share (1/${trip.splitCount})`
                      : `Your Share (1/${trip.splitCount})`}
                  </span>
                  <span>{formatPrice(trip.perPersonUSD, activeCurrency)}</span>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}