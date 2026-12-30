const IMAGE_POOL = [
  "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1539650116574-8efeb43e2750?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=900&q=80",
];

const FLAGSHIP_STAYS = [
  {
    id: 1,
    slug: "zuri-cliffside-sanctuary-zanzibar",
    title: "The Zuri Cliffside Sanctuary",
    location: "Nungwi, Zanzibar, Tanzania",
    city: "Zanzibar",
    country: "Tanzania",
    category: "Coastal",
    maxGuests: 4,
    bedrooms: 2,
    rating: 4.96,
    reviews: 128,
    priceUSD: 420,
    packageFlightUSD: 310,
    arrivalAddonUSD: 85,
    badge: "Guest favorite",
    specs: "Up to 4 Guests · Infinity Plunge Pool · Private Butler",
    description:
      "Perched above coral cliffs on Zanzibar's northern tip, The Zuri pairs hand-carved Swahili timber architecture with a private saltwater infinity pool, direct reef steps, and dedicated butler service.",
    vibeNote:
      "Quiet north-coast cliffside with sunset deck; ideal for slow mornings and ocean swims.",
    wifiMbps: "145 Mbps Fiber",
    powerBackup: "24/7 Hybrid Solar + Inverter",
    bestSuite: "Suite 04 (West Cliff)",
    coords: { lat: -5.7265, lng: 39.2986 },
    amenities: ["Private Pool", "Fiber Wi-Fi", "24/7 Power", "Airport Transfer", "Oceanfront"],
    keywords: ["zanzibar", "tanzania", "nungwi", "beach", "island", "africa", "honeymoon"],
    image: IMAGE_POOL[0],
    gallery: [IMAGE_POOL[0], IMAGE_POOL[1], IMAGE_POOL[2]],
  },
  {
    id: 2,
    slug: "villa-santorin-caldera-loft-oia",
    title: "Villa Santorin Caldera Loft",
    location: "Oia, Santorini, Greece",
    city: "Santorini",
    country: "Greece",
    category: "Mediterranean",
    maxGuests: 2,
    bedrooms: 1,
    rating: 4.98,
    reviews: 214,
    priceUSD: 680,
    packageFlightUSD: 540,
    arrivalAddonUSD: 110,
    badge: "Rare Find",
    specs: "2 Guests · Sunset Terrace · Heated Cave Spa",
    description:
      "Sculpted into volcanic pumice above Oia's quiet western ridge, this private Cycladic loft features a heated indoor-outdoor cave plunge pool and uninterrupted Aegean sunset panoramas.",
    vibeNote:
      "Elevated above the main footpath for privacy with unobstructed caldera views.",
    wifiMbps: "210 Mbps Starlink + Fiber",
    powerBackup: "Full Grid + UPS",
    bestSuite: "Caldera Terrace Loft",
    coords: { lat: 36.4618, lng: 25.3753 },
    amenities: ["Cave Spa", "Fiber Wi-Fi", "Sunset Terrace", "Concierge"],
    keywords: ["santorini", "oia", "greece", "europe", "mediterranean", "caldera", "sunset"],
    image: IMAGE_POOL[3],
    gallery: [IMAGE_POOL[3], IMAGE_POOL[4], IMAGE_POOL[5]],
  },
  {
    id: 3,
    slug: "eko-atlantic-penthouse-atelier-lagos",
    title: "Eko Atlantic Penthouse Atelier",
    location: "Victoria Island, Lagos, Nigeria",
    city: "Lagos",
    country: "Nigeria",
    category: "Urban",
    maxGuests: 6,
    bedrooms: 3,
    rating: 4.91,
    reviews: 89,
    priceUSD: 290,
    packageFlightUSD: 140,
    arrivalAddonUSD: 95,
    badge: "Guest favorite",
    specs: "Up to 6 Guests · Atlantic Panorama · Chauffeur",
    description:
      "A double-height architectural penthouse overlooking the Atlantic coastline in Victoria Island, outfitted with custom West African hardwood furnishings, acoustic glazing, and on-call security chauffeur.",
    vibeNote:
      "High-floor architectural residence with calm acoustic glazing and fast VI/Ikoyi access.",
    wifiMbps: "300 Mbps Dedicated Fiber",
    powerBackup: "24/7 Estate + Dedicated Backup",
    bestSuite: "North-West Corner Residence",
    coords: { lat: 6.4184, lng: 3.4126 },
    amenities: ["24/7 Power", "Fiber Wi-Fi", "Chauffeur", "Security", "Ocean View"],
    keywords: ["lagos", "nigeria", "victoria island", "vi", "ikoyi", "eko atlantic", "west africa"],
    image: IMAGE_POOL[5],
    gallery: [IMAGE_POOL[5], IMAGE_POOL[2], IMAGE_POOL[0]],
  },
  {
    id: 4,
    slug: "riad-dar-al-andalus-marrakech",
    title: "Riad Dar Al-Andalus Courtyard",
    location: "Medina, Marrakech, Morocco",
    city: "Marrakech",
    country: "Morocco",
    category: "Heritage",
    maxGuests: 4,
    bedrooms: 2,
    rating: 4.95,
    reviews: 176,
    priceUSD: 340,
    packageFlightUSD: 280,
    arrivalAddonUSD: 70,
    badge: "Guest favorite",
    specs: "Up to 4 Guests · Heated Courtyards · Private Hammam",
    description:
      "Restored 18th-century sanctuary tucked behind cedar doors in the Marrakech Medina, centered around a fragrant bitter-orange courtyard, marble hammam, and Atlas Mountain rooftop lounge.",
    vibeNote:
      "Zellige tilework, orange trees, and a shaded rooftop plunge pool steps from the souks.",
    wifiMbps: "120 Mbps Fiber",
    powerBackup: "Full Grid + Backup",
    bestSuite: "Patio Royal Suite",
    coords: { lat: 31.6295, lng: -7.9811 },
    amenities: ["Private Hammam", "Fiber Wi-Fi", "Rooftop Pool", "Breakfast Included"],
    keywords: ["marrakech", "morocco", "riad", "medina", "north africa", "desert", "atlas"],
    image: IMAGE_POOL[6],
    gallery: [IMAGE_POOL[6], IMAGE_POOL[1], IMAGE_POOL[3]],
  },
  {
    id: 5,
    slug: "camps-bay-glass-pavilion-cape-town",
    title: "Camps Bay Glass Pavilion",
    location: "Camps Bay, Cape Town, South Africa",
    city: "Cape Town",
    country: "South Africa",
    category: "Coastal",
    maxGuests: 6,
    bedrooms: 3,
    rating: 4.97,
    reviews: 142,
    priceUSD: 510,
    packageFlightUSD: 430,
    arrivalAddonUSD: 90,
    badge: "Guest favorite",
    specs: "Up to 6 Guests · Twelve Apostles View · Wine Cellar",
    description:
      "Cantilevered between the Twelve Apostles mountain range and Camps Bay beach, this glass pavilion offers solar-backed luxury, a heated lap pool, and curated Stellenbosch cellar.",
    vibeNote:
      "Floor-to-ceiling glass framing Lion's Head and Atlantic sunsets with heated pool.",
    wifiMbps: "180 Mbps Fiber",
    powerBackup: "Solar + Battery Bank (Load-Shedding Proof)",
    bestSuite: "Upper Horizon Pavilion",
    coords: { lat: -33.9511, lng: 18.3783 },
    amenities: ["Private Pool", "24/7 Power", "Fiber Wi-Fi", "Wine Cellar", "Oceanfront"],
    keywords: ["cape town", "south africa", "camps bay", "atlantic", "mountain", "wine"],
    image: IMAGE_POOL[2],
    gallery: [IMAGE_POOL[2], IMAGE_POOL[0], IMAGE_POOL[5]],
  },
  {
    id: 6,
    slug: "palazzo-ravello-lemon-grove-amalfi",
    title: "Palazzo Ravello Lemon Grove",
    location: "Ravello, Amalfi Coast, Italy",
    city: "Amalfi Coast",
    country: "Italy",
    category: "Mediterranean",
    maxGuests: 4,
    bedrooms: 2,
    rating: 4.99,
    reviews: 193,
    priceUSD: 740,
    packageFlightUSD: 590,
    arrivalAddonUSD: 125,
    badge: "Guest favorite",
    specs: "Up to 4 Guests · Cliffside Gardens · Private Boat",
    description:
      "Set amid terraced Amalfi lemon groves 350 meters above the Gulf of Salerno, this historic residence includes private Riva boat charters to Positano and Capri.",
    vibeNote:
      "Terraced citrus groves overlooking the Tyrrhenian Sea with private boat dock access.",
    wifiMbps: "160 Mbps Fiber",
    powerBackup: "Full Grid + Backup",
    bestSuite: "Belvedere Lemon Suite",
    coords: { lat: 40.649, lng: 14.6119 },
    amenities: ["Private Boat", "Fiber Wi-Fi", "Cliffside Garden", "Concierge"],
    keywords: ["amalfi", "ravello", "italy", "positano", "capri", "mediterranean", "europe"],
    image: IMAGE_POOL[4],
    gallery: [IMAGE_POOL[4], IMAGE_POOL[3], IMAGE_POOL[1]],
  },
];

export const SHELF_CONFIGS = [
  {
    id: "lagos",
    heading: "Available in Lagos this weekend",
    city: "Lagos",
    country: "Nigeria",
    category: "Urban",
    areas: ["Victoria Island", "Ikoyi", "Lekki Phase 1", "Oniru", "Banana Island", "Ikeja GRA"],
    basePrice: 145,
    flightUSD: 140,
    coords: { lat: 6.43, lng: 3.43 },
  },
  {
    id: "zanzibar",
    heading: "Stay in Zanzibar",
    city: "Zanzibar",
    country: "Tanzania",
    category: "Coastal",
    areas: ["Nungwi", "Paje", "Kendwa", "Jambiani", "Stone Town", "Matemwe"],
    basePrice: 240,
    flightUSD: 310,
    coords: { lat: -5.95, lng: 39.32 },
  },
  {
    id: "cape-town",
    heading: "Available in Cape Town this weekend",
    city: "Cape Town",
    country: "South Africa",
    category: "Coastal",
    areas: ["Camps Bay", "Clifton", "Sea Point", "Constantia", "Green Point", "Bantry Bay"],
    basePrice: 280,
    flightUSD: 430,
    coords: { lat: -33.94, lng: 18.38 },
  },
  {
    id: "santorini",
    heading: "Popular homes in Santorini",
    city: "Santorini",
    country: "Greece",
    category: "Mediterranean",
    areas: ["Oia", "Imerovigli", "Fira", "Firostefani", "Pyrgos", "Megalochori"],
    basePrice: 360,
    flightUSD: 540,
    coords: { lat: 36.44, lng: 25.41 },
  },
  {
    id: "marrakech",
    heading: "Riads & Villas in Marrakech",
    city: "Marrakech",
    country: "Morocco",
    category: "Heritage",
    areas: ["Medina", "Gueliz", "Palmeraie", "Kasbah", "Hivernage", "Ourika"],
    basePrice: 195,
    flightUSD: 280,
    coords: { lat: 31.63, lng: -7.98 },
  },
  {
    id: "amalfi",
    heading: "Cliffside stays on the Amalfi Coast",
    city: "Amalfi Coast",
    country: "Italy",
    category: "Mediterranean",
    areas: ["Ravello", "Positano", "Amalfi", "Praiano", "Sorrento", "Atrani"],
    basePrice: 410,
    flightUSD: 590,
    coords: { lat: 40.63, lng: 14.6 },
  },
  {
    id: "accra",
    heading: "Available in Accra this weekend",
    city: "Accra",
    country: "Ghana",
    category: "Urban",
    areas: ["Cantonments", "Osu", "Labone", "East Legon", "Airport Residential", "Labadi"],
    basePrice: 135,
    flightUSD: 160,
    coords: { lat: 5.57, lng: -0.18 },
  },
  {
    id: "kigali",
    heading: "Design stays in Kigali",
    city: "Kigali",
    country: "Rwanda",
    category: "Heritage",
    areas: ["Kiyovu", "Nyarutarama", "Kimihurura", "Kacyiru", "Rebero", "Gacuriro"],
    basePrice: 155,
    flightUSD: 290,
    coords: { lat: -1.94, lng: 30.08 },
  },
  {
    id: "nairobi",
    heading: "Homes in Nairobi",
    city: "Nairobi",
    country: "Kenya",
    category: "Urban",
    areas: ["Karen", "Westlands", "Kilimani", "Lavington", "Runda", "Gigiri"],
    basePrice: 165,
    flightUSD: 320,
    coords: { lat: -1.29, lng: 36.79 },
  },
  {
    id: "lisbon",
    heading: "Boutique lofts in Lisbon",
    city: "Lisbon",
    country: "Portugal",
    category: "Mediterranean",
    areas: ["Alfama", "Chiado", "Príncipe Real", "Bairro Alto", "Santos", "Estrela"],
    basePrice: 230,
    flightUSD: 470,
    coords: { lat: 38.71, lng: -9.14 },
  },
];

const STAY_ARCHETYPES = [
  "Penthouse Suite",
  "Private Pool Villa",
  "Architectural Loft",
  "Terrace Residence",
  "Courtyard Sanctuary",
  "Design Apartment",
  "Garden Pavilion",
  "Skyline Penthouse",
  "Boutique Townhouse",
  "Cliffside Retreat",
];

function buildAllStays() {
  const all = [...FLAGSHIP_STAYS];
  let nextId = 100;

  SHELF_CONFIGS.forEach((shelf, shelfIdx) => {
    const existingForCity = all.filter(
      (s) => s.city.toLowerCase() === shelf.city.toLowerCase()
    );
    const needed = 10 - existingForCity.length;

    for (let i = 0; i < needed; i++) {
      const area = shelf.areas[i % shelf.areas.length];
      const archetype = STAY_ARCHETYPES[(i + shelfIdx) % STAY_ARCHETYPES.length];
      const title = `${archetype} in ${area}`;
      const slug = `${shelf.id}-${area.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${i + 1}`;
      const priceUSD = shelf.basePrice + ((i * 35 + shelfIdx * 15) % 260);
      const rating = Number((4.78 + ((i * 7 + shelfIdx * 3) % 21) * 0.01).toFixed(2));
      const imgMain = IMAGE_POOL[(shelfIdx * 3 + i) % IMAGE_POOL.length];
      const img2 = IMAGE_POOL[(shelfIdx * 3 + i + 1) % IMAGE_POOL.length];
      const img3 = IMAGE_POOL[(shelfIdx * 3 + i + 2) % IMAGE_POOL.length];
      const maxGuests = i % 3 === 0 ? 6 : i % 2 === 0 ? 4 : 2;

      all.push({
        id: nextId++,
        slug,
        title,
        location: `${area}, ${shelf.city}, ${shelf.country}`,
        city: shelf.city,
        country: shelf.country,
        category: shelf.category,
        maxGuests,
        bedrooms: Math.max(1, Math.floor(maxGuests / 2)),
        rating,
        reviews: 34 + ((i * 19 + shelfIdx * 11) % 160),
        priceUSD,
        packageFlightUSD: shelf.flightUSD,
        arrivalAddonUSD: 75,
        badge: i % 3 === 0 ? "Guest favorite" : "",
        specs: `Up to ${maxGuests} Guests · High-Speed Wi-Fi · 24/7 Concierge`,
        description: `Thoughtfully designed ${archetype.toLowerCase()} in ${area}, ${shelf.city}. Curated for seamless group or solo stays with reliable power, high-speed fiber, and direct WhatsApp concierge support.`,
        vibeNote: `Quiet ${area} street with easy access to top dining, cafes, and coastal or city highlights.`,
        wifiMbps: "180 Mbps Fiber",
        powerBackup: "24/7 Inverter + Backup",
        bestSuite: `${area} Signature Suite`,
        coords: {
          lat: Number((shelf.coords.lat + (i - 4) * 0.006).toFixed(4)),
          lng: Number((shelf.coords.lng + ((i % 3) - 1) * 0.006).toFixed(4)),
        },
        amenities: ["Fiber Wi-Fi", "24/7 Power", "Airport Transfer", "Self Check-in", "Concierge"],
        keywords: [
          shelf.city.toLowerCase(),
          shelf.country.toLowerCase(),
          area.toLowerCase(),
          shelf.category.toLowerCase(),
          archetype.toLowerCase(),
        ],
        image: imgMain,
        gallery: [imgMain, img2, img3],
      });
    }
  });

  return all;
}

export const STAYS_DATA = buildAllStays();

export const LOCATION_SHELVES = SHELF_CONFIGS.map((shelf) => ({
  ...shelf,
  stays: STAYS_DATA.filter(
    (s) => s.city.toLowerCase() === shelf.city.toLowerCase()
  ).slice(0, 10),
}));

export const CATEGORIES = ["All", "Coastal", "Mediterranean", "Urban", "Heritage"];
export const USD_TO_EUR = 0.92;

export function formatPrice(amountUSD, currency = "USD") {
  if (currency === "EUR") {
    const eurAmount = Math.round(amountUSD * USD_TO_EUR);
    return `€${eurAmount.toLocaleString()}`;
  }
  return `$${Math.round(amountUSD).toLocaleString()}`;
}

export function calculateNights(checkIn, checkOut) {
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  const diff = Math.round((end - start) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 1;
}

export function searchStays(
  stays,
  { query = "", category = "All", maxPriceUSD = 2000, minGuests = 1 }
) {
  const q = query.trim().toLowerCase();
  return stays.filter((stay) => {
    const matchesCategory = category === "All" || stay.category === category;
    const matchesPrice = stay.priceUSD <= maxPriceUSD;
    const matchesGuests = stay.maxGuests >= minGuests;
    if (!q) return matchesCategory && matchesPrice && matchesGuests;

    const haystack = [
      stay.title,
      stay.location,
      stay.city,
      stay.country,
      stay.category,
      ...stay.keywords,
    ]
      .join(" ")
      .toLowerCase();

    return matchesCategory && matchesPrice && matchesGuests && haystack.includes(q);
  });
}

export function formatRating(rating) {
  const n = Number(rating);
  if (!Number.isFinite(n) || n <= 0) return "New";
  return Number.isInteger(n) ? n.toFixed(2) : String(Number(n.toFixed(2)));
}