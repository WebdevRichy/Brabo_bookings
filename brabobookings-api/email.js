import { Resend } from "resend";
import "dotenv/config";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

const FROM_EMAIL = "BraboBookings <onboarding@resend.dev>";
const ADMIN_EMAIL = process.env.ADMIN_NOTIFY_EMAIL || "morakinyotimileyin8@gmail.com";

export async function sendBookingEmails({
  bookingId,
  stayTitle,
  guestName,
  guestEmail,
  guestWhatsapp,
  checkIn,
  checkOut,
  nights,
  guestsCount,
  totalUSD,
  splitCount,
  status,
  bookingMode,
}) {
  if (!resend) {
    console.log("RESEND_API_KEY not set — skipping email alerts.");
    return;
  }

  // 1. Instant Admin Alert
  try {
    await resend.emails.send({
      from: FROM_EMAIL,
      to: ADMIN_EMAIL,
      subject: `New Booking: ${stayTitle} (${bookingId})`,
      html: `
        <div style="font-family: sans-serif; color: #1e1e1e; max-width: 560px;">
          <h2 style="color: #c85a32;">New Brabo Bookings Reservation</h2>
          <p><strong>Booking ID:</strong> ${bookingId}</p>
          <p><strong>Status:</strong> ${status}</p>
          <p><strong>Property:</strong> ${stayTitle} (${bookingMode})</p>
          <p><strong>Dates:</strong> ${checkIn} → ${checkOut} (${nights} nights)</p>
          <p><strong>Guests:</strong> ${guestsCount} | <strong>Split:</strong> ${splitCount}-way</p>
          <p><strong>Total:</strong> $${totalUSD.toLocaleString()} USD</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 16px 0;" />
          <p><strong>Guest Name:</strong> ${guestName}</p>
          <p><strong>Guest Email:</strong> ${guestEmail}</p>
          <p><strong>WhatsApp:</strong> ${guestWhatsapp || "Not provided"}</p>
        </div>
      `,
    });
  } catch (err) {
    console.error("Admin email failed:", err.message);
  }

  // 2. Guest Receipt (Note: on Resend's free sandbox, emails only deliver to your own verified Resend email until you verify brabobookings.com)
  try {
    await resend.emails.send({
      from: FROM_EMAIL,
      to: guestEmail,
      subject: `Your Brabo Bookings Reservation (${bookingId})`,
      html: `
        <div style="font-family: sans-serif; color: #1e1e1e; max-width: 560px;">
          <h2 style="color: #c85a32;">Reservation Received</h2>
          <p>Hi ${guestName},</p>
          <p>We've received your reservation for <strong>${stayTitle}</strong>.</p>
          <p><strong>Reference:</strong> ${bookingId}<br/>
             <strong>Check-in:</strong> ${checkIn}<br/>
             <strong>Check-out:</strong> ${checkOut} (${nights} nights)<br/>
             <strong>Total:</strong> $${totalUSD.toLocaleString()} USD</p>
          <p>Our concierge team will follow up shortly with your hotel confirmation code.</p>
        </div>
      `,
    });
  } catch (err) {
    console.error("Guest receipt email failed:", err.message);
  }
}