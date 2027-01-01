import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useBooking } from "../context/BookingContext";
import { buildAdminGuestWhatsAppUrl } from "../utils/whatsapp";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5050")
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

const CLOUDINARY_CLOUD_NAME = (
  import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || ""
).trim();
const CLOUDINARY_UPLOAD_PRESET = (
  import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || ""
).trim();
const CLOUDINARY_READY = Boolean(
  CLOUDINARY_CLOUD_NAME && CLOUDINARY_UPLOAD_PRESET
);

const MAX_STAY_PHOTOS = 8;
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB per photo

const BOOKING_STATUS_FILTERS = [
  { id: "all", label: "All" },
  { id: "confirmed", label: "Confirmed" },
  { id: "group_hold", label: "Group Hold" },
  { id: "pending", label: "Pending" },
  { id: "cancelled", label: "Cancelled" },
  { id: "expired", label: "Expired" },
];

const EMPTY_STAY = {
  title: "",
  location: "",
  city: "",
  country: "",
  category: "Coastal",
  priceUSD: 350,
  packageFlightUSD: 450,
  arrivalAddonUSD: 150,
  maxGuests: 4,
  bedrooms: 2,
  badge: "New",
  photos: [],
  specs: "",
  description: "",
  vibeNote: "",
  wifiMbps: "150 Mbps Starlink",
  powerBackup: "24/7 Solar + Inverter",
  bestSuite: "",
  amenitiesText: "",
  lat: "",
  lng: "",
};

const EMPTY_PROMO = {
  code: "",
  discountType: "percent",
  discountValue: 10,
  minSubtotalUSD: 0,
  maxUses: "",
  expiresAt: "",
};

async function uploadToCloudinary(file) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  formData.append("folder", "brabobookings/stays");

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) {
    throw new Error(data?.error?.message || "Photo upload failed.");
  }

  return data.secure_url.includes("/upload/")
    ? data.secure_url.replace("/upload/", "/upload/f_auto,q_auto/")
    : data.secure_url;
}

export default function AdminDashboard() {
  const { user, setToastMessage, refreshStays } = useBooking();

  const [activeTab, setActiveTab] = useState("overview");
  const [stayFilter, setStayFilter] = useState("active");
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState({
    totalRevenueUSD: 0,
    totalBookings: 0,
    totalStays: 0,
    archivedStays: 0,
    totalUsers: 0,
  });
  const [bookings, setBookings] = useState([]);
  const [stays, setStays] = useState([]);
  const [users, setUsers] = useState([]);
  const [promoCodes, setPromoCodes] = useState([]);

  // Promo code creation form
  const [promoForm, setPromoForm] = useState(EMPTY_PROMO);
  const [creatingPromo, setCreatingPromo] = useState(false);

  // Bookings search & status filter state
  const [bookingSearch, setBookingSearch] = useState("");
  const [bookingStatusFilter, setBookingStatusFilter] = useState("all");

  // Booking inline edits: { [bookingId]: { status, hotelConfirmationCode } }
  const [bookingEdits, setBookingEdits] = useState({});

  // Stay modal & Cloudinary photo uploader state
  const [showStayModal, setShowStayModal] = useState(false);
  const [editingStayId, setEditingStayId] = useState(null);
  const [stayForm, setStayForm] = useState(EMPTY_STAY);
  const [saving, setSaving] = useState(false);

  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [manualPhotoUrl, setManualPhotoUrl] = useState("");
  const fileInputRef = useRef(null);

  const adminFetch = async (path, options = {}) => {
    const token = localStorage.getItem("brabo_token");
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Request failed");
    return data;
  };

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [statsData, bookingsData, staysData, usersData, promosData] =
        await Promise.all([
          adminFetch("/api/admin/stats"),
          adminFetch("/api/admin/bookings"),
          adminFetch("/api/admin/stays"),
          adminFetch("/api/admin/users"),
          adminFetch("/api/admin/promo-codes").catch(() => []),
        ]);
      setStats(statsData);
      setBookings(Array.isArray(bookingsData) ? bookingsData : []);
      setStays(Array.isArray(staysData) ? staysData : []);
      setUsers(Array.isArray(usersData) ? usersData : []);
      setPromoCodes(Array.isArray(promosData) ? promosData : []);

      const initialEdits = {};
      (bookingsData || []).forEach((b) => {
        initialEdits[b.id] = {
          status: b.status || "Pending",
          hotelConfirmationCode: b.hotel_confirmation_code || "",
        };
      });
      setBookingEdits(initialEdits);
    } catch (err) {
      setToastMessage(err.message || "Failed to load admin data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === "admin") {
      loadAllData();
    } else {
      setLoading(false);
    }
  }, [user]);

  const activeStays = stays.filter((s) => s.isActive !== false);
  const archivedStays = stays.filter((s) => s.isActive === false);
  const visibleStays = stayFilter === "archived" ? archivedStays : activeStays;

  // Live status counts & filtered bookings list
  const bookingStatusCounts = useMemo(() => {
    const counts = {
      all: bookings.length,
      confirmed: 0,
      group_hold: 0,
      pending: 0,
      cancelled: 0,
      expired: 0,
    };
    bookings.forEach((b) => {
      const key = String(b.status || "").toLowerCase();
      if (counts[key] !== undefined) counts[key] += 1;
    });
    return counts;
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      const statusMatch =
        bookingStatusFilter === "all" ||
        String(b.status || "").toLowerCase() === bookingStatusFilter;

      if (!statusMatch) return false;
      if (!q) return true;

      const haystack = [
        b.id,
        b.guest_name,
        b.guest_email,
        b.guest_whatsapp,
        b.stay_title,
        b.stay_location,
        b.hotel_confirmation_code,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [bookings, bookingSearch, bookingStatusFilter]);

  // Guard: Non-admins see an Access Denied screen
  if (!user || user.role !== "admin") {
    return (
      <section className="page-section">
        <div className="container">
          <div
            style={{
              maxWidth: 520,
              margin: "32px auto",
              padding: "32px",
              textAlign: "center",
              background: "#fff",
              border: "1px solid #e6e1d8",
              borderRadius: 16,
            }}
          >
            <h2 style={{ marginBottom: 10 }}>Admin Access Required</h2>
            <p style={{ color: "#666", marginBottom: 24 }}>
              You must be signed in with an administrator account to view this
              dashboard.
            </p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
              <Link
                to="/auth"
                style={{
                  padding: "10px 20px",
                  background: "#1e1e1e",
                  color: "#fff",
                  borderRadius: 999,
                  textDecoration: "none",
                  fontSize: 14,
                }}
              >
                Sign In
              </Link>
              <Link
                to="/"
                style={{
                  padding: "10px 20px",
                  border: "1px solid #d5cfc4",
                  color: "#1e1e1e",
                  borderRadius: 999,
                  textDecoration: "none",
                  fontSize: 14,
                }}
              >
                Back Home
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // ==================== BOOKING HANDLERS ====================
  const handleSaveBooking = async (bookingId) => {
    const edit = bookingEdits[bookingId];
    if (!edit) return;
    try {
      const updated = await adminFetch(`/api/admin/bookings/${bookingId}`, {
        method: "PATCH",
        body: JSON.stringify(edit),
      });
      setToastMessage(
        updated?.voucherEmailTriggered
          ? `Booking ${bookingId} updated · Check-in voucher emailed`
          : `Booking ${bookingId} updated`
      );
      loadAllData();
    } catch (err) {
      setToastMessage(err.message);
    }
  };

  // ==================== PROMO CODE HANDLERS ====================
  const handleCreatePromo = async (e) => {
    e.preventDefault();
    setCreatingPromo(true);
    try {
      await adminFetch("/api/admin/promo-codes", {
        method: "POST",
        body: JSON.stringify({
          code: promoForm.code.trim().toUpperCase(),
          discountType: promoForm.discountType,
          discountValue: Number(promoForm.discountValue),
          minSubtotalUSD: Number(promoForm.minSubtotalUSD || 0),
          maxUses: promoForm.maxUses ? Number(promoForm.maxUses) : null,
          expiresAt: promoForm.expiresAt || null,
        }),
      });
      setPromoForm(EMPTY_PROMO);
      setToastMessage("Promo code created");
      loadAllData();
    } catch (err) {
      setToastMessage(err.message || "Could not create promo code");
    } finally {
      setCreatingPromo(false);
    }
  };

  const handleTogglePromo = async (promo) => {
    try {
      await adminFetch(`/api/admin/promo-codes/${promo.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !promo.is_active }),
      });
      setToastMessage(
        `${promo.code} ${promo.is_active ? "paused" : "activated"}`
      );
      loadAllData();
    } catch (err) {
      setToastMessage(err.message);
    }
  };

  const handleDeletePromo = async (promo) => {
    if (!window.confirm(`Delete promo code "${promo.code}"?`)) return;
    try {
      await adminFetch(`/api/admin/promo-codes/${promo.id}`, {
        method: "DELETE",
      });
      setToastMessage(`Deleted ${promo.code}`);
      loadAllData();
    } catch (err) {
      setToastMessage(err.message);
    }
  };

  // ==================== PHOTO UPLOAD & GALLERY HANDLERS ====================
  const handlePhotoFiles = async (fileList) => {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    setUploadError("");

    if (!CLOUDINARY_READY) {
      setUploadError(
        "Cloudinary is not configured yet. Add VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET to .env, or paste an image URL below."
      );
      return;
    }

    const remainingSlots = MAX_STAY_PHOTOS - stayForm.photos.length;
    if (remainingSlots <= 0) {
      setUploadError(`Maximum of ${MAX_STAY_PHOTOS} photos reached.`);
      return;
    }

    const validFiles = [];
    for (const file of incoming) {
      if (!file.type.startsWith("image/")) {
        setUploadError(`Skipped "${file.name}" — only image files are allowed.`);
        continue;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        setUploadError(`Skipped "${file.name}" — max size is 8 MB per photo.`);
        continue;
      }
      validFiles.push(file);
    }

    const queue = validFiles.slice(0, remainingSlots);
    if (queue.length === 0) return;

    setUploadingPhotos(true);
    const uploadedUrls = [];

    try {
      for (let i = 0; i < queue.length; i++) {
        setUploadProgressText(
          `Uploading photo ${i + 1} of ${queue.length}...`
        );
        const url = await uploadToCloudinary(queue[i]);
        uploadedUrls.push(url);
      }

      if (uploadedUrls.length > 0) {
        setStayForm((prev) => ({
          ...prev,
          photos: Array.from(new Set([...prev.photos, ...uploadedUrls])).slice(
            0,
            MAX_STAY_PHOTOS
          ),
        }));
        setToastMessage(
          `Uploaded ${uploadedUrls.length} ${
            uploadedUrls.length === 1 ? "photo" : "photos"
          }`
        );
      }
    } catch (err) {
      setUploadError(err.message || "Failed to upload one or more photos.");
    } finally {
      setUploadingPhotos(false);
      setUploadProgressText("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDropPhotos = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer?.files?.length) {
      handlePhotoFiles(e.dataTransfer.files);
    }
  };

  const handleAddManualUrl = () => {
    const cleaned = manualPhotoUrl.trim();
    if (!cleaned) return;
    setUploadError("");

    if (!/^https?:\/\//i.test(cleaned)) {
      setUploadError("Image URL must start with http:// or https://");
      return;
    }
    if (stayForm.photos.length >= MAX_STAY_PHOTOS) {
      setUploadError(`Maximum of ${MAX_STAY_PHOTOS} photos reached.`);
      return;
    }

    setStayForm((prev) => ({
      ...prev,
      photos: Array.from(new Set([...prev.photos, cleaned])),
    }));
    setManualPhotoUrl("");
  };

  const handleSetCoverPhoto = (index) => {
    setStayForm((prev) => {
      const next = [...prev.photos];
      const [chosen] = next.splice(index, 1);
      return { ...prev, photos: [chosen, ...next] };
    });
  };

  const handleMovePhoto = (index, direction) => {
    setStayForm((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.photos.length) return prev;
      const next = [...prev.photos];
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, photos: next };
    });
  };

  const handleRemovePhoto = (index) => {
    setStayForm((prev) => ({
      ...prev,
      photos: prev.photos.filter((_, i) => i !== index),
    }));
  };

  // ==================== STAY HANDLERS ====================
  const openCreateStay = () => {
    setEditingStayId(null);
    setStayForm(EMPTY_STAY);
    setUploadError("");
    setManualPhotoUrl("");
    setShowStayModal(true);
  };

  const openEditStay = (stay) => {
    const mergedPhotos = Array.from(
      new Set(
        [stay.image, ...(Array.isArray(stay.gallery) ? stay.gallery : [])]
          .map((u) => String(u || "").trim())
          .filter(Boolean)
      )
    );

    setEditingStayId(stay.id);
    setUploadError("");
    setManualPhotoUrl("");
    setStayForm({
      title: stay.title || "",
      location: stay.location || "",
      city: stay.city || "",
      country: stay.country || "",
      category: stay.category || "Coastal",
      priceUSD: stay.priceUSD || 0,
      packageFlightUSD: stay.packageFlightUSD || 0,
      arrivalAddonUSD: stay.arrivalAddonUSD || 0,
      maxGuests: stay.maxGuests || 2,
      bedrooms: stay.bedrooms || 1,
      badge: stay.badge || "",
      photos: mergedPhotos,
      specs: stay.specs || "",
      description: stay.description || "",
      vibeNote: stay.vibeNote || "",
      wifiMbps: stay.wifiMbps || "",
      powerBackup: stay.powerBackup || "",
      bestSuite: stay.bestSuite || "",
      amenitiesText: Array.isArray(stay.amenities)
        ? stay.amenities.join(", ")
        : "",
      lat:
        stay.coords?.lat !== undefined && stay.coords?.lat !== null
          ? String(stay.coords.lat)
          : "",
      lng:
        stay.coords?.lng !== undefined && stay.coords?.lng !== null
          ? String(stay.coords.lng)
          : "",
    });
    setShowStayModal(true);
  };

  // Auto-split pasted "8.4799, 4.5418" coordinates from Google Maps
  const handleLatChange = (value) => {
    if (value.includes(",")) {
      const [rawLat, rawLng] = value.split(",").map((s) => s.trim());
      setStayForm((prev) => ({
        ...prev,
        lat: rawLat || "",
        lng: rawLng || prev.lng,
      }));
      return;
    }
    setStayForm((prev) => ({ ...prev, lat: value }));
  };

  const handleSaveStay = async (e) => {
    e.preventDefault();
    if (uploadingPhotos) return;

    setSaving(true);
    try {
      const cleanedPhotos = Array.from(
        new Set(
          (stayForm.photos || [])
            .map((url) => String(url || "").trim())
            .filter(Boolean)
        )
      );

      const amenities = (stayForm.amenitiesText || "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

      const parsedLat = Number(stayForm.lat);
      const parsedLng = Number(stayForm.lng);

      const { photos, amenitiesText, ...restForm } = stayForm;
      const payload = {
        ...restForm,
        image: cleanedPhotos[0] || "",
        gallery: cleanedPhotos,
        amenities,
        lat: Number.isFinite(parsedLat) ? parsedLat : 0,
        lng: Number.isFinite(parsedLng) ? parsedLng : 0,
      };

      if (editingStayId) {
        await adminFetch(`/api/admin/stays/${editingStayId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setToastMessage("Stay updated");
      } else {
        await adminFetch("/api/admin/stays", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setStayFilter("active");
        setToastMessage("New stay published");
      }
      setShowStayModal(false);
      await Promise.all([loadAllData(), refreshStays()]);
    } catch (err) {
      setToastMessage(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveStay = async (stay) => {
    if (
      !window.confirm(
        `Archive "${stay.title}"? Guests won't see it, and existing bookings & check-in vouchers stay intact.`
      )
    )
      return;
    try {
      await adminFetch(`/api/admin/stays/${stay.id}`, { method: "DELETE" });
      setToastMessage(`Archived ${stay.title}`);
      await Promise.all([loadAllData(), refreshStays()]);
    } catch (err) {
      setToastMessage(err.message);
    }
  };

  const handleRestoreStay = async (stay) => {
    try {
      await adminFetch(`/api/admin/stays/${stay.id}/restore`, {
        method: "PATCH",
      });
      setToastMessage(`Restored ${stay.title}`);
      await Promise.all([loadAllData(), refreshStays()]);
    } catch (err) {
      setToastMessage(err.message);
    }
  };

  // ==================== USER HANDLERS ====================
  const handleToggleRole = async (u) => {
    const nextRole = u.role === "admin" ? "user" : "admin";
    try {
      await adminFetch(`/api/admin/users/${u.id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role: nextRole }),
      });
      setToastMessage(`${u.name} is now ${nextRole}`);
      loadAllData();
    } catch (err) {
      setToastMessage(err.message);
    }
  };

  return (
    <section className="page-section">
      <div className="container">
        {/* Header */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
            marginBottom: 24,
          }}
        >
          <div>
            <p
              style={{
                fontSize: 12,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "#c85a32",
                margin: 0,
              }}
            >
              Brabo Executive Console
            </p>
            <h1 style={{ fontSize: 30, margin: "4px 0 0" }}>Admin Dashboard</h1>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" onClick={loadAllData} style={btnSecondary}>
              Refresh
            </button>
            <button type="button" onClick={openCreateStay} style={btnPrimary}>
              + Add Stay
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div
          style={{
            display: "flex",
            gap: 8,
            borderBottom: "1px solid #e6e1d8",
            marginBottom: 24,
            overflowX: "auto",
          }}
        >
          {[
            { id: "overview", label: "Overview" },
            { id: "bookings", label: `Bookings (${bookings.length})` },
            { id: "stays", label: `Stays (${activeStays.length})` },
            { id: "promos", label: `Promo Codes (${promoCodes.length})` },
            { id: "users", label: `Users (${users.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: "12px 18px",
                border: "none",
                background: "transparent",
                cursor: "pointer",
                fontSize: 14,
                fontWeight: activeTab === tab.id ? 600 : 400,
                color: activeTab === tab.id ? "#c85a32" : "#555",
                borderBottom:
                  activeTab === tab.id
                    ? "2px solid #c85a32"
                    : "2px solid transparent",
                whiteSpace: "nowrap",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <p style={{ color: "#666" }}>Loading dashboard data...</p>
        ) : (
          <>
            {/* ==================== TAB 1: OVERVIEW ==================== */}
            {activeTab === "overview" && (
              <div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: 16,
                    marginBottom: 32,
                  }}
                >
                  <div style={statCard}>
                    <span style={statLabel}>Gross Booking Revenue</span>
                    <strong style={statValue}>
                      ${stats.totalRevenueUSD.toLocaleString()}
                    </strong>
                  </div>
                  <div style={statCard}>
                    <span style={statLabel}>Total Reservations</span>
                    <strong style={statValue}>{stats.totalBookings}</strong>
                  </div>
                  <div style={statCard}>
                    <span style={statLabel}>Active Stays</span>
                    <strong style={statValue}>{stats.totalStays}</strong>
                    {stats.archivedStays > 0 && (
                      <small style={{ color: "#777", fontSize: 12 }}>
                        {stats.archivedStays} archived
                      </small>
                    )}
                  </div>
                  <div style={statCard}>
                    <span style={statLabel}>Registered Accounts</span>
                    <strong style={statValue}>{stats.totalUsers}</strong>
                  </div>
                </div>

                <h3 style={{ marginBottom: 14 }}>Recent Reservations</h3>
                <div
                  style={{
                    overflowX: "auto",
                    background: "#fff",
                    border: "1px solid #e6e1d8",
                    borderRadius: 14,
                  }}
                >
                  <table style={tableStyle}>
                    <thead>
                      <tr>
                        <th style={thStyle}>Ref</th>
                        <th style={thStyle}>Guest</th>
                        <th style={thStyle}>Property</th>
                        <th style={thStyle}>Dates</th>
                        <th style={thStyle}>Total</th>
                        <th style={thStyle}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.slice(0, 6).map((b) => (
                        <tr key={b.id}>
                          <td style={tdStyle}>
                            <strong>{b.id}</strong>
                          </td>
                          <td style={tdStyle}>{b.guest_name}</td>
                          <td style={tdStyle}>
                            {b.stay_title || `Stay #${b.stay_id}`}
                          </td>
                          <td style={tdStyle}>
                            {String(b.check_in).slice(0, 10)} →{" "}
                            {String(b.check_out).slice(0, 10)}
                          </td>
                          <td style={tdStyle}>
                            ${Number(b.total_usd).toLocaleString()}
                          </td>
                          <td style={tdStyle}>
                            <span style={badgeStyle}>{b.status}</span>
                          </td>
                        </tr>
                      ))}
                      {bookings.length === 0 && (
                        <tr>
                          <td
                            colSpan={6}
                            style={{
                              ...tdStyle,
                              textAlign: "center",
                              color: "#777",
                            }}
                          >
                            No bookings yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ==================== TAB 2: BOOKINGS ==================== */}
            {activeTab === "bookings" && (
              <div>
                {/* Search & Status Filter Toolbar */}
                <div style={bookingsToolbar}>
                  <div style={bookingsSearchWrap}>
                    <input
                      type="text"
                      value={bookingSearch}
                      onChange={(e) => setBookingSearch(e.target.value)}
                      placeholder="Search by ref (BRB-...), guest name, email, or property..."
                      style={bookingsSearchInput}
                    />
                    {bookingSearch && (
                      <button
                        type="button"
                        onClick={() => setBookingSearch("")}
                        style={bookingsClearBtn}
                        aria-label="Clear search"
                      >
                        ×
                      </button>
                    )}
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 10,
                    }}
                  >
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {BOOKING_STATUS_FILTERS.map((f) => {
                        const active = bookingStatusFilter === f.id;
                        const count = bookingStatusCounts[f.id] ?? 0;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setBookingStatusFilter(f.id)}
                            style={
                              active ? filterPillActive : filterPillInactive
                            }
                          >
                            {f.label} ({count})
                          </button>
                        );
                      })}
                    </div>

                    <span style={{ fontSize: 12, color: "#777" }}>
                      Showing {filteredBookings.length} of {bookings.length}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    overflowX: "auto",
                    background: "#fff",
                    border: "1px solid #e6e1d8",
                    borderRadius: 14,
                  }}
                >
                  <table style={tableStyle}>
                    <thead>
                      <tr>
                        <th style={thStyle}>Booking Ref</th>
                        <th style={thStyle}>Guest &amp; Contact</th>
                        <th style={thStyle}>Property &amp; Dates</th>
                        <th style={thStyle}>Total</th>
                        <th style={thStyle}>Status</th>
                        <th style={thStyle}>Hotel Conf. Code</th>
                        <th style={thStyle}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBookings.map((b) => {
                        const edit = bookingEdits[b.id] || {
                          status: b.status,
                          hotelConfirmationCode:
                            b.hotel_confirmation_code || "",
                        };
                        const guestWhatsAppUrl = buildAdminGuestWhatsAppUrl({
                          ...b,
                          hotel_confirmation_code: edit.hotelConfirmationCode,
                        });
                        return (
                          <tr key={b.id}>
                            <td style={tdStyle}>
                              <strong>{b.id}</strong>
                            </td>
                            <td style={tdStyle}>
                              <div>{b.guest_name}</div>
                              <small style={{ color: "#666" }}>
                                {b.guest_email}
                              </small>
                              {b.guest_whatsapp && (
                                <div style={{ marginTop: 2 }}>
                                  <a
                                    href={guestWhatsAppUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{
                                      fontSize: 12,
                                      color: "#c85a32",
                                      fontWeight: 600,
                                      textDecoration: "none",
                                    }}
                                  >
                                    WA: {b.guest_whatsapp} ↗
                                  </a>
                                </div>
                              )}
                            </td>
                            <td style={tdStyle}>
                              <div>{b.stay_title || `Stay #${b.stay_id}`}</div>
                              <small style={{ color: "#666" }}>
                                {String(b.check_in).slice(0, 10)} →{" "}
                                {String(b.check_out).slice(0, 10)} ({b.nights}n)
                              </small>
                            </td>
                            <td style={tdStyle}>
                              ${Number(b.total_usd).toLocaleString()}
                            </td>
                            <td style={tdStyle}>
                              <select
                                value={edit.status}
                                onChange={(e) =>
                                  setBookingEdits((prev) => ({
                                    ...prev,
                                    [b.id]: { ...edit, status: e.target.value },
                                  }))
                                }
                                style={inputStyle}
                              >
                                <option value="Pending">Pending</option>
                                <option value="confirmed">confirmed</option>
                                <option value="group_hold">group_hold</option>
                                <option value="cancelled">cancelled</option>
                                <option value="expired">expired</option>
                              </select>
                            </td>
                            <td style={tdStyle}>
                              <input
                                type="text"
                                placeholder="e.g. HTL-8921"
                                value={edit.hotelConfirmationCode}
                                onChange={(e) =>
                                  setBookingEdits((prev) => ({
                                    ...prev,
                                    [b.id]: {
                                      ...edit,
                                      hotelConfirmationCode: e.target.value,
                                    },
                                  }))
                                }
                                style={{ ...inputStyle, width: 130 }}
                              />
                            </td>
                            <td style={tdStyle}>
                              <button
                                type="button"
                                onClick={() => handleSaveBooking(b.id)}
                                style={btnSmall}
                              >
                                Save
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredBookings.length === 0 && (
                        <tr>
                          <td
                            colSpan={7}
                            style={{
                              ...tdStyle,
                              textAlign: "center",
                              color: "#777",
                              padding: "32px 16px",
                            }}
                          >
                            <div>No bookings match your current filter.</div>
                            {(bookingSearch ||
                              bookingStatusFilter !== "all") && (
                              <button
                                type="button"
                                onClick={() => {
                                  setBookingSearch("");
                                  setBookingStatusFilter("all");
                                }}
                                style={{
                                  ...btnSecondary,
                                  marginTop: 12,
                                  padding: "6px 14px",
                                  fontSize: 12,
                                }}
                              >
                                Clear Search &amp; Filters
                              </button>
                            )}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ==================== TAB 3: STAYS ==================== */}
            {activeTab === "stays" && (
              <div>
                {/* Active / Archived Sub-Filter */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 18,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setStayFilter("active")}
                    style={
                      stayFilter === "active"
                        ? filterPillActive
                        : filterPillInactive
                    }
                  >
                    Active ({activeStays.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStayFilter("archived")}
                    style={
                      stayFilter === "archived"
                        ? filterPillActive
                        : filterPillInactive
                    }
                  >
                    Archived ({archivedStays.length})
                  </button>
                </div>

                {visibleStays.length === 0 ? (
                  <div
                    style={{
                      background: "#fff",
                      border: "1px solid #e6e1d8",
                      borderRadius: 14,
                      padding: "40px 24px",
                      textAlign: "center",
                      color: "#777",
                    }}
                  >
                    {stayFilter === "archived"
                      ? "No archived stays. Archived properties appear here and can be restored anytime."
                      : "No active stays yet."}
                  </div>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fill, minmax(290px, 1fr))",
                      gap: 18,
                    }}
                  >
                    {visibleStays.map((stay) => {
                      const isArchived = stay.isActive === false;
                      const photoCount = Array.isArray(stay.gallery)
                        ? stay.gallery.length
                        : stay.image
                        ? 1
                        : 0;
                      return (
                        <div
                          key={stay.id}
                          style={{
                            background: "#fff",
                            border: "1px solid #e6e1d8",
                            borderRadius: 14,
                            overflow: "hidden",
                            display: "flex",
                            flexDirection: "column",
                            opacity: isArchived ? 0.85 : 1,
                          }}
                        >
                          <div style={{ position: "relative" }}>
                            <img
                              src={stay.image}
                              alt={stay.title}
                              style={{
                                width: "100%",
                                height: 165,
                                objectFit: "cover",
                                background: "#f2eee8",
                                filter: isArchived ? "grayscale(35%)" : "none",
                              }}
                            />
                            {isArchived ? (
                              <span style={cardOverlayBadgeMuted}>Archived</span>
                            ) : stay.badge ? (
                              <span
                                style={
                                  stay.badge.toLowerCase() === "new"
                                    ? cardOverlayBadgeAccent
                                    : cardOverlayBadgeLight
                                }
                              >
                                {stay.badge}
                              </span>
                            ) : null}
                            {photoCount > 0 && (
                              <span style={cardPhotoCountBadge}>
                                {photoCount}{" "}
                                {photoCount === 1 ? "photo" : "photos"}
                              </span>
                            )}
                          </div>

                          <div
                            style={{
                              padding: 16,
                              flex: 1,
                              display: "flex",
                              flexDirection: "column",
                              justifyContent: "space-between",
                              gap: 12,
                            }}
                          >
                            <div>
                              <small
                                style={{ color: "#c85a32", fontWeight: 600 }}
                              >
                                {stay.category} · {stay.location}
                              </small>
                              <h4 style={{ margin: "4px 0 6px" }}>
                                {stay.title}
                              </h4>
                              <div style={{ fontSize: 14, color: "#444" }}>
                                <strong>${stay.priceUSD}/night</strong> ·{" "}
                                {stay.maxGuests} guests · {stay.bedrooms} bd
                              </div>
                            </div>
                            <div style={{ display: "flex", gap: 8 }}>
                              <button
                                type="button"
                                onClick={() => openEditStay(stay)}
                                style={{
                                  ...btnSecondary,
                                  flex: 1,
                                  padding: "8px 12px",
                                }}
                              >
                                Edit
                              </button>
                              {isArchived ? (
                                <button
                                  type="button"
                                  onClick={() => handleRestoreStay(stay)}
                                  style={{
                                    ...btnRestore,
                                    padding: "8px 14px",
                                  }}
                                >
                                  Restore
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleArchiveStay(stay)}
                                  style={{ ...btnDanger, padding: "8px 12px" }}
                                >
                                  Archive
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ==================== TAB 4: PROMO CODES ==================== */}
            {activeTab === "promos" && (
              <div>
                <form
                  onSubmit={handleCreatePromo}
                  style={{
                    background: "#fff",
                    border: "1px solid #e6e1d8",
                    borderRadius: 14,
                    padding: 18,
                    marginBottom: 18,
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fit, minmax(150px, 1fr))",
                    gap: 12,
                    alignItems: "end",
                  }}
                >
                  <label style={labelStyle}>
                    Code *
                    <input
                      required
                      placeholder="e.g. SUMMER15"
                      value={promoForm.code}
                      onChange={(e) =>
                        setPromoForm({
                          ...promoForm,
                          code: e.target.value.toUpperCase(),
                        })
                      }
                      style={inputFull}
                    />
                  </label>
                  <label style={labelStyle}>
                    Type
                    <select
                      value={promoForm.discountType}
                      onChange={(e) =>
                        setPromoForm({
                          ...promoForm,
                          discountType: e.target.value,
                        })
                      }
                      style={inputFull}
                    >
                      <option value="percent">Percent (%)</option>
                      <option value="fixed">Fixed ($ USD)</option>
                    </select>
                  </label>
                  <label style={labelStyle}>
                    Value *
                    <input
                      required
                      type="number"
                      min={1}
                      value={promoForm.discountValue}
                      onChange={(e) =>
                        setPromoForm({
                          ...promoForm,
                          discountValue: e.target.value,
                        })
                      }
                      style={inputFull}
                    />
                  </label>
                  <label style={labelStyle}>
                    Min Subtotal ($)
                    <input
                      type="number"
                      min={0}
                      value={promoForm.minSubtotalUSD}
                      onChange={(e) =>
                        setPromoForm({
                          ...promoForm,
                          minSubtotalUSD: e.target.value,
                        })
                      }
                      style={inputFull}
                    />
                  </label>
                  <label style={labelStyle}>
                    Max Uses
                    <input
                      type="number"
                      min={1}
                      placeholder="Unlimited"
                      value={promoForm.maxUses}
                      onChange={(e) =>
                        setPromoForm({
                          ...promoForm,
                          maxUses: e.target.value,
                        })
                      }
                      style={inputFull}
                    />
                  </label>
                  <label style={labelStyle}>
                    Expires On
                    <input
                      type="date"
                      value={promoForm.expiresAt}
                      onChange={(e) =>
                        setPromoForm({
                          ...promoForm,
                          expiresAt: e.target.value,
                        })
                      }
                      style={inputFull}
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={creatingPromo}
                    style={{ ...btnPrimary, height: 39 }}
                  >
                    {creatingPromo ? "Creating..." : "+ Create Code"}
                  </button>
                </form>

                <div
                  style={{
                    overflowX: "auto",
                    background: "#fff",
                    border: "1px solid #e6e1d8",
                    borderRadius: 14,
                  }}
                >
                  <table style={tableStyle}>
                    <thead>
                      <tr>
                        <th style={thStyle}>Code</th>
                        <th style={thStyle}>Discount</th>
                        <th style={thStyle}>Min Subtotal</th>
                        <th style={thStyle}>Usage</th>
                        <th style={thStyle}>Expires</th>
                        <th style={thStyle}>Status</th>
                        <th style={thStyle}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {promoCodes.map((p) => (
                        <tr key={p.id}>
                          <td style={tdStyle}>
                            <strong>{p.code}</strong>
                          </td>
                          <td style={tdStyle}>
                            {p.discount_type === "percent"
                              ? `${Number(p.discount_value)}% off`
                              : `$${Number(p.discount_value)} off`}
                          </td>
                          <td style={tdStyle}>
                            ${Number(p.min_subtotal_usd || 0).toLocaleString()}
                          </td>
                          <td style={tdStyle}>
                            {p.used_count} / {p.max_uses ?? "∞"}
                          </td>
                          <td style={tdStyle}>
                            {p.expires_at
                              ? String(p.expires_at).slice(0, 10)
                              : "Never"}
                          </td>
                          <td style={tdStyle}>
                            <span
                              style={{
                                ...badgeStyle,
                                background: p.is_active ? "#ecfdf5" : "#f1efe9",
                                color: p.is_active ? "#065f46" : "#666",
                              }}
                            >
                              {p.is_active ? "Active" : "Paused"}
                            </span>
                          </td>
                          <td style={tdStyle}>
                            <div style={{ display: "flex", gap: 6 }}>
                              <button
                                type="button"
                                onClick={() => handleTogglePromo(p)}
                                style={btnSmall}
                              >
                                {p.is_active ? "Pause" : "Activate"}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeletePromo(p)}
                                style={{
                                  ...btnDanger,
                                  padding: "5px 10px",
                                  borderRadius: 8,
                                  fontSize: 12,
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {promoCodes.length === 0 && (
                        <tr>
                          <td
                            colSpan={7}
                            style={{
                              ...tdStyle,
                              textAlign: "center",
                              color: "#777",
                              padding: "28px 16px",
                            }}
                          >
                            No promo codes yet. Create one above (e.g.
                            WELCOME10).
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ==================== TAB 5: USERS ==================== */}
            {activeTab === "users" && (
              <div
                style={{
                  overflowX: "auto",
                  background: "#fff",
                  border: "1px solid #e6e1d8",
                  borderRadius: 14,
                }}
              >
                <table style={tableStyle}>
                  <thead>
                    <tr>
                      <th style={thStyle}>ID</th>
                      <th style={thStyle}>Name</th>
                      <th style={thStyle}>Email</th>
                      <th style={thStyle}>Role</th>
                      <th style={thStyle}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td style={tdStyle}>#{u.id}</td>
                        <td style={tdStyle}>
                          <strong>{u.name}</strong>
                        </td>
                        <td style={tdStyle}>{u.email}</td>
                        <td style={tdStyle}>
                          <span
                            style={{
                              ...badgeStyle,
                              background:
                                u.role === "admin" ? "#fce8e1" : "#f1efe9",
                              color: u.role === "admin" ? "#c85a32" : "#555",
                            }}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          {u.id === user.id ? (
                            <small style={{ color: "#888" }}>
                              Current account
                            </small>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleToggleRole(u)}
                              style={btnSmall}
                            >
                              {u.role === "admin"
                                ? "Remove Admin"
                                : "Make Admin"}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      {/* ==================== ADD / EDIT STAY MODAL ==================== */}
      {showStayModal && (
        <div style={modalBackdrop}>
          <div style={modalCard}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 18,
              }}
            >
              <h3 style={{ margin: 0 }}>
                {editingStayId ? "Edit Stay" : "Add New Stay"}
              </h3>
              <button
                type="button"
                onClick={() => setShowStayModal(false)}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: 22,
                  cursor: "pointer",
                }}
              >
                ×
              </button>
            </div>
            <form
              onSubmit={handleSaveStay}
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
              }}
            >
              <label style={labelStyle}>
                Title *
                <input
                  required
                  value={stayForm.title}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, title: e.target.value })
                  }
                  style={inputFull}
                />
              </label>
              <label style={labelStyle}>
                Location (Display) *
                <input
                  required
                  placeholder="e.g. Oia, Santorini, Greece"
                  value={stayForm.location}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, location: e.target.value })
                  }
                  style={inputFull}
                />
              </label>
              <label style={labelStyle}>
                City
                <input
                  value={stayForm.city}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, city: e.target.value })
                  }
                  style={inputFull}
                />
              </label>
              <label style={labelStyle}>
                Country
                <input
                  value={stayForm.country}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, country: e.target.value })
                  }
                  style={inputFull}
                />
              </label>
              <label style={labelStyle}>
                Category
                <select
                  value={stayForm.category}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, category: e.target.value })
                  }
                  style={inputFull}
                >
                  <option value="Coastal">Coastal</option>
                  <option value="Mediterranean">Mediterranean</option>
                  <option value="Urban">Urban</option>
                  <option value="Heritage">Heritage</option>
                </select>
              </label>
              <label style={labelStyle}>
                Nightly Price (USD) *
                <input
                  required
                  type="number"
                  value={stayForm.priceUSD}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, priceUSD: e.target.value })
                  }
                  style={inputFull}
                />
              </label>
              <label style={labelStyle}>
                Max Guests
                <input
                  type="number"
                  value={stayForm.maxGuests}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, maxGuests: e.target.value })
                  }
                  style={inputFull}
                />
              </label>
              <label style={labelStyle}>
                Bedrooms
                <input
                  type="number"
                  value={stayForm.bedrooms}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, bedrooms: e.target.value })
                  }
                  style={inputFull}
                />
              </label>

              {/* CLOUDINARY DRAG-AND-DROP PHOTO MANAGER (UP TO 8 PHOTOS) */}
              <div style={sectionDivider}>
                Property Photos ({stayForm.photos.length} / {MAX_STAY_PHOTOS}) ·
                Photo #1 is Cover
              </div>

              <div style={{ gridColumn: "1 / -1" }}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  style={{ display: "none" }}
                  onChange={(e) => handlePhotoFiles(e.target.files)}
                />

                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (!uploadingPhotos) fileInputRef.current?.click();
                  }}
                  onKeyDown={(e) => {
                    if (
                      (e.key === "Enter" || e.key === " ") &&
                      !uploadingPhotos
                    ) {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragEnter={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragActive(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragActive(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragActive(false);
                  }}
                  onDrop={handleDropPhotos}
                  style={{
                    ...dropzoneStyle,
                    borderColor: dragActive ? "#c85a32" : "#d5cfc4",
                    background: dragActive ? "rgba(200,90,50,0.06)" : "#faf8f5",
                    opacity:
                      uploadingPhotos ||
                      stayForm.photos.length >= MAX_STAY_PHOTOS
                        ? 0.65
                        : 1,
                  }}
                >
                  <strong style={{ fontSize: 13, color: "#1e1e1e" }}>
                    {uploadingPhotos
                      ? uploadProgressText || "Uploading to Cloudinary..."
                      : stayForm.photos.length >= MAX_STAY_PHOTOS
                      ? `Maximum ${MAX_STAY_PHOTOS} photos added`
                      : "Drag & drop stay photos here, or click to browse"}
                  </strong>
                  <span style={{ fontSize: 12, color: "#777" }}>
                    {CLOUDINARY_READY
                      ? `JPG, PNG, or WebP · Up to 8 MB each · ${
                          MAX_STAY_PHOTOS - stayForm.photos.length
                        } slots left`
                      : "Add VITE_CLOUDINARY_CLOUD_NAME & VITE_CLOUDINARY_UPLOAD_PRESET in .env to enable direct uploads"}
                  </span>
                </div>

                {/* Fallback URL paste bar */}
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <input
                    type="url"
                    placeholder="Or paste an image URL (https://...)"
                    value={manualPhotoUrl}
                    onChange={(e) => setManualPhotoUrl(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddManualUrl();
                      }
                    }}
                    style={{ ...inputFull, marginTop: 0, flex: 1 }}
                  />
                  <button
                    type="button"
                    onClick={handleAddManualUrl}
                    style={{
                      ...btnSecondary,
                      borderRadius: 8,
                      padding: "8px 14px",
                      fontSize: 13,
                      whiteSpace: "nowrap",
                    }}
                  >
                    + Add URL
                  </button>
                </div>

                {uploadError && (
                  <p
                    style={{
                      margin: "8px 0 0",
                      color: "#b91c1c",
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    {uploadError}
                  </p>
                )}

                {/* Uploaded Photo Previews with Cover / Reorder / Remove */}
                {stayForm.photos.length > 0 && (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fill, minmax(125px, 1fr))",
                      gap: 10,
                      marginTop: 12,
                    }}
                  >
                    {stayForm.photos.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        style={{
                          position: "relative",
                          borderRadius: 10,
                          overflow: "hidden",
                          border:
                            idx === 0
                              ? "2px solid #c85a32"
                              : "1px solid #e6e1d8",
                          background: "#f2eee8",
                        }}
                      >
                        <img
                          src={url}
                          alt={`Stay photo ${idx + 1}`}
                          style={{
                            width: "100%",
                            height: 86,
                            objectFit: "cover",
                            display: "block",
                          }}
                        />

                        {idx === 0 && (
                          <span style={photoCoverTag}>Cover</span>
                        )}

                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(idx)}
                          aria-label={`Remove photo ${idx + 1}`}
                          style={photoDeleteBtn}
                        >
                          ×
                        </button>

                        <div style={photoCardControls}>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMovePhoto(idx, -1)}
                            style={photoMiniBtn}
                            title="Move left"
                          >
                            ←
                          </button>
                          {idx !== 0 ? (
                            <button
                              type="button"
                              onClick={() => handleSetCoverPhoto(idx)}
                              style={{ ...photoMiniBtn, flex: 1 }}
                            >
                              Make Cover
                            </button>
                          ) : (
                            <span
                              style={{
                                flex: 1,
                                textAlign: "center",
                                fontSize: 10,
                                fontWeight: 700,
                                color: "#c85a32",
                              }}
                            >
                              Primary
                            </span>
                          )}
                          <button
                            type="button"
                            disabled={idx === stayForm.photos.length - 1}
                            onClick={() => handleMovePhoto(idx, 1)}
                            style={photoMiniBtn}
                            title="Move right"
                          >
                            →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* EDITORIAL DETAILS */}
              <div style={sectionDivider}>Editorial Details</div>
              <label style={{ ...labelStyle, gridColumn: "1 / -1" }}>
                Specs Line
                <input
                  placeholder="Up to 4 Guests · Infinity Pool · Private Butler"
                  value={stayForm.specs}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, specs: e.target.value })
                  }
                  style={inputFull}
                />
              </label>
              <label style={{ ...labelStyle, gridColumn: "1 / -1" }}>
                Description
                <textarea
                  rows={3}
                  value={stayForm.description}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, description: e.target.value })
                  }
                  style={inputFull}
                />
              </label>
              <label style={{ ...labelStyle, gridColumn: "1 / -1" }}>
                Editorial Vibe Quote
                <input
                  placeholder="Quiet courtyard mornings with fast fiber and sunset views."
                  value={stayForm.vibeNote}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, vibeNote: e.target.value })
                  }
                  style={inputFull}
                />
              </label>

              {/* VERIFIED INFRASTRUCTURE DOSSIER & AMENITIES */}
              <div style={sectionDivider}>
                Verified Infrastructure Dossier &amp; Amenities
              </div>
              <label style={labelStyle}>
                Tested Wi-Fi
                <input
                  placeholder="e.g. 180 Mbps Starlink"
                  value={stayForm.wifiMbps}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, wifiMbps: e.target.value })
                  }
                  style={inputFull}
                />
              </label>
              <label style={labelStyle}>
                Power Resilience
                <input
                  placeholder="e.g. 24/7 Solar + Inverter"
                  value={stayForm.powerBackup}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, powerBackup: e.target.value })
                  }
                  style={inputFull}
                />
              </label>
              <label style={{ ...labelStyle, gridColumn: "1 / -1" }}>
                Editor Suite Pick
                <input
                  placeholder="e.g. Upper Terrace Loft or Poolside Suite 02"
                  value={stayForm.bestSuite}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, bestSuite: e.target.value })
                  }
                  style={inputFull}
                />
              </label>
              <label style={{ ...labelStyle, gridColumn: "1 / -1" }}>
                Included Amenities (comma-separated)
                <input
                  placeholder="Starlink Wi-Fi, Private Pool, Workspace, Airport Pickup, Daily Breakfast"
                  value={stayForm.amenitiesText}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, amenitiesText: e.target.value })
                  }
                  style={inputFull}
                />
              </label>

              {/* MAP COORDINATES */}
              <div style={sectionDivider}>
                Neighborhood &amp; Map Coordinates
              </div>
              <label style={labelStyle}>
                Latitude
                <input
                  placeholder="e.g. 8.4799 (or paste lat, lng)"
                  value={stayForm.lat}
                  onChange={(e) => handleLatChange(e.target.value)}
                  style={inputFull}
                />
              </label>
              <label style={labelStyle}>
                Longitude
                <input
                  placeholder="e.g. 4.5418"
                  value={stayForm.lng}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, lng: e.target.value })
                  }
                  style={inputFull}
                />
              </label>
              <small
                style={{
                  gridColumn: "1 / -1",
                  color: "#777",
                  fontSize: 11,
                  marginTop: -6,
                }}
              >
                Tip: Right-click any location on Google Maps, click the
                coordinates to copy, and paste straight into Latitude.
              </small>

              <div
                style={{
                  gridColumn: "1 / -1",
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: 10,
                  marginTop: 8,
                }}
              >
                <button
                  type="button"
                  onClick={() => setShowStayModal(false)}
                  style={btnSecondary}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingPhotos}
                  style={{
                    ...btnPrimary,
                    opacity: saving || uploadingPhotos ? 0.6 : 1,
                    cursor:
                      saving || uploadingPhotos ? "not-allowed" : "pointer",
                  }}
                >
                  {uploadingPhotos
                    ? "Uploading Photos..."
                    : saving
                    ? "Saving..."
                    : editingStayId
                    ? "Save Changes"
                    : "Publish Stay"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

// Inline editorial styles
const statCard = {
  background: "#fff",
  border: "1px solid #e6e1d8",
  borderRadius: 14,
  padding: 20,
  display: "flex",
  flexDirection: "column",
  gap: 6,
};
const statLabel = {
  fontSize: 12,
  textTransform: "uppercase",
  letterSpacing: "0.08em",
  color: "#777",
};
const statValue = { fontSize: 28, color: "#1e1e1e" };
const bookingsToolbar = {
  display: "flex",
  flexDirection: "column",
  gap: 12,
  marginBottom: 16,
  padding: 14,
  background: "#fff",
  border: "1px solid #e6e1d8",
  borderRadius: 14,
};
const bookingsSearchWrap = {
  position: "relative",
  display: "flex",
  alignItems: "center",
};
const bookingsSearchInput = {
  width: "100%",
  padding: "10px 36px 10px 14px",
  border: "1px solid #d5cfc4",
  borderRadius: 10,
  fontSize: 14,
  outline: "none",
  background: "#faf8f5",
};
const bookingsClearBtn = {
  position: "absolute",
  right: 10,
  width: 24,
  height: 24,
  borderRadius: "50%",
  border: "none",
  background: "#e6e1d8",
  color: "#333",
  cursor: "pointer",
  fontSize: 15,
  lineHeight: 1,
};
const tableStyle = { width: "100%", borderCollapse: "collapse", fontSize: 14 };
const thStyle = {
  textAlign: "left",
  padding: "14px 16px",
  borderBottom: "1px solid #e6e1d8",
  fontSize: 12,
  textTransform: "uppercase",
  letterSpacing: "0.06em",
  color: "#666",
  background: "#faf8f5",
};
const tdStyle = {
  padding: "14px 16px",
  borderBottom: "1px solid #f0ece4",
  verticalAlign: "middle",
};
const badgeStyle = {
  display: "inline-block",
  padding: "4px 10px",
  borderRadius: 999,
  fontSize: 12,
  fontWeight: 600,
  background: "#f1efe9",
  color: "#333",
};
const filterPillActive = {
  padding: "7px 14px",
  borderRadius: 999,
  border: "1px solid #1e1e1e",
  background: "#1e1e1e",
  color: "#fff",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
};
const filterPillInactive = {
  padding: "7px 14px",
  borderRadius: 999,
  border: "1px solid #d5cfc4",
  background: "#fff",
  color: "#555",
  fontSize: 13,
  fontWeight: 500,
  cursor: "pointer",
};
const cardOverlayBadgeBase = {
  position: "absolute",
  top: 10,
  left: 10,
  padding: "4px 10px",
  borderRadius: 999,
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: "0.04em",
};
const cardOverlayBadgeAccent = {
  ...cardOverlayBadgeBase,
  background: "#c85a32",
  color: "#fff",
};
const cardOverlayBadgeLight = {
  ...cardOverlayBadgeBase,
  background: "rgba(255,255,255,0.92)",
  color: "#1e1e1e",
};
const cardOverlayBadgeMuted = {
  ...cardOverlayBadgeBase,
  background: "rgba(30,30,30,0.8)",
  color: "#fff",
};
const cardPhotoCountBadge = {
  position: "absolute",
  bottom: 8,
  right: 8,
  padding: "3px 8px",
  borderRadius: 999,
  fontSize: 11,
  fontWeight: 600,
  background: "rgba(20,20,20,0.72)",
  color: "#fff",
};
const dropzoneStyle = {
  border: "2px dashed #d5cfc4",
  borderRadius: 12,
  padding: "20px 16px",
  textAlign: "center",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 4,
  cursor: "pointer",
  transition: "border-color 0.15s ease, background 0.15s ease",
};
const photoCoverTag = {
  position: "absolute",
  top: 6,
  left: 6,
  padding: "2px 7px",
  borderRadius: 999,
  background: "#c85a32",
  color: "#fff",
  fontSize: 10,
  fontWeight: 700,
};
const photoDeleteBtn = {
  position: "absolute",
  top: 6,
  right: 6,
  width: 22,
  height: 22,
  borderRadius: "50%",
  border: "none",
  background: "rgba(20,20,20,0.78)",
  color: "#fff",
  fontSize: 14,
  lineHeight: 1,
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};
const photoCardControls = {
  display: "flex",
  alignItems: "center",
  gap: 4,
  padding: 5,
  background: "#fff",
  borderTop: "1px solid #f0ece4",
};
const photoMiniBtn = {
  border: "1px solid #e0dad0",
  background: "#faf8f5",
  color: "#333",
  borderRadius: 6,
  padding: "3px 6px",
  fontSize: 10,
  fontWeight: 600,
  cursor: "pointer",
};
const btnPrimary = {
  padding: "10px 18px",
  background: "#1e1e1e",
  color: "#fff",
  border: "none",
  borderRadius: 999,
  cursor: "pointer",
  fontSize: 14,
  fontWeight: 500,
};
const btnSecondary = {
  padding: "10px 18px",
  background: "#fff",
  color: "#1e1e1e",
  border: "1px solid #d5cfc4",
  borderRadius: 999,
  cursor: "pointer",
  fontSize: 14,
};
const btnDanger = {
  padding: "10px 14px",
  background: "#fff",
  color: "#b91c1c",
  border: "1px solid #fecaca",
  borderRadius: 999,
  cursor: "pointer",
  fontSize: 13,
};
const btnRestore = {
  padding: "10px 14px",
  background: "#ecfdf5",
  color: "#065f46",
  border: "1px solid #a7f3d0",
  borderRadius: 999,
  cursor: "pointer",
  fontSize: 13,
  fontWeight: 600,
};
const btnSmall = {
  padding: "6px 12px",
  background: "#1e1e1e",
  color: "#fff",
  border: "none",
  borderRadius: 8,
  cursor: "pointer",
  fontSize: 12,
};
const inputStyle = {
  padding: "6px 10px",
  border: "1px solid #d5cfc4",
  borderRadius: 8,
  fontSize: 13,
};
const inputFull = {
  width: "100%",
  padding: "9px 12px",
  border: "1px solid #d5cfc4",
  borderRadius: 8,
  fontSize: 14,
  marginTop: 4,
  boxSizing: "border-box",
};
const labelStyle = {
  display: "flex",
  flexDirection: "column",
  fontSize: 12,
  fontWeight: 600,
  color: "#444",
};
const sectionDivider = {
  gridColumn: "1 / -1",
  fontSize: 11,
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: "0.09em",
  color: "#c85a32",
  borderTop: "1px solid #f0ece4",
  paddingTop: 12,
  marginTop: 4,
};
const modalBackdrop = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,0.45)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 999,
  padding: 16,
};
const modalCard = {
  background: "#fff",
  borderRadius: 16,
  padding: 24,
  width: "100%",
  maxWidth: 660,
  maxHeight: "90vh",
  overflowY: "auto",
};