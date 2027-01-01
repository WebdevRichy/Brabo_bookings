import { OAuth2Client } from "google-auth-library";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "./db.js";
import {
  sendBookingEmails,
  sendSplitPaymentEmails,
  sendCheckInVoucherEmail,
} from "./email.js";

dotenv.config();

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const app = express();
const PORT = process.env.PORT || 5050;
const JWT_SECRET = process.env.JWT_SECRET || "brabo_dev_secret";

const allowedOrigins = (
  process.env.ALLOWED_ORIGINS ||
  "http://localhost:5173,http://127.0.0.1:5173,https://brabobookings.com,https://www.brabobookings.com"
)
  .split(",")
  .map((o) => o.trim());

const corsOptions = {
  origin: (origin, callback) => {
    const isLocalNetwork =
      origin && /^http:\/\/192\.168\.\d+\.\d+:\d+$/.test(origin);

    if (!origin || allowedOrigins.includes(origin) || isLocalNetwork) {
      return callback(null, true);
    }
    console.log("CORS blocked origin:", origin);
    return callback(null, false);
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.json());

// JWT Auth Middleware
function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: "Authentication required." });
  }
  try {
    req.user = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
    next();
  } catch {
    return res
      .status(401)
      .json({ error: "Session expired. Please sign in again." });
  }
}

// Admin Auth Middleware
function requireAdmin(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: "Authentication required." });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
    if (decoded.role !== "admin") {
      return res.status(403).json({ error: "Admin access required." });
    }
    req.user = decoded;
    next();
  } catch {
    return res
      .status(401)
      .json({ error: "Session expired. Please sign in again." });
  }
}

const NEW_BADGE_DAYS = 14; // change to 30 if you prefer a full month

function resolveBadge(row) {
  const rawBadge = (row.badge || "").trim();
  if (rawBadge.toLowerCase() !== "new") return rawBadge;
  if (!row.created_at) return rawBadge;

  const ageMs = Date.now() - new Date(row.created_at).getTime();
  const maxAgeMs = NEW_BADGE_DAYS * 24 * 60 * 60 * 1000;

  if (ageMs <= maxAgeMs) return "New";
  if (Number(row.rating) >= 4.8 && Number(row.reviews) >= 3) {
    return "Guest favorite";
  }
  return "";
}

// Helper: format DB stay row to match React frontend shape
function formatStay(row) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    location: row.location,
    city: row.city,
    country: row.country,
    category: row.category,
    maxGuests: row.max_guests,
    bedrooms: row.bedrooms,
    rating: Number(row.rating),
    reviews: row.reviews,
    priceUSD: row.price_usd,
    packageFlightUSD: row.package_flight_usd,
    arrivalAddonUSD: row.arrival_addon_usd,
    badge: resolveBadge(row),
    isActive: row.is_active !== false,
    specs: row.specs,
    description: row.description,
    vibeNote: row.vibe_note,
    wifiMbps: row.wifi_mbps,
    powerBackup: row.power_backup,
    bestSuite: row.best_suite,
    coords: { lat: Number(row.lat), lng: Number(row.lng) },
    amenities: row.amenities || [],
    keywords: row.keywords || [],
    image: row.image,
    gallery: row.gallery || [],
  };
}

// Helper: validate promo code against subtotal
async function evaluatePromoCode(rawCode, subtotalUSD) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) {
    return { valid: false, error: "Enter a promo code." };
  }

  const res = await pool.query(
    `SELECT * FROM promo_codes WHERE UPPER(code) = $1 LIMIT 1`,
    [code]
  );
  if (res.rows.length === 0) {
    return { valid: false, error: "Invalid promo code." };
  }

  const promo = res.rows[0];
  if (!promo.is_active) {
    return { valid: false, error: "This promo code is inactive." };
  }
  if (promo.expires_at && new Date(promo.expires_at) <= new Date()) {
    return { valid: false, error: "This promo code has expired." };
  }
  if (
    promo.max_uses !== null &&
    Number(promo.used_count) >= Number(promo.max_uses)
  ) {
    return {
      valid: false,
      error: "This promo code has reached its usage limit.",
    };
  }

  const minSubtotal = Number(promo.min_subtotal_usd || 0);
  if (Number(subtotalUSD) < minSubtotal) {
    return {
      valid: false,
      error: `Minimum stay subtotal of $${minSubtotal} required for ${promo.code}.`,
    };
  }

  const value = Number(promo.discount_value);
  const rawDiscount =
    promo.discount_type === "percent"
      ? Math.round((Number(subtotalUSD) * value) / 100)
      : Math.round(value);

  const discountUSD = Math.min(Math.max(0, rawDiscount), Number(subtotalUSD));

  return {
    valid: true,
    promo: {
      id: promo.id,
      code: promo.code,
      discountType: promo.discount_type,
      discountValue: value,
      discountUSD,
    },
  };
}

// ==================== 1. HEALTH CHECK ====================
app.get("/api/health", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW() AS server_time");
    res.json({
      status: "ok",
      service: "brabobookings-api",
      dbTime: result.rows[0].server_time,
    });
  } catch (err) {
    res.status(500).json({ status: "error", message: err.message });
  }
});

// ==================== 2. STAYS ROUTES ====================
app.get("/api/stays", async (req, res) => {
  try {
    const {
      query = "",
      category = "All",
      maxPrice = 2000,
      minGuests = 1,
      checkIn = "",
      checkOut = "",
    } = req.query;

    let result;
    if (checkIn && checkOut && checkOut > checkIn) {
      result = await pool.query(
        `SELECT * FROM stays s
         WHERE s.is_active = true
           AND NOT EXISTS (
             SELECT 1 FROM bookings b
             WHERE b.stay_id = s.id
               AND (
                 b.status = 'confirmed'
                 OR (b.status = 'group_hold' AND (b.hold_expires_at IS NULL OR b.hold_expires_at > NOW()))
               )
               AND b.check_in < $2::date
               AND b.check_out > $1::date
           )
         ORDER BY s.id DESC`,
        [checkIn, checkOut]
      );
    } else {
      result = await pool.query(
        "SELECT * FROM stays WHERE is_active = true ORDER BY id DESC"
      );
    }

    let stays = result.rows.map(formatStay);

    const q = query.trim().toLowerCase();
    stays = stays.filter((s) => {
      const matchCat = category === "All" || s.category === category;
      const matchPrice = s.priceUSD <= Number(maxPrice);
      const matchGuests = s.maxGuests >= Number(minGuests);
      if (!q) return matchCat && matchPrice && matchGuests;

      const haystack = [
        s.title,
        s.location,
        s.city,
        s.country,
        s.category,
        ...s.keywords,
      ]
        .join(" ")
        .toLowerCase();

      return matchCat && matchPrice && matchGuests && haystack.includes(q);
    });

    res.json(stays);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Return stay IDs already booked/held for a given date range (MUST stay before /api/stays/:slug)
app.get("/api/stays/unavailable", async (req, res) => {
  try {
    const { checkIn, checkOut } = req.query;
    if (!checkIn || !checkOut || checkOut <= checkIn) {
      return res.json([]);
    }

    const result = await pool.query(
      `SELECT DISTINCT stay_id
       FROM bookings
       WHERE (
         status = 'confirmed'
         OR (status = 'group_hold' AND (hold_expires_at IS NULL OR hold_expires_at > NOW()))
       )
         AND check_in < $2::date
         AND check_out > $1::date`,
      [checkIn, checkOut]
    );

    res.json(result.rows.map((r) => Number(r.stay_id)));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/stays/:slug", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM stays WHERE slug = $1 AND is_active = true",
      [req.params.slug]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Stay not found" });
    }
    res.json(formatStay(result.rows[0]));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/stays/:id/booked-dates", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT check_in, check_out, status
       FROM bookings
       WHERE stay_id = $1
         AND (
           status = 'confirmed'
           OR (status = 'group_hold' AND (hold_expires_at IS NULL OR hold_expires_at > NOW()))
         )
       ORDER BY check_in ASC`,
      [req.params.id]
    );

    res.json(
      result.rows.map((r) => ({
        checkIn: String(r.check_in).slice(0, 10),
        checkOut: String(r.check_out).slice(0, 10),
        status: r.status,
      }))
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Helper: recalculate and persist stay average rating & review count
async function recalculateStayRating(stayId) {
  const statsRes = await pool.query(
    `SELECT COUNT(*)::int AS review_count,
            COALESCE(ROUND(AVG(rating)::numeric, 2), 0) AS avg_rating
     FROM reviews
     WHERE stay_id = $1`,
    [stayId]
  );

  const reviewCount = statsRes.rows[0].review_count;
  const avgRating = Number(statsRes.rows[0].avg_rating);

  await pool.query(
    `UPDATE stays
     SET rating = $1, reviews = $2
     WHERE id = $3`,
    [avgRating, reviewCount, stayId]
  );

  return { rating: avgRating, reviews: reviewCount };
}

// Get all reviews for a stay
app.get("/api/stays/:id/reviews", async (req, res) => {
  try {
    const stayId = Number(req.params.id);
    if (!Number.isInteger(stayId)) {
      return res.status(400).json({ error: "Invalid stay ID." });
    }

    const result = await pool.query(
      `SELECT r.id,
              r.stay_id,
              r.user_id,
              r.guest_name,
              r.rating,
              r.comment,
              r.created_at,
              EXISTS (
                SELECT 1
                FROM bookings b
                JOIN users u ON u.id = r.user_id
                WHERE b.stay_id = r.stay_id
                  AND b.status IN ('confirmed', 'group_hold')
                  AND (b.user_id = r.user_id OR LOWER(b.guest_email) = LOWER(u.email))
              ) AS verified_guest
       FROM reviews r
       WHERE r.stay_id = $1
       ORDER BY r.created_at DESC`,
      [stayId]
    );

    res.json(
      result.rows.map((r) => ({
        id: r.id,
        stayId: r.stay_id,
        userId: r.user_id,
        guestName: r.guest_name,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.created_at,
        verifiedGuest: r.verified_guest,
      }))
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Submit or update a stay review (signed-in users)
app.post("/api/stays/:id/reviews", requireAuth, async (req, res) => {
  try {
    const stayId = Number(req.params.id);
    const rating = Number(req.body.rating);
    const comment = String(req.body.comment || "").trim();

    if (!Number.isInteger(stayId)) {
      return res.status(400).json({ error: "Invalid stay ID." });
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res
        .status(400)
        .json({ error: "Rating must be a whole number between 1 and 5." });
    }

    const [stayCheck, userRes] = await Promise.all([
      pool.query("SELECT id FROM stays WHERE id = $1", [stayId]),
      pool.query("SELECT name FROM users WHERE id = $1", [req.user.userId]),
    ]);

    if (stayCheck.rows.length === 0) {
      return res.status(404).json({ error: "Stay not found." });
    }

    const guestName =
      userRes.rows[0]?.name || req.user.email.split("@")[0] || "Brabo Guest";

    const upsertRes = await pool.query(
      `INSERT INTO reviews (stay_id, user_id, guest_name, rating, comment)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (stay_id, user_id)
       DO UPDATE SET
         guest_name = EXCLUDED.guest_name,
         rating = EXCLUDED.rating,
         comment = EXCLUDED.comment,
         created_at = NOW()
       RETURNING id, stay_id, user_id, guest_name, rating, comment, created_at`,
      [stayId, req.user.userId, guestName, rating, comment]
    );

    const stayStats = await recalculateStayRating(stayId);
    const saved = upsertRes.rows[0];

    res.status(201).json({
      review: {
        id: saved.id,
        stayId: saved.stay_id,
        userId: saved.user_id,
        guestName: saved.guest_name,
        rating: saved.rating,
        comment: saved.comment,
        createdAt: saved.created_at,
      },
      stayStats,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a review (author or admin) and recalculate stay rating
app.delete("/api/stays/:id/reviews/:reviewId", requireAuth, async (req, res) => {
  try {
    const stayId = Number(req.params.id);
    const reviewId = Number(req.params.reviewId);

    const existing = await pool.query(
      "SELECT id, user_id FROM reviews WHERE id = $1 AND stay_id = $2",
      [reviewId, stayId]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({ error: "Review not found." });
    }

    const isOwner = Number(existing.rows[0].user_id) === Number(req.user.userId);
    const isAdmin = req.user.role === "admin";
    if (!isOwner && !isAdmin) {
      return res
        .status(403)
        .json({ error: "You can only delete your own review." });
    }

    await pool.query("DELETE FROM reviews WHERE id = $1", [reviewId]);
    const stayStats = await recalculateStayRating(stayId);

    res.json({ deleted: true, stayStats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== 3. AUTH ROUTES ====================
app.post("/api/auth/register", async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      whatsapp = "",
      preferences = {},
    } = req.body;
    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ error: "Name, email, and password are required." });
    }

    const safePrefs =
      preferences && typeof preferences === "object" && !Array.isArray(preferences)
        ? preferences
        : {};

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, whatsapp, preferences)
       VALUES ($1, $2, $3, $4, $5::jsonb)
       RETURNING id, name, email, role, whatsapp, preferences, created_at`,
      [
        name,
        email.toLowerCase(),
        passwordHash,
        whatsapp,
        JSON.stringify(safePrefs),
      ]
    );

    const row = result.rows[0];
    const user = {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role || "user",
      whatsapp: row.whatsapp || "",
      preferences: row.preferences || {},
      createdAt: row.created_at,
      authProvider: "email",
    };

    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(201).json({ user, token });
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({ error: "Email already registered." });
    }
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const result = await pool.query("SELECT * FROM users WHERE email = $1", [
      email?.toLowerCase(),
    ]);
    if (result.rows.length === 0) {
      return res.status(404).json({
        error: "No account found with this email. Please sign up first.",
      });
    }

    const user = result.rows[0];
    if (user.password_hash === "GOOGLE_OAUTH_USER") {
      return res.status(400).json({
        error:
          "This account uses Google Sign-In. Click 'Sign in with Google' instead.",
      });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: "Incorrect password." });
    }

    const role = user.role || "user";
    const token = jwt.sign(
      { userId: user.id, email: user.email, role },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role,
        whatsapp: user.whatsapp || "",
        preferences: user.preferences || {},
        createdAt: user.created_at,
        authProvider: "email",
      },
      token,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/auth/google", async (req, res) => {
  try {
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(500).json({
        error: "GOOGLE_CLIENT_ID is missing in brabobookings-api/.env",
      });
    }

    const { credential, mode = "login" } = req.body;
    if (!credential) {
      return res.status(400).json({ error: "Missing Google credential." });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    const email = payload.email.toLowerCase();
    const name = payload.name || email.split("@")[0];

    const result = await pool.query(
      "SELECT id, name, email, role, whatsapp, preferences, created_at FROM users WHERE email = $1",
      [email]
    );

    let row;
    if (mode === "login") {
      if (result.rows.length === 0) {
        return res.status(404).json({
          error:
            "No account found for this Google email. Please switch to Sign Up first.",
        });
      }
      row = result.rows[0];
    } else {
      if (result.rows.length > 0) {
        return res.status(409).json({
          error:
            "An account with this Google email already exists. Please switch to Sign In.",
        });
      }
      const insertRes = await pool.query(
        `INSERT INTO users (name, email, password_hash, whatsapp)
         VALUES ($1, $2, $3, $4)
         RETURNING id, name, email, role, whatsapp, preferences, created_at`,
        [name, email, "GOOGLE_OAUTH_USER", ""]
      );
      row = insertRes.rows[0];
    }

    const role = row.role || "user";
    const token = jwt.sign(
      { userId: row.id, email: row.email, role },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      user: {
        id: row.id,
        name: row.name,
        email: row.email,
        role,
        whatsapp: row.whatsapp || "",
        preferences: row.preferences || {},
        createdAt: row.created_at,
        authProvider: "google",
      },
      token,
    });
  } catch (err) {
    console.error("Google auth error:", err.message);
    res
      .status(401)
      .json({ error: err.message || "Google sign-in verification failed." });
  }
});

// ==================== 3b. TRAVELER PROFILE ROUTES ====================
app.get("/api/me", requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, email, role, whatsapp, preferences, created_at,
              (password_hash = 'GOOGLE_OAUTH_USER') AS is_google
       FROM users
       WHERE id = $1`,
      [req.user.userId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Account not found." });
    }
    const row = result.rows[0];
    res.json({
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role || "user",
      whatsapp: row.whatsapp || "",
      preferences: row.preferences || {},
      createdAt: row.created_at,
      authProvider: row.is_google ? "google" : "email",
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch("/api/me", requireAuth, async (req, res) => {
  try {
    const { name, whatsapp, preferences } = req.body;

    if (name !== undefined && !String(name).trim()) {
      return res.status(400).json({ error: "Name cannot be empty." });
    }

    const prefsJson =
      preferences && typeof preferences === "object" && !Array.isArray(preferences)
        ? JSON.stringify(preferences)
        : null;

    const result = await pool.query(
      `UPDATE users
       SET name = COALESCE($1, name),
           whatsapp = COALESCE($2, whatsapp),
           preferences = CASE
             WHEN $3::jsonb IS NOT NULL
               THEN COALESCE(preferences, '{}'::jsonb) || $3::jsonb
             ELSE COALESCE(preferences, '{}'::jsonb)
           END
       WHERE id = $4
       RETURNING id, name, email, role, whatsapp, preferences, created_at,
                 (password_hash = 'GOOGLE_OAUTH_USER') AS is_google`,
      [
        name !== undefined ? String(name).trim() : null,
        whatsapp !== undefined ? String(whatsapp).trim() : null,
        prefsJson,
        req.user.userId,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Account not found." });
    }

    const row = result.rows[0];
    res.json({
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role || "user",
      whatsapp: row.whatsapp || "",
      preferences: row.preferences || {},
      createdAt: row.created_at,
      authProvider: row.is_google ? "google" : "email",
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch("/api/me/password", requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res
        .status(400)
        .json({ error: "Current password and new password are required." });
    }
    if (String(newPassword).length < 6) {
      return res
        .status(400)
        .json({ error: "New password must be at least 6 characters." });
    }

    const userRes = await pool.query(
      "SELECT password_hash FROM users WHERE id = $1",
      [req.user.userId]
    );
    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: "Account not found." });
    }

    const currentHash = userRes.rows[0].password_hash;
    if (currentHash === "GOOGLE_OAUTH_USER") {
      return res.status(400).json({
        error:
          "This account uses Google Sign-In and does not have a local password.",
      });
    }

    const valid = await bcrypt.compare(currentPassword, currentHash);
    if (!valid) {
      return res.status(401).json({ error: "Current password is incorrect." });
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    await pool.query("UPDATE users SET password_hash = $1 WHERE id = $2", [
      nextHash,
      req.user.userId,
    ]);

    res.json({ updated: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/me/reviews", requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.id, r.stay_id, r.rating, r.comment, r.created_at,
              s.slug AS stay_slug, s.title AS stay_title,
              s.location AS stay_location, s.image AS stay_image
       FROM reviews r
       JOIN stays s ON s.id = r.stay_id
       WHERE r.user_id = $1
       ORDER BY r.created_at DESC`,
      [req.user.userId]
    );

    res.json(
      result.rows.map((r) => ({
        id: r.id,
        stayId: r.stay_id,
        staySlug: r.stay_slug,
        stayTitle: r.stay_title,
        stayLocation: r.stay_location,
        stayImage: r.stay_image,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.created_at,
      }))
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== 3c. PUBLIC PROMO CODE VALIDATION ====================
app.post("/api/promo-codes/validate", async (req, res) => {
  try {
    const { code, subtotalUSD } = req.body;
    const result = await evaluatePromoCode(code, Number(subtotalUSD || 0));
    if (!result.valid) {
      return res.status(400).json({ error: result.error });
    }
    const finalSubtotalUSD = Math.max(
      0,
      Number(subtotalUSD || 0) - result.promo.discountUSD
    );
    res.json({ ...result.promo, finalSubtotalUSD });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== 4. BOOKINGS & SPLIT-PAY ROUTES ====================
app.post("/api/bookings", async (req, res) => {
  try {
    const {
      stayId,
      userId = null,
      guestName,
      guestEmail,
      guestWhatsapp = "",
      arrivalNotes = "",
      bookingMode = "stays",
      checkIn,
      checkOut,
      guestsCount,
      arrivalAddon = false,
      currencyPaid = "USD",
      splitCount = 1,
      paymentRail = "stripe",
      promoCode = null,
    } = req.body;

    // Reject past check-in dates or invalid ranges
    const todayStr = new Date().toISOString().slice(0, 10);
    if (!checkIn || !checkOut || checkIn < todayStr) {
      return res
        .status(400)
        .json({ error: "Check-in date cannot be in the past." });
    }
    if (checkOut <= checkIn) {
      return res
        .status(400)
        .json({ error: "Check-out date must be after check-in." });
    }

    // Prevent double-booking: check if requested dates overlap any active booking
    const overlapRes = await pool.query(
      `SELECT id, check_in, check_out
       FROM bookings
       WHERE stay_id = $1
         AND (
           status = 'confirmed'
           OR (status = 'group_hold' AND (hold_expires_at IS NULL OR hold_expires_at > NOW()))
         )
         AND check_in < $3::date
         AND check_out > $2::date
       LIMIT 1`,
      [stayId, checkIn, checkOut]
    );

    if (overlapRes.rows.length > 0) {
      const conflict = overlapRes.rows[0];
      return res.status(409).json({
        error: `Those dates overlap an existing reservation (${String(
          conflict.check_in
        ).slice(0, 10)} → ${String(conflict.check_out).slice(
          0,
          10
        )}). Please choose different dates.`,
      });
    }

    // Fetch real stay pricing from Neon (only allow active stays)
    const stayRes = await pool.query(
      "SELECT title, price_usd, package_flight_usd, arrival_addon_usd FROM stays WHERE id = $1 AND is_active = true",
      [stayId]
    );
    if (stayRes.rows.length === 0) {
      return res
        .status(404)
        .json({ error: "This stay is no longer available for booking." });
    }

    const stayRow = stayRes.rows[0];
    const calcNights = Math.max(
      1,
      Math.round(
        (new Date(checkOut) - new Date(checkIn)) / (1000 * 60 * 60 * 24)
      )
    );
    const validSplit = [1, 2, 3, 4].includes(Number(splitCount))
      ? Number(splitCount)
      : 1;

    const baseSubtotal = stayRow.price_usd * calcNights;
    const flightCost =
      bookingMode === "packages" ? stayRow.package_flight_usd : 0;
    const arrivalCost = arrivalAddon ? stayRow.arrival_addon_usd : 0;
    const preTax = baseSubtotal + flightCost + arrivalCost;
    const serviceFee = Math.round(preTax * 0.08);

    // Server-side promo code verification
    let appliedPromo = null;
    if (promoCode && String(promoCode).trim()) {
      const promoCheck = await evaluatePromoCode(promoCode, preTax);
      if (!promoCheck.valid) {
        return res.status(400).json({ error: promoCheck.error });
      }
      appliedPromo = promoCheck.promo;
    }

    const discountUSD = appliedPromo ? appliedPromo.discountUSD : 0;
    const verifiedTotalUSD = Math.max(0, preTax + serviceFee - discountUSD);
    const verifiedPerPersonUSD = Math.round(verifiedTotalUSD / validSplit);

    const bookingId = `BRB-${Math.floor(100000 + Math.random() * 900000)}`;
    const status = validSplit > 1 ? "group_hold" : "confirmed";
    const holdExpiresAt =
      validSplit > 1 ? new Date(Date.now() + 48 * 60 * 60 * 1000) : null;

    await pool.query(
      `INSERT INTO bookings (
        id, user_id, stay_id, guest_name, guest_email, guest_whatsapp,
        arrival_notes, booking_mode, check_in, check_out, nights,
        guests_count, arrival_addon, total_usd, currency_paid,
        split_count, per_person_usd, payment_rail, status, hold_expires_at
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20
      )`,
      [
        bookingId,
        userId,
        stayId,
        guestName,
        guestEmail,
        guestWhatsapp,
        arrivalNotes,
        bookingMode,
        checkIn,
        checkOut,
        calcNights,
        guestsCount,
        arrivalAddon,
        verifiedTotalUSD,
        currencyPaid,
        validSplit,
        verifiedPerPersonUSD,
        paymentRail,
        status,
        holdExpiresAt,
      ]
    );

    if (appliedPromo) {
      await pool.query(
        `UPDATE promo_codes SET used_count = used_count + 1 WHERE id = $1`,
        [appliedPromo.id]
      );
    }

    if (validSplit > 1) {
      for (let i = 0; i < validSplit; i++) {
        const isLead = i === 0;
        await pool.query(
          `INSERT INTO split_payments (
            booking_id, guest_name, guest_email, amount_usd, payment_rail, status, paid_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            bookingId,
            isLead ? guestName : `Guest ${i + 1}`,
            isLead ? guestEmail : null,
            verifiedPerPersonUSD,
            isLead ? paymentRail : null,
            isLead ? "paid" : "pending",
            isLead ? new Date() : null,
          ]
        );
      }
    }

    sendBookingEmails({
      bookingId,
      stayTitle: stayRow.title,
      guestName,
      guestEmail,
      guestWhatsapp,
      checkIn,
      checkOut,
      nights: calcNights,
      guestsCount,
      totalUSD: verifiedTotalUSD,
      splitCount: validSplit,
      status,
      bookingMode,
    }).catch((err) => console.error("Booking email error:", err.message));

    res.status(201).json({
      bookingId,
      status,
      holdExpiresAt,
      totalUSD: verifiedTotalUSD,
      discountUSD,
      promoCode: appliedPromo ? appliedPromo.code : null,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/bookings/:id", async (req, res) => {
  try {
    // Auto-expire overdue 48h group holds
    await pool.query(
      `UPDATE bookings
       SET status = 'expired'
       WHERE status = 'group_hold'
         AND hold_expires_at IS NOT NULL
         AND hold_expires_at <= NOW()`
    );

    const bookingRes = await pool.query(
      `SELECT b.*, s.title AS stay_title, s.location AS stay_location, s.image AS stay_image, s.slug AS stay_slug
       FROM bookings b
       JOIN stays s ON b.stay_id = s.id
       WHERE b.id = $1`,
      [req.params.id]
    );

    if (bookingRes.rows.length === 0) {
      return res.status(404).json({ error: "Booking not found" });
    }

    const splitsRes = await pool.query(
      "SELECT * FROM split_payments WHERE booking_id = $1 ORDER BY id ASC",
      [req.params.id]
    );

    res.json({
      ...bookingRes.rows[0],
      splits: splitsRes.rows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/bookings/:id/splits/:splitId/pay", async (req, res) => {
  try {
    const { id, splitId } = req.params;
    const { guestName, guestEmail, paymentRail = "stripe" } = req.body;

    if (!guestName || !guestEmail) {
      return res
        .status(400)
        .json({ error: "Guest name and email are required." });
    }

    // Auto-expire overdue 48h holds before accepting payment
    await pool.query(
      `UPDATE bookings
       SET status = 'expired'
       WHERE id = $1
         AND status = 'group_hold'
         AND hold_expires_at IS NOT NULL
         AND hold_expires_at <= NOW()`,
      [id]
    );

    const statusCheck = await pool.query(
      "SELECT status FROM bookings WHERE id = $1",
      [id]
    );
    if (statusCheck.rows.length === 0) {
      return res.status(404).json({ error: "Booking not found." });
    }
    if (statusCheck.rows[0].status !== "group_hold") {
      return res.status(400).json({
        error: `This booking is currently ${statusCheck.rows[0].status} and cannot accept split payments.`,
      });
    }

    const updateRes = await pool.query(
      `UPDATE split_payments
       SET guest_name = $1,
           guest_email = $2,
           payment_rail = $3,
           status = 'paid',
           paid_at = NOW()
       WHERE id = $4 AND booking_id = $5 AND status = 'pending'
       RETURNING *`,
      [guestName.trim(), guestEmail.trim(), paymentRail, splitId, id]
    );

    if (updateRes.rows.length === 0) {
      return res
        .status(400)
        .json({ error: "This share is already paid or does not exist." });
    }

    const remainingRes = await pool.query(
      `SELECT COUNT(*)::int AS pending_count
       FROM split_payments
       WHERE booking_id = $1 AND status = 'pending'`,
      [id]
    );

    const allPaid = remainingRes.rows[0].pending_count === 0;

    if (allPaid) {
      await pool.query(
        `UPDATE bookings SET status = 'confirmed' WHERE id = $1`,
        [id]
      );
    }

    const bookingRes = await pool.query(
      `SELECT b.*, s.title AS stay_title, s.location AS stay_location, s.image AS stay_image, s.slug AS stay_slug
       FROM bookings b
       JOIN stays s ON b.stay_id = s.id
       WHERE b.id = $1`,
      [id]
    );
    const splitsRes = await pool.query(
      "SELECT * FROM split_payments WHERE booking_id = $1 ORDER BY id ASC",
      [id]
    );

    const booking = bookingRes.rows[0];
    const splits = splitsRes.rows;
    const paidCount = splits.filter((s) => s.status === "paid").length;

    // Notify organizer (and payer / group on completion) without blocking checkout response
    sendSplitPaymentEmails({
      bookingId: booking.id,
      stayTitle: booking.stay_title,
      checkIn: String(booking.check_in).slice(0, 10),
      checkOut: String(booking.check_out).slice(0, 10),
      organizerName: booking.guest_name,
      organizerEmail: booking.guest_email,
      payerName: guestName.trim(),
      payerEmail: guestEmail.trim(),
      amountUSD: Number(updateRes.rows[0].amount_usd),
      totalUSD: Number(booking.total_usd),
      paidCount,
      splitCount: Number(booking.split_count),
      allPaid,
      splits,
    }).catch((err) => console.error("Split email error:", err.message));

    res.json({
      ...booking,
      splits,
      allPaid,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== 5. SYNCED TRIPS, CANCELLATION & WISHLISTS ====================
app.get("/api/my-trips", requireAuth, async (req, res) => {
  try {
    // Auto-expire overdue 48h group holds
    await pool.query(
      `UPDATE bookings
       SET status = 'expired'
       WHERE status = 'group_hold'
         AND hold_expires_at IS NOT NULL
         AND hold_expires_at <= NOW()`
    );

    const result = await pool.query(
      `SELECT b.*, s.title AS stay_title, s.location AS stay_location,
              s.image AS stay_image, s.slug AS stay_slug, s.price_usd AS stay_price_usd
       FROM bookings b
       JOIN stays s ON b.stay_id = s.id
       WHERE (b.user_id = $1 OR LOWER(b.guest_email) = LOWER($2))
         AND b.status != 'cancelled'
       ORDER BY b.created_at DESC`,
      [req.user.userId, req.user.email]
    );

    const trips = result.rows.map((row) => ({
      bookingId: row.id,
      stayId: row.stay_id,
      guestName: row.guest_name,
      guestEmail: row.guest_email,
      guestWhatsapp: row.guest_whatsapp,
      arrivalNotes: row.arrival_notes,
      bookingMode: row.booking_mode,
      checkIn: String(row.check_in).slice(0, 10),
      checkOut: String(row.check_out).slice(0, 10),
      nights: row.nights,
      guestsCount: row.guests_count,
      arrivalAddon: row.arrival_addon,
      totalUSD: row.total_usd,
      currencyPaid: row.currency_paid,
      splitCount: row.split_count,
      perPersonUSD: row.per_person_usd,
      paymentRail: row.payment_rail,
      status:
        row.status === "group_hold"
          ? "48h Group Hold"
          : row.status === "confirmed"
          ? "Confirmed"
          : row.status === "expired"
          ? "Hold Expired"
          : row.status,
      holdExpiresAt: row.hold_expires_at,
      hotelConfirmationCode: row.hotel_confirmation_code || null,
      stay: {
        id: row.stay_id,
        slug: row.stay_slug,
        title: row.stay_title,
        location: row.stay_location,
        image: row.stay_image,
        priceUSD: row.stay_price_usd,
      },
    }));

    res.json(trips);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch("/api/bookings/:id/cancel", requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE bookings
       SET status = 'cancelled'
       WHERE id = $1
         AND (user_id = $2 OR LOWER(guest_email) = LOWER($3))
         AND status IN ('confirmed', 'group_hold')
       RETURNING id, status`,
      [req.params.id, req.user.userId, req.user.email]
    );

    if (result.rows.length === 0) {
      return res
        .status(404)
        .json({ error: "Active booking not found or already cancelled." });
    }

    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/wishlists", requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT stay_id FROM wishlists WHERE user_id = $1 ORDER BY created_at DESC",
      [req.user.userId]
    );
    res.json(result.rows.map((r) => r.stay_id));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/wishlists/toggle", requireAuth, async (req, res) => {
  try {
    const { stayId } = req.body;
    if (!stayId) return res.status(400).json({ error: "stayId is required." });

    const existing = await pool.query(
      "SELECT 1 FROM wishlists WHERE user_id = $1 AND stay_id = $2",
      [req.user.userId, stayId]
    );

    if (existing.rows.length > 0) {
      await pool.query(
        "DELETE FROM wishlists WHERE user_id = $1 AND stay_id = $2",
        [req.user.userId, stayId]
      );
      return res.json({ saved: false, stayId });
    }

    await pool.query(
      "INSERT INTO wishlists (user_id, stay_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
      [req.user.userId, stayId]
    );
    res.json({ saved: true, stayId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/wishlists", requireAuth, async (req, res) => {
  try {
    await pool.query("DELETE FROM wishlists WHERE user_id = $1", [
      req.user.userId,
    ]);
    res.json({ cleared: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== 6. ADMIN ROUTES ====================

// Helper: generate URL-friendly slug from title
function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

// 1. Dashboard Overview Stats
app.get("/api/admin/stats", requireAdmin, async (req, res) => {
  try {
    const [revRes, bookingsRes, staysRes, archivedRes, usersRes] =
      await Promise.all([
        pool.query(
          `SELECT COALESCE(SUM(total_usd), 0)::int AS total_revenue
           FROM bookings
           WHERE status != 'cancelled' AND status != 'expired'`
        ),
        pool.query(`SELECT COUNT(*)::int AS total_bookings FROM bookings`),
        pool.query(
          `SELECT COUNT(*)::int AS total_stays FROM stays WHERE is_active = true`
        ),
        pool.query(
          `SELECT COUNT(*)::int AS archived_stays FROM stays WHERE is_active = false`
        ),
        pool.query(`SELECT COUNT(*)::int AS total_users FROM users`),
      ]);

    res.json({
      totalRevenueUSD: revRes.rows[0].total_revenue,
      totalBookings: bookingsRes.rows[0].total_bookings,
      totalStays: staysRes.rows[0].total_stays,
      archivedStays: archivedRes.rows[0].archived_stays,
      totalUsers: usersRes.rows[0].total_users,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 1b. List All Stays for Admin (includes active + archived)
app.get("/api/admin/stays", requireAdmin, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM stays ORDER BY id DESC");
    res.json(result.rows.map(formatStay));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. List All Bookings
app.get("/api/admin/bookings", requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT b.*, s.title AS stay_title, s.location AS stay_location, s.image AS stay_image
       FROM bookings b
       LEFT JOIN stays s ON b.stay_id = s.id
       ORDER BY b.created_at DESC`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Update Booking Status & Hotel Confirmation Code (auto-emails voucher on new/updated code)
app.patch("/api/admin/bookings/:id", requireAdmin, async (req, res) => {
  try {
    const { status, hotelConfirmationCode } = req.body;

    const existingRes = await pool.query(
      "SELECT hotel_confirmation_code FROM bookings WHERE id = $1",
      [req.params.id]
    );
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: "Booking not found." });
    }

    const prevCode = (existingRes.rows[0].hotel_confirmation_code || "").trim();
    const cleanedCode =
      hotelConfirmationCode !== undefined && hotelConfirmationCode !== null
        ? String(hotelConfirmationCode).trim()
        : null;

    const result = await pool.query(
      `UPDATE bookings
       SET status = COALESCE($1, status),
           hotel_confirmation_code = COALESCE($2, hotel_confirmation_code)
       WHERE id = $3
       RETURNING *`,
      [status || null, cleanedCode, req.params.id]
    );

    const updated = result.rows[0];
    const nextCode = (updated.hotel_confirmation_code || "").trim();
    const shouldSendVoucher =
      Boolean(nextCode) &&
      nextCode !== prevCode &&
      !["cancelled", "expired"].includes(updated.status);

    if (shouldSendVoucher) {
      const [stayRes, splitsRes] = await Promise.all([
        pool.query("SELECT title, location FROM stays WHERE id = $1", [
          updated.stay_id,
        ]),
        pool.query(
          "SELECT guest_email, status FROM split_payments WHERE booking_id = $1",
          [updated.id]
        ),
      ]);

      const formatISO = (val) =>
        val instanceof Date
          ? val.toISOString().slice(0, 10)
          : String(val).slice(0, 10);

      sendCheckInVoucherEmail({
        bookingId: updated.id,
        hotelConfirmationCode: nextCode,
        stayTitle: stayRes.rows[0]?.title || "Your Brabo Sanctuary",
        stayLocation: stayRes.rows[0]?.location || "",
        guestName: updated.guest_name,
        guestEmail: updated.guest_email,
        checkIn: formatISO(updated.check_in),
        checkOut: formatISO(updated.check_out),
        nights: updated.nights,
        guestsCount: updated.guests_count,
        arrivalAddon: updated.arrival_addon,
        splits: splitsRes.rows,
      }).catch((err) =>
        console.error("Check-in voucher email error:", err.message)
      );
    }

    res.json({
      ...updated,
      voucherEmailTriggered: shouldSendVoucher,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Create a New Stay
app.post("/api/admin/stays", requireAdmin, async (req, res) => {
  try {
    const {
      title,
      slug,
      location,
      city = "",
      country = "",
      category = "Coastal",
      maxGuests = 2,
      bedrooms = 1,
      rating = 0,
      reviews = 0,
      priceUSD,
      packageFlightUSD = 0,
      arrivalAddonUSD = 150,
      badge = "New",
      specs = "",
      description = "",
      vibeNote = "",
      wifiMbps = "100 Mbps Fiber",
      powerBackup = "24/7 Inverter + Generator",
      bestSuite = "",
      lat = 0,
      lng = 0,
      amenities = [],
      keywords = [],
      image = "",
      gallery = [],
    } = req.body;

    if (!title || !location || !priceUSD) {
      return res.status(400).json({
        error: "Title, location, and nightly price (USD) are required.",
      });
    }

    const finalSlug =
      slug?.trim() || `${slugify(title)}-${Date.now().toString().slice(-4)}`;

    const finalBadge = String(badge || "").trim() || "New";

    const result = await pool.query(
      `INSERT INTO stays (
        slug, title, location, city, country, category, max_guests, bedrooms,
        rating, reviews, price_usd, package_flight_usd, arrival_addon_usd,
        badge, specs, description, vibe_note, wifi_mbps, power_backup,
        best_suite, lat, lng, amenities, keywords, image, gallery
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26
      ) RETURNING *`,
      [
        finalSlug,
        title.trim(),
        location.trim(),
        city.trim(),
        country.trim(),
        category,
        Number(maxGuests),
        Number(bedrooms),
        Number(rating),
        Number(reviews),
        Number(priceUSD),
        Number(packageFlightUSD),
        Number(arrivalAddonUSD),
        finalBadge,
        specs,
        description,
        vibeNote,
        String(wifiMbps ?? "").trim(),
        powerBackup,
        bestSuite,
        Number(lat) || 0,
        Number(lng) || 0,
        JSON.stringify(Array.isArray(amenities) ? amenities : []),
        JSON.stringify(Array.isArray(keywords) ? keywords : []),
        image,
        JSON.stringify(Array.isArray(gallery) ? gallery : []),
      ]
    );

    res.status(201).json(formatStay(result.rows[0]));
  } catch (err) {
    if (err.code === "23505") {
      return res
        .status(409)
        .json({ error: "A stay with that slug already exists." });
    }
    res.status(500).json({ error: err.message });
  }
});

// 5. Update an Existing Stay
app.put("/api/admin/stays/:id", requireAdmin, async (req, res) => {
  try {
    const {
      title,
      location,
      city,
      country,
      category,
      maxGuests,
      bedrooms,
      priceUSD,
      packageFlightUSD,
      arrivalAddonUSD,
      badge,
      specs,
      description,
      vibeNote,
      wifiMbps,
      powerBackup,
      bestSuite,
      lat,
      lng,
      amenities,
      keywords,
      image,
      gallery,
    } = req.body;

    const result = await pool.query(
      `UPDATE stays SET
        title = COALESCE($1, title),
        location = COALESCE($2, location),
        city = COALESCE($3, city),
        country = COALESCE($4, country),
        category = COALESCE($5, category),
        max_guests = COALESCE($6, max_guests),
        bedrooms = COALESCE($7, bedrooms),
        price_usd = COALESCE($8, price_usd),
        package_flight_usd = COALESCE($9, package_flight_usd),
        arrival_addon_usd = COALESCE($10, arrival_addon_usd),
        badge = COALESCE($11, badge),
        specs = COALESCE($12, specs),
        description = COALESCE($13, description),
        vibe_note = COALESCE($14, vibe_note),
        wifi_mbps = COALESCE($15, wifi_mbps),
        power_backup = COALESCE($16, power_backup),
        best_suite = COALESCE($17, best_suite),
        lat = COALESCE($18, lat),
        lng = COALESCE($19, lng),
        amenities = COALESCE($20, amenities),
        keywords = COALESCE($21, keywords),
        image = COALESCE($22, image),
        gallery = COALESCE($23, gallery)
       WHERE id = $24
       RETURNING *`,
      [
        title ?? null,
        location ?? null,
        city ?? null,
        country ?? null,
        category ?? null,
        maxGuests != null ? Number(maxGuests) : null,
        bedrooms != null ? Number(bedrooms) : null,
        priceUSD != null ? Number(priceUSD) : null,
        packageFlightUSD != null ? Number(packageFlightUSD) : null,
        arrivalAddonUSD != null ? Number(arrivalAddonUSD) : null,
        badge ?? null,
        specs ?? null,
        description ?? null,
        vibeNote ?? null,
        wifiMbps != null ? String(wifiMbps).trim() : null,
        powerBackup ?? null,
        bestSuite ?? null,
        lat != null && lat !== "" && Number.isFinite(Number(lat))
          ? Number(lat)
          : null,
        lng != null && lng !== "" && Number.isFinite(Number(lng))
          ? Number(lng)
          : null,
        Array.isArray(amenities) ? JSON.stringify(amenities) : null,
        Array.isArray(keywords) ? JSON.stringify(keywords) : null,
        image ?? null,
        Array.isArray(gallery) ? JSON.stringify(gallery) : null,
        req.params.id,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Stay not found." });
    }
    res.json(formatStay(result.rows[0]));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Archive (Soft-Delete) a Stay — preserves all booking history & vouchers
app.delete("/api/admin/stays/:id", requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE stays
       SET is_active = false
       WHERE id = $1 AND is_active = true
       RETURNING id, title`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Active stay not found." });
    }

    await pool.query("DELETE FROM wishlists WHERE stay_id = $1", [
      req.params.id,
    ]);

    res.json({ deleted: true, archived: true, stay: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6b. Restore an Archived Stay
app.patch("/api/admin/stays/:id/restore", requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE stays
       SET is_active = true
       WHERE id = $1
       RETURNING id, title`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Stay not found." });
    }

    res.json({ restored: true, stay: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 7. List All Users
app.get("/api/admin/users", requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, email, role, whatsapp, created_at
       FROM users
       ORDER BY created_at DESC`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 8. Promote / Demote User Role
app.patch("/api/admin/users/:id/role", requireAdmin, async (req, res) => {
  try {
    const { role } = req.body;
    if (!["admin", "user"].includes(role)) {
      return res.status(400).json({ error: "Role must be 'admin' or 'user'." });
    }
    if (Number(req.params.id) === Number(req.user.userId) && role !== "admin") {
      return res
        .status(400)
        .json({ error: "You cannot remove your own admin access." });
    }

    const result = await pool.query(
      `UPDATE users SET role = $1 WHERE id = $2 RETURNING id, name, email, role`,
      [role, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found." });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9. Admin Promo Codes CRUD
app.get("/api/admin/promo-codes", requireAdmin, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM promo_codes ORDER BY id DESC");
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/admin/promo-codes", requireAdmin, async (req, res) => {
  try {
    const {
      code,
      discountType = "percent",
      discountValue,
      minSubtotalUSD = 0,
      maxUses = null,
      expiresAt = null,
    } = req.body;

    const cleanCode = String(code || "").trim().toUpperCase();
    if (!cleanCode || !Number(discountValue) || Number(discountValue) <= 0) {
      return res
        .status(400)
        .json({ error: "Code and a positive discount value are required." });
    }

    const result = await pool.query(
      `INSERT INTO promo_codes (
        code, discount_type, discount_value, min_subtotal_usd, max_uses, expires_at
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *`,
      [
        cleanCode,
        discountType === "fixed" ? "fixed" : "percent",
        Number(discountValue),
        Number(minSubtotalUSD || 0),
        maxUses ? Number(maxUses) : null,
        expiresAt || null,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({ error: "Promo code already exists." });
    }
    res.status(500).json({ error: err.message });
  }
});

app.patch("/api/admin/promo-codes/:id", requireAdmin, async (req, res) => {
  try {
    const { isActive } = req.body;
    const result = await pool.query(
      `UPDATE promo_codes
       SET is_active = COALESCE($1, is_active)
       WHERE id = $2
       RETURNING *`,
      [typeof isActive === "boolean" ? isActive : null, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Promo code not found." });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/admin/promo-codes/:id", requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `DELETE FROM promo_codes WHERE id = $1 RETURNING id`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Promo code not found." });
    }
    res.json({ deleted: true, id: result.rows[0].id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Brabo API running on http://0.0.0.0:${PORT}`);
});