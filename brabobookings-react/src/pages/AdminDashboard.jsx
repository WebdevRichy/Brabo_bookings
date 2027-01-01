import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useBooking } from "../context/BookingContext";
import { buildAdminGuestWhatsAppUrl } from "../utils/whatsapp";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5050")
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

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
  image: "",
  gallery2: "",
  gallery3: "",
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

  // Booking inline edits: { [bookingId]: { status, hotelConfirmationCode } }
  const [bookingEdits, setBookingEdits] = useState({});

  // Stay modal state
  const [showStayModal, setShowStayModal] = useState(false);
  const [editingStayId, setEditingStayId] = useState(null);
  const [stayForm, setStayForm] = useState(EMPTY_STAY);
  const [saving, setSaving] = useState(false);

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
      const [statsData, bookingsData, staysData, usersData] = await Promise.all([
        adminFetch("/api/admin/stats"),
        adminFetch("/api/admin/bookings"),
        adminFetch("/api/admin/stays"),
        adminFetch("/api/admin/users"),
      ]);
      setStats(statsData);
      setBookings(Array.isArray(bookingsData) ? bookingsData : []);
      setStays(Array.isArray(staysData) ? staysData : []);
      setUsers(Array.isArray(usersData) ? usersData : []);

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

  // Guard: Non-admins see an Access Denied screen
  if (!user || user.role !== "admin") {
    return (
      <div
        style={{
          maxWidth: 520,
          margin: "120px auto",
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

  // ==================== STAY HANDLERS ====================
  const openCreateStay = () => {
    setEditingStayId(null);
    setStayForm(EMPTY_STAY);
    setShowStayModal(true);
  };

  const openEditStay = (stay) => {
    const extraPhotos = (stay.gallery || []).filter(
      (url) => url && url !== stay.image
    );

    setEditingStayId(stay.id);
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
      image: stay.image || "",
      gallery2: extraPhotos[0] || "",
      gallery3: extraPhotos[1] || "",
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
    setSaving(true);
    try {
      const coverUrl = (stayForm.image || "").trim();
      const extraUrls = [stayForm.gallery2, stayForm.gallery3]
        .map((url) => (url || "").trim())
        .filter(Boolean);

      // Keep cover photo first and remove empty/duplicate URLs
      const gallery = Array.from(
        new Set([coverUrl, ...extraUrls].filter(Boolean))
      );

      const amenities = (stayForm.amenitiesText || "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

      const parsedLat = Number(stayForm.lat);
      const parsedLng = Number(stayForm.lng);

      const { gallery2, gallery3, amenitiesText, ...restForm } = stayForm;
      const payload = {
        ...restForm,
        image: coverUrl,
        gallery,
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
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "100px 20px 80px" }}>
      {/* Header */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          marginBottom: 28,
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
          <button onClick={loadAllData} style={btnSecondary}>
            Refresh
          </button>
          <button onClick={openCreateStay} style={btnPrimary}>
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
          marginBottom: 28,
          overflowX: "auto",
        }}
      >
        {[
          { id: "overview", label: "Overview" },
          { id: "bookings", label: `Bookings (${bookings.length})` },
          { id: "stays", label: `Stays (${activeStays.length})` },
          { id: "users", label: `Users (${users.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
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
                  {bookings.map((b) => {
                    const edit = bookingEdits[b.id] || {
                      status: b.status,
                      hotelConfirmationCode: b.hotel_confirmation_code || "",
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
                          <small style={{ color: "#666" }}>{b.guest_email}</small>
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
                            onClick={() => handleSaveBooking(b.id)}
                            style={btnSmall}
                          >
                            Save
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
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
                    gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))",
                    gap: 18,
                  }}
                >
                  {visibleStays.map((stay) => {
                    const isArchived = stay.isActive === false;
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
                            <small style={{ color: "#c85a32", fontWeight: 600 }}>
                              {stay.category} · {stay.location}
                            </small>
                            <h4 style={{ margin: "4px 0 6px" }}>{stay.title}</h4>
                            <div style={{ fontSize: 14, color: "#444" }}>
                              <strong>${stay.priceUSD}/night</strong> ·{" "}
                              {stay.maxGuests} guests · {stay.bedrooms} bd
                            </div>
                          </div>
                          <div style={{ display: "flex", gap: 8 }}>
                            <button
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
                                onClick={() => handleRestoreStay(stay)}
                                style={{ ...btnRestore, padding: "8px 14px" }}
                              >
                                Restore
                              </button>
                            ) : (
                              <button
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

          {/* ==================== TAB 4: USERS ==================== */}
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
                          <small style={{ color: "#888" }}>Current account</small>
                        ) : (
                          <button
                            onClick={() => handleToggleRole(u)}
                            style={btnSmall}
                          >
                            {u.role === "admin" ? "Remove Admin" : "Make Admin"}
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
              style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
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

              {/* COVER + 2 GALLERY PHOTOS */}
              <div style={sectionDivider}>Photos (Cover + 2 Gallery)</div>
              <label style={{ ...labelStyle, gridColumn: "1 / -1" }}>
                Cover Image URL (Photo 1)
                <input
                  placeholder="https://images.unsplash.com/..."
                  value={stayForm.image}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, image: e.target.value })
                  }
                  style={inputFull}
                />
              </label>
              <label style={{ ...labelStyle, gridColumn: "1 / -1" }}>
                Gallery Photo 2 URL
                <input
                  placeholder="https://images.unsplash.com/..."
                  value={stayForm.gallery2}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, gallery2: e.target.value })
                  }
                  style={inputFull}
                />
              </label>
              <label style={{ ...labelStyle, gridColumn: "1 / -1" }}>
                Gallery Photo 3 URL
                <input
                  placeholder="https://images.unsplash.com/..."
                  value={stayForm.gallery3}
                  onChange={(e) =>
                    setStayForm({ ...stayForm, gallery3: e.target.value })
                  }
                  style={inputFull}
                />
              </label>

              {/* LIVE 3-PHOTO PREVIEW STRIP */}
              <div
                style={{
                  gridColumn: "1 / -1",
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  gap: 8,
                }}
              >
                {[stayForm.image, stayForm.gallery2, stayForm.gallery3].map(
                  (url, idx) =>
                    url?.trim() ? (
                      <img
                        key={idx}
                        src={url.trim()}
                        alt={`Preview ${idx + 1}`}
                        style={{
                          width: "100%",
                          height: 72,
                          objectFit: "cover",
                          borderRadius: 8,
                          border:
                            idx === 0
                              ? "2px solid #c85a32"
                              : "1px solid #e6e1d8",
                          background: "#f2eee8",
                        }}
                      />
                    ) : (
                      <div
                        key={idx}
                        style={{
                          height: 72,
                          borderRadius: 8,
                          border: "1px dashed #d5cfc4",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 11,
                          color: "#888",
                          background: "#faf8f5",
                        }}
                      >
                        {idx === 0 ? "Cover" : `Photo ${idx + 1}`}
                      </div>
                    )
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
              <div style={sectionDivider}>Neighborhood &amp; Map Coordinates</div>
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
                <button type="submit" disabled={saving} style={btnPrimary}>
                  {saving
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
    </div>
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
  maxWidth: 640,
  maxHeight: "90vh",
  overflowY: "auto",
};