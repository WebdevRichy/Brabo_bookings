import { pool } from "./db.js";
import { STAYS_DATA } from "../brabobookings-react/src/data/staysData.js";

async function setupDatabase() {
  console.log("Creating tables in Neon PostgreSQL...");

  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      email VARCHAR(160) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      whatsapp VARCHAR(40),
      preferences JSONB DEFAULT '{}'::jsonb,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS stays (
      id INTEGER PRIMARY KEY,
      slug VARCHAR(180) UNIQUE NOT NULL,
      title VARCHAR(180) NOT NULL,
      location VARCHAR(180) NOT NULL,
      city VARCHAR(100) NOT NULL,
      country VARCHAR(100) NOT NULL,
      category VARCHAR(60) NOT NULL,
      max_guests INTEGER NOT NULL,
      bedrooms INTEGER NOT NULL,
      rating NUMERIC(3,2) NOT NULL,
      reviews INTEGER NOT NULL,
      price_usd INTEGER NOT NULL,
      package_flight_usd INTEGER NOT NULL,
      arrival_addon_usd INTEGER NOT NULL,
      badge VARCHAR(60),
      specs TEXT,
      description TEXT,
      vibe_note TEXT,
      wifi_mbps VARCHAR(80),
      power_backup VARCHAR(120),
      best_suite VARCHAR(120),
      lat NUMERIC(9,5),
      lng NUMERIC(9,5),
      amenities JSONB DEFAULT '[]'::jsonb,
      keywords JSONB DEFAULT '[]'::jsonb,
      image TEXT NOT NULL,
      gallery JSONB DEFAULT '[]'::jsonb,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id VARCHAR(24) PRIMARY KEY,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      stay_id INTEGER REFERENCES stays(id) ON DELETE RESTRICT,
      guest_name VARCHAR(120) NOT NULL,
      guest_email VARCHAR(160) NOT NULL,
      guest_whatsapp VARCHAR(40),
      arrival_notes TEXT,
      booking_mode VARCHAR(20) DEFAULT 'stays',
      check_in DATE NOT NULL,
      check_out DATE NOT NULL,
      nights INTEGER NOT NULL,
      guests_count INTEGER NOT NULL,
      arrival_addon BOOLEAN DEFAULT false,
      total_usd INTEGER NOT NULL,
      currency_paid VARCHAR(5) DEFAULT 'USD',
      split_count INTEGER DEFAULT 1,
      per_person_usd INTEGER NOT NULL,
      payment_rail VARCHAR(30) DEFAULT 'stripe',
      status VARCHAR(30) DEFAULT 'confirmed',
      hold_expires_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS split_payments (
      id SERIAL PRIMARY KEY,
      booking_id VARCHAR(24) REFERENCES bookings(id) ON DELETE CASCADE,
      guest_name VARCHAR(120),
      guest_email VARCHAR(160),
      amount_usd INTEGER NOT NULL,
      payment_rail VARCHAR(30),
      status VARCHAR(20) DEFAULT 'pending',
      paid_at TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS wishlists (
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      stay_id INTEGER REFERENCES stays(id) ON DELETE CASCADE,
      created_at TIMESTAMP DEFAULT NOW(),
      PRIMARY KEY (user_id, stay_id)
    );
  `);

  console.log(`Seeding ${STAYS_DATA.length} stays into Neon...`);

  for (const s of STAYS_DATA) {
    await pool.query(
      `
      INSERT INTO stays (
        id, slug, title, location, city, country, category,
        max_guests, bedrooms, rating, reviews, price_usd,
        package_flight_usd, arrival_addon_usd, badge, specs,
        description, vibe_note, wifi_mbps, power_backup, best_suite,
        lat, lng, amenities, keywords, image, gallery
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11, $12,
        $13, $14, $15, $16,
        $17, $18, $19, $20, $21,
        $22, $23, $24, $25, $26, $27
      )
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        price_usd = EXCLUDED.price_usd,
        rating = EXCLUDED.rating,
        image = EXCLUDED.image,
        gallery = EXCLUDED.gallery;
      `,
      [
        s.id,
        s.slug,
        s.title,
        s.location,
        s.city,
        s.country,
        s.category,
        s.maxGuests,
        s.bedrooms,
        s.rating,
        s.reviews,
        s.priceUSD,
        s.packageFlightUSD,
        s.arrivalAddonUSD,
        s.badge || "",
        s.specs,
        s.description,
        s.vibeNote,
        s.wifiMbps,
        s.powerBackup,
        s.bestSuite,
        s.coords.lat,
        s.coords.lng,
        JSON.stringify(s.amenities),
        JSON.stringify(s.keywords),
        s.image,
        JSON.stringify(s.gallery),
      ]
    );
  }

  console.log("Done! All 5 tables created and 100 stays seeded.");
  await pool.end();
}

setupDatabase().catch((err) => {
  console.error("Setup failed:", err);
  process.exit(1);
});