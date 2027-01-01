const RAW_CONCIERGE = import.meta.env.VITE_CONCIERGE_WHATSAPP || "";

export function sanitizeWhatsAppNumber(raw = "") {
  return String(raw || "")
    .replace(/\D/g, "")
    .replace(/^00/, "");
}

export function buildWhatsAppUrl(message, phone = "") {
  const cleanPhone = sanitizeWhatsAppNumber(phone);
  const encoded = encodeURIComponent(message);
  return cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function buildConciergeUrl(message) {
  return buildWhatsAppUrl(message, RAW_CONCIERGE);
}

export function buildBookingConciergeUrl({
  bookingId,
  stayTitle,
  checkIn,
  checkOut,
  guestsCount,
  arrivalAddon = false,
  hotelConfirmationCode = "",
  status = "",
}) {
  const lines = [
    `Hi Brabo Concierge, I need assistance with my reservation:`,
    `• Ref: ${bookingId}`,
    stayTitle ? `• Property: ${stayTitle}` : null,
    checkIn && checkOut ? `• Dates: ${checkIn} → ${checkOut}` : null,
    guestsCount ? `• Guests: ${guestsCount}` : null,
    hotelConfirmationCode ? `• Property Code: ${hotelConfirmationCode}` : null,
    arrivalAddon ? `• Airport Pickup: Included` : null,
    status ? `• Status: ${status}` : null,
  ].filter(Boolean);

  return buildConciergeUrl(lines.join("\n"));
}

export function buildAdminGuestWhatsAppUrl(booking) {
  const firstName = (booking.guest_name || "there").split(" ")[0];
  const checkIn = String(booking.check_in || "").slice(0, 10);
  const checkOut = String(booking.check_out || "").slice(0, 10);
  const stayTitle = booking.stay_title || `Stay #${booking.stay_id}`;
  const code = (booking.hotel_confirmation_code || "").trim();

  const lines = [
    `Hi ${firstName}, this is Brabo Bookings Concierge reaching out regarding your stay at ${stayTitle} (${checkIn} → ${checkOut}).`,
    `• Brabo Ref: ${booking.id}`,
    code ? `• Official Property Confirmation Code: ${code}` : null,
    `Let us know if you need airport transfer coordination or anything ahead of arrival.`,
  ].filter(Boolean);

  return buildWhatsAppUrl(lines.join("\n"), booking.guest_whatsapp);
}