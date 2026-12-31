import { Resend } from "resend";
import "dotenv/config";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

const FROM_EMAIL =
  process.env.EMAIL_FROM || "BraboBookings <onboarding@resend.dev>";
const ADMIN_EMAIL =
  process.env.ADMIN_NOTIFY_EMAIL || "morakinyotimileyin8@gmail.com";
const FRONTEND_URL = (
  process.env.FRONTEND_URL || "https://brabobookings-react.vercel.app"
).replace(/\/+$/, "");

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function safeSend(label, payload) {
  if (!resend) return;
  try {
    const result = await resend.emails.send(payload);
    if (result?.error) {
      console.error(
        `❌ ${label} -> ${payload.to} failed:`,
        result.error.message || result.error
      );
    } else {
      console.log(`✅ ${label} -> ${payload.to} sent (id: ${result?.data?.id})`);
    }
  } catch (err) {
    console.error(`❌ ${label} -> ${payload.to} failed:`, err.message);
  }
}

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

  const bookingLink = `${FRONTEND_URL}/confirmation/${bookingId}`;
  const isSplit = Number(splitCount) > 1;

  // 1. Instant Admin Alert
  await safeSend("Admin booking email", {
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
        <p><strong>Total:</strong> $${Number(totalUSD).toLocaleString()} USD</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 16px 0;" />
        <p><strong>Guest Name:</strong> ${guestName}</p>
        <p><strong>Guest Email:</strong> ${guestEmail}</p>
        <p><strong>WhatsApp:</strong> ${guestWhatsapp || "Not provided"}</p>
      </div>
    `,
  });

  await delay(600);

  // 2. Guest Receipt
  await safeSend("Guest receipt email", {
    from: FROM_EMAIL,
    to: guestEmail,
    subject: isSplit
      ? `48h Group Hold Active: ${stayTitle} (${bookingId})`
      : `Your Brabo Bookings Reservation (${bookingId})`,
    html: `
      <div style="font-family: sans-serif; color: #1e1e1e; max-width: 560px;">
        <h2 style="color: #c85a32;">${
          isSplit ? "48-Hour Group Hold Active" : "Reservation Received"
        }</h2>
        <p>Hi ${guestName},</p>
        <p>We've received your reservation for <strong>${stayTitle}</strong>.</p>
        <p><strong>Reference:</strong> ${bookingId}<br/>
           <strong>Check-in:</strong> ${checkIn}<br/>
           <strong>Check-out:</strong> ${checkOut} (${nights} nights)<br/>
           <strong>Total:</strong> $${Number(totalUSD).toLocaleString()} USD</p>
        ${
          isSplit
            ? `<p>Share your split-pay tracker link so the rest of your group can settle their shares within 48 hours:</p>`
            : `<p>Our concierge team will follow up shortly with your hotel confirmation code.</p>`
        }
        <p style="margin: 20px 0;">
          <a href="${bookingLink}" style="background: #1e1e1e; color: #fff; padding: 11px 18px; border-radius: 999px; text-decoration: none; font-size: 14px;">
            ${isSplit ? "Open Split-Pay Tracker" : "View Itinerary"}
          </a>
        </p>
      </div>
    `,
  });
}

export async function sendSplitPaymentEmails({
  bookingId,
  stayTitle,
  checkIn,
  checkOut,
  organizerName,
  organizerEmail,
  payerName,
  payerEmail,
  amountUSD,
  totalUSD,
  paidCount,
  splitCount,
  allPaid,
  splits = [],
}) {
  if (!resend) {
    console.log("RESEND_API_KEY not set — skipping split-pay email alerts.");
    return;
  }

  const remaining = Math.max(0, Number(splitCount) - Number(paidCount));
  const bookingLink = `${FRONTEND_URL}/confirmation/${bookingId}`;
  const organizerFirst = (organizerName || "there").split(" ")[0];
  const payerFirst = (payerName || "there").split(" ")[0];

  const queue = [];

  if (allPaid) {
    // 1. Final confirmation email to organizer & every guest in the group
    const recipients = Array.from(
      new Set(
        [organizerEmail, ...splits.map((s) => s.guest_email)].filter(Boolean)
      )
    );

    recipients.forEach((to) => {
      queue.push({
        label: `Split completed email (${to})`,
        payload: {
          from: FROM_EMAIL,
          to,
          subject: `Booking Confirmed: All ${splitCount} shares paid for ${stayTitle} (${bookingId})`,
          html: `
            <div style="font-family: sans-serif; color: #1e1e1e; max-width: 560px; line-height: 1.6;">
              <p style="font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: #c85a32; margin-bottom: 4px;">
                Group Hold Completed
              </p>
              <h2 style="margin-top: 0;">You're officially confirmed for ${stayTitle}.</h2>
              <p>
                <strong>${payerName}</strong> just settled the final share ($${Number(amountUSD).toLocaleString()} USD).
                All <strong>${splitCount} of ${splitCount}</strong> guests have paid ($${Number(totalUSD).toLocaleString()} USD total),
                and your stay for <strong>${checkIn} → ${checkOut}</strong> is now locked in.
              </p>
              <p style="margin: 24px 0;">
                <a href="${bookingLink}" style="background: #1e1e1e; color: #fff; padding: 12px 20px; border-radius: 999px; text-decoration: none; font-size: 14px;">
                  View Confirmed Itinerary
                </a>
              </p>
              <p style="font-size: 12px; color: #777;">Reference: ${bookingId}</p>
            </div>
          `,
        },
      });
    });

    // 2. Admin Alert that group hold converted to Confirmed
    if (!recipients.some((r) => r.toLowerCase() === ADMIN_EMAIL.toLowerCase())) {
      queue.push({
        label: "Admin split completed email",
        payload: {
          from: FROM_EMAIL,
          to: ADMIN_EMAIL,
          subject: `Group Booking Confirmed: ${stayTitle} (${bookingId})`,
          html: `
            <div style="font-family: sans-serif; color: #1e1e1e; max-width: 560px;">
              <h2 style="color: #c85a32;">All Split Shares Paid — Booking Confirmed</h2>
              <p><strong>Booking ID:</strong> ${bookingId}</p>
              <p><strong>Property:</strong> ${stayTitle}</p>
              <p><strong>Dates:</strong> ${checkIn} → ${checkOut}</p>
              <p><strong>Organizer:</strong> ${organizerName} (${organizerEmail})</p>
              <p><strong>Final Share Paid By:</strong> ${payerName} (${payerEmail})</p>
              <p><strong>Total Collected:</strong> $${Number(totalUSD).toLocaleString()} USD (${splitCount}/${splitCount} paid)</p>
            </div>
          `,
        },
      });
    }
  } else {
    // 1. Progress update to the trip organizer
    if (organizerEmail) {
      queue.push({
        label: "Organizer split update email",
        payload: {
          from: FROM_EMAIL,
          to: organizerEmail,
          subject: `${payerName} paid their share for ${stayTitle} (${paidCount}/${splitCount} paid)`,
          html: `
            <div style="font-family: sans-serif; color: #1e1e1e; max-width: 560px; line-height: 1.6;">
              <p style="font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: #c85a32; margin-bottom: 4px;">
                Split-Pay Update · ${paidCount} of ${splitCount} Paid
              </p>
              <h2 style="margin-top: 0;">${payerName} is locked in, ${organizerFirst}.</h2>
              <p>
                <strong>${payerName}</strong> just paid their <strong>$${Number(amountUSD).toLocaleString()} USD</strong> share
                for <strong>${stayTitle}</strong> (${checkIn} → ${checkOut}).
                <strong>${remaining}</strong> ${remaining === 1 ? "share remains" : "shares remain"} before your 48-hour hold expires.
              </p>
              <p style="margin: 24px 0;">
                <a href="${bookingLink}" style="background: #1e1e1e; color: #fff; padding: 12px 20px; border-radius: 999px; text-decoration: none; font-size: 14px;">
                  Track Group Split
                </a>
              </p>
              <p style="font-size: 12px; color: #777;">Reference: ${bookingId}</p>
            </div>
          `,
        },
      });
    }

    // 2. Receipt to the friend who just paid
    if (
      payerEmail &&
      payerEmail.toLowerCase() !== organizerEmail?.toLowerCase()
    ) {
      queue.push({
        label: "Guest split receipt email",
        payload: {
          from: FROM_EMAIL,
          to: payerEmail,
          subject: `Share Received: $${Number(amountUSD).toLocaleString()} for ${stayTitle} (${bookingId})`,
          html: `
            <div style="font-family: sans-serif; color: #1e1e1e; max-width: 560px; line-height: 1.6;">
              <p style="font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: #c85a32; margin-bottom: 4px;">
                Share Payment Received
              </p>
              <h2 style="margin-top: 0;">Your spot is locked in, ${payerFirst}.</h2>
              <p>
                We received your <strong>$${Number(amountUSD).toLocaleString()} USD</strong> share for
                <strong>${stayTitle}</strong> (${checkIn} → ${checkOut}), organized by ${organizerName}.
                We'll email everyone the final confirmation as soon as the remaining
                ${remaining} ${remaining === 1 ? "guest pays" : "guests pay"}.
              </p>
              <p style="margin: 24px 0;">
                <a href="${bookingLink}" style="background: #1e1e1e; color: #fff; padding: 12px 20px; border-radius: 999px; text-decoration: none; font-size: 14px;">
                  View Group Status
                </a>
              </p>
              <p style="font-size: 12px; color: #777;">Reference: ${bookingId}</p>
            </div>
          `,
        },
      });
    }

    // 3. Admin progress note (only when organizer isn't already ADMIN_EMAIL)
    if (organizerEmail?.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      queue.push({
        label: "Admin split progress email",
        payload: {
          from: FROM_EMAIL,
          to: ADMIN_EMAIL,
          subject: `Split Share Paid (${paidCount}/${splitCount}): ${stayTitle} (${bookingId})`,
          html: `
            <div style="font-family: sans-serif; color: #1e1e1e; max-width: 560px;">
              <h2 style="color: #c85a32;">Group Split Share Received</h2>
              <p><strong>Booking ID:</strong> ${bookingId}</p>
              <p><strong>Property:</strong> ${stayTitle} (${checkIn} → ${checkOut})</p>
              <p><strong>Paid By:</strong> ${payerName} (${payerEmail}) — $${Number(amountUSD).toLocaleString()} USD</p>
              <p><strong>Progress:</strong> ${paidCount} of ${splitCount} paid (${remaining} remaining)</p>
            </div>
          `,
        },
      });
    }
  }

  for (let i = 0; i < queue.length; i++) {
    await safeSend(queue[i].label, queue[i].payload);
    if (i < queue.length - 1) await delay(600);
  }
}

export async function sendCheckInVoucherEmail({
  bookingId,
  hotelConfirmationCode,
  stayTitle,
  stayLocation,
  guestName,
  guestEmail,
  checkIn,
  checkOut,
  nights,
  guestsCount,
  arrivalAddon = false,
  splits = [],
}) {
  if (!resend) {
    console.log("RESEND_API_KEY not set — skipping check-in voucher email.");
    return;
  }

  const bookingLink = `${FRONTEND_URL}/confirmation/${bookingId}`;
  const firstName = (guestName || "there").split(" ")[0];

  const recipients = Array.from(
    new Set(
      [
        guestEmail,
        ...splits
          .filter((s) => s.status === "paid" && s.guest_email)
          .map((s) => s.guest_email),
      ].filter(Boolean)
    )
  );

  for (let i = 0; i < recipients.length; i++) {
    const to = recipients[i];
    await safeSend(`Check-in voucher email (${to})`, {
      from: FROM_EMAIL,
      to,
      subject: `Official Check-In Voucher: ${stayTitle} (${hotelConfirmationCode})`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; color: #1e1e1e; max-width: 560px; margin: 0 auto; line-height: 1.6;">
          <p style="font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #c85a32; margin-bottom: 6px;">
            Brabo Bookings · Check-In Voucher
          </p>
          <h2 style="font-family: Georgia, serif; font-size: 26px; margin: 0 0 12px;">
            Your stay at ${stayTitle} is ready, ${firstName}.
          </h2>
          <p style="color: #555; margin: 0 0 20px;">
            Present the official property confirmation code below at reception upon arrival.
          </p>

          <div style="background: #f2ece1; border: 1px solid rgba(30,30,30,0.1); border-radius: 14px; padding: 18px 20px; text-align: center; margin-bottom: 20px;">
            <span style="display: block; font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #66615a; margin-bottom: 6px;">
              Property Confirmation Code
            </span>
            <strong style="font-family: monospace; font-size: 24px; letter-spacing: 0.08em; color: #1e1e1e;">
              ${hotelConfirmationCode}
            </strong>
          </div>

          <div style="background: #faf7f2; border: 1px solid rgba(30,30,30,0.08); border-radius: 14px; padding: 16px 18px; font-size: 14px; margin-bottom: 22px;">
            <p style="margin: 0 0 6px;"><strong>Property:</strong> ${stayTitle}${stayLocation ? ` · ${stayLocation}` : ""}</p>
            <p style="margin: 0 0 6px;"><strong>Dates:</strong> ${checkIn} → ${checkOut} (${nights} ${Number(nights) === 1 ? "night" : "nights"})</p>
            <p style="margin: 0 0 6px;"><strong>Guests:</strong> ${guestsCount}</p>
            ${
              arrivalAddon
                ? `<p style="margin: 0 0 6px;"><strong>Arrival Transfer:</strong> Included (private airport pickup)</p>`
                : ""
            }
            <p style="margin: 0;"><strong>Brabo Reference:</strong> ${bookingId}</p>
          </div>

          <p style="margin: 24px 0;">
            <a href="${bookingLink}" style="background: #1e1e1e; color: #ffffff; padding: 12px 22px; border-radius: 999px; text-decoration: none; font-size: 14px; font-weight: 600;">
              Open Full Itinerary
            </a>
          </p>

          <p style="font-size: 12px; color: #777;">
            Need airport coordination or early check-in? Reply directly to our concierge desk with reference ${bookingId}.
          </p>
        </div>
      `,
    });

    if (i < recipients.length - 1) await delay(600);
  }
}