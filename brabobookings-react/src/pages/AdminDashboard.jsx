import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useBooking } from "../context/BookingContext";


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
  specs: "",
  description: "",
};

export default function AdminDashboard() {
  const { user, setToastMessage, refreshStays } = useBooking();

  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState({
    totalRevenueUSD: 0,
    totalBookings: 0,
    totalStays: 0,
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
        fetch(`${API_BASE}/api/stays`).then((r) => r.json()),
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

  // Guard: Non-admins see an Access Denied screen
  if (!user || user.role !== "admin") {
    return (
      <div style={{ maxWidth: 520, margin: "120px auto", padding: "32px", textAlign: "center", background: "#fff", border: "1px solid #e6e1d8", borderRadius: 16 }}>
        <h2 style={{ marginBottom: 10 }}>Admin Access Required</h2>
        <p style={{ color: "#666", marginBottom: 24 }}>
          You must be signed in with an administrator account to view this dashboard.
        </p>
        <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
          <Link to="/auth" style={{ padding: "10px 20px", background: "#1e1e1e", color: "#fff", borderRadius: 999, textDecoration: "none", fontSize: 14 }}>
            Sign In
          </Link>
          <Link to="/" style={{ padding: "10px 20px", border: "1px solid #d5cfc4", color: "#1e1e1e", borderRadius: 999, textDecoration: "none", fontSize: 14 }}>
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
      await adminFetch(`/api/admin/bookings/${bookingId}`, {
        method: "PATCH",
        body: JSON.stringify(edit),
      });
      setToastMessage(`Booking ${bookingId} updated`);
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
      specs: stay.specs || "",
      description: stay.description || "",
    });
    setShowStayModal(true);
  };

  const handleSaveStay = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingStayId) {
        await adminFetch(`/api/admin/stays/${editingStayId}`, {
          method: "PUT",
          body: JSON.stringify(stayForm),
        });
        setToastMessage("Stay updated");
      } else {
        await adminFetch("/api/admin/stays", {
          method: "POST",
          body: JSON.stringify(stayForm),
        });
        setToastMessage("New stay published");
      }
      setShowStayModal(false);
      loadAllData();refreshStays();
    } catch (err) {
      setToastMessage(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStay = async (stay) => {
    if (!window.confirm(`Delete "${stay.title}"? This cannot be undone.`)) return;
    try {
      await adminFetch(`/api/admin/stays/${stay.id}`, { method: "DELETE" });
      setToastMessage(`Deleted ${stay.title}`);
      loadAllData();refreshStays();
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
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 16, marginBottom: 28 }}>
        <div>
          <p style={{ fontSize: 12, letterSpacing: "0.14em", textTransform: "uppercase", color: "#c85a32", margin: 0 }}>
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
      <div style={{ display: "flex", gap: 8, borderBottom: "1px solid #e6e1d8", marginBottom: 28, overflowX: "auto" }}>
        {[
          { id: "overview", label: "Overview" },
          { id: "bookings", label: `Bookings (${bookings.length})` },
          { id: "stays", label: `Stays (${stays.length})` },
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
              borderBottom: activeTab === tab.id ? "2px solid #c85a32" : "2px solid transparent",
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
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16, marginBottom: 32 }}>
                <div style={statCard}>
                  <span style={statLabel}>Gross Booking Revenue</span>
                  <strong style={statValue}>${stats.totalRevenueUSD.toLocaleString()}</strong>
                </div>
                <div style={statCard}>
                  <span style={statLabel}>Total Reservations</span>
                  <strong style={statValue}>{stats.totalBookings}</strong>
                </div>
                <div style={statCard}>
                  <span style={statLabel}>Curated Stays</span>
                  <strong style={statValue}>{stats.totalStays}</strong>
                </div>
                <div style={statCard}>
                  <span style={statLabel}>Registered Accounts</span>
                  <strong style={statValue}>{stats.totalUsers}</strong>
                </div>
              </div>

              <h3 style={{ marginBottom: 14 }}>Recent Reservations</h3>
              <div style={{ overflowX: "auto", background: "#fff", border: "1px solid #e6e1d8", borderRadius: 14 }}>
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
                        <td style={tdStyle}><strong>{b.id}</strong></td>
                        <td style={tdStyle}>{b.guest_name}</td>
                        <td style={tdStyle}>{b.stay_title || `Stay #${b.stay_id}`}</td>
                        <td style={tdStyle}>{String(b.check_in).slice(0, 10)} → {String(b.check_out).slice(0, 10)}</td>
                        <td style={tdStyle}>${Number(b.total_usd).toLocaleString()}</td>
                        <td style={tdStyle}><span style={badgeStyle}>{b.status}</span></td>
                      </tr>
                    ))}
                    {bookings.length === 0 && (
                      <tr><td colSpan={6} style={{ ...tdStyle, textAlign: "center", color: "#777" }}>No bookings yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== TAB 2: BOOKINGS ==================== */}
          {activeTab === "bookings" && (
            <div style={{ overflowX: "auto", background: "#fff", border: "1px solid #e6e1d8", borderRadius: 14 }}>
              <table style={tableStyle}>
                <thead>
                  <tr>
                    <th style={thStyle}>Booking Ref</th>
                    <th style={thStyle}>Guest & Contact</th>
                    <th style={thStyle}>Property & Dates</th>
                    <th style={thStyle}>Total</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Hotel Conf. Code</th>
                    <th style={thStyle}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((b) => {
                    const edit = bookingEdits[b.id] || { status: b.status, hotelConfirmationCode: b.hotel_confirmation_code || "" };
                    return (
                      <tr key={b.id}>
                        <td style={tdStyle}><strong>{b.id}</strong></td>
                        <td style={tdStyle}>
                          <div>{b.guest_name}</div>
                          <small style={{ color: "#666" }}>{b.guest_email}</small>
                          {b.guest_whatsapp && <div><small style={{ color: "#666" }}>WA: {b.guest_whatsapp}</small></div>}
                        </td>
                        <td style={tdStyle}>
                          <div>{b.stay_title || `Stay #${b.stay_id}`}</div>
                          <small style={{ color: "#666" }}>
                            {String(b.check_in).slice(0, 10)} → {String(b.check_out).slice(0, 10)} ({b.nights}n)
                          </small>
                        </td>
                        <td style={tdStyle}>${Number(b.total_usd).toLocaleString()}</td>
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
                                [b.id]: { ...edit, hotelConfirmationCode: e.target.value },
                              }))
                            }
                            style={{ ...inputStyle, width: 130 }}
                          />
                        </td>
                        <td style={tdStyle}>
                          <button onClick={() => handleSaveBooking(b.id)} style={btnSmall}>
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
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))", gap: 18 }}>
              {stays.map((stay) => (
                <div key={stay.id} style={{ background: "#fff", border: "1px solid #e6e1d8", borderRadius: 14, overflow: "hidden", display: "flex", flexDirection: "column" }}>
                  <img
                    src={stay.image}
                    alt={stay.title}
                    style={{ width: "100%", height: 165, objectFit: "cover", background: "#f2eee8" }}
                  />
                  <div style={{ padding: 16, flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 12 }}>
                    <div>
                      <small style={{ color: "#c85a32", fontWeight: 600 }}>{stay.category} · {stay.location}</small>
                      <h4 style={{ margin: "4px 0 6px" }}>{stay.title}</h4>
                      <div style={{ fontSize: 14, color: "#444" }}>
                        <strong>${stay.priceUSD}/night</strong> · {stay.maxGuests} guests · {stay.bedrooms} bd
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button onClick={() => openEditStay(stay)} style={{ ...btnSecondary, flex: 1, padding: "8px 12px" }}>
                        Edit
                      </button>
                      <button onClick={() => handleDeleteStay(stay)} style={{ ...btnDanger, padding: "8px 12px" }}>
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ==================== TAB 4: USERS ==================== */}
          {activeTab === "users" && (
            <div style={{ overflowX: "auto", background: "#fff", border: "1px solid #e6e1d8", borderRadius: 14 }}>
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
                      <td style={tdStyle}><strong>{u.name}</strong></td>
                      <td style={tdStyle}>{u.email}</td>
                      <td style={tdStyle}>
                        <span style={{ ...badgeStyle, background: u.role === "admin" ? "#fce8e1" : "#f1efe9", color: u.role === "admin" ? "#c85a32" : "#555" }}>
                          {u.role}
                        </span>
                      </td>
                      <td style={tdStyle}>
                        {u.id === user.id ? (
                          <small style={{ color: "#888" }}>Current account</small>
                        ) : (
                          <button onClick={() => handleToggleRole(u)} style={btnSmall}>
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
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
              <h3 style={{ margin: 0 }}>{editingStayId ? "Edit Stay" : "Add New Stay"}</h3>
              <button onClick={() => setShowStayModal(false)} style={{ background: "none", border: "none", fontSize: 22, cursor: "pointer" }}>
                ×
              </button>
            </div>
            <form onSubmit={handleSaveStay} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <label style={labelStyle}>
                Title *
                <input required value={stayForm.title} onChange={(e) => setStayForm({ ...stayForm, title: e.target.value })} style={inputFull} />
              </label>
              <label style={labelStyle}>
                Location (Display) *
                <input required placeholder="e.g. Oia, Santorini, Greece" value={stayForm.location} onChange={(e) => setStayForm({ ...stayForm, location: e.target.value })} style={inputFull} />
              </label>
              <label style={labelStyle}>
                City
                <input value={stayForm.city} onChange={(e) => setStayForm({ ...stayForm, city: e.target.value })} style={inputFull} />
              </label>
              <label style={labelStyle}>
                Country
                <input value={stayForm.country} onChange={(e) => setStayForm({ ...stayForm, country: e.target.value })} style={inputFull} />
              </label>
              <label style={labelStyle}>
                Category
                <select value={stayForm.category} onChange={(e) => setStayForm({ ...stayForm, category: e.target.value })} style={inputFull}>
                  <option value="Coastal">Coastal</option>
                  <option value="Mediterranean">Mediterranean</option>
                  <option value="Urban">Urban</option>
                  <option value="Heritage">Heritage</option>
                </select>
              </label>
              <label style={labelStyle}>
                Nightly Price (USD) *
                <input required type="number" value={stayForm.priceUSD} onChange={(e) => setStayForm({ ...stayForm, priceUSD: e.target.value })} style={inputFull} />
              </label>
              <label style={labelStyle}>
                Max Guests
                <input type="number" value={stayForm.maxGuests} onChange={(e) => setStayForm({ ...stayForm, maxGuests: e.target.value })} style={inputFull} />
              </label>
              <label style={labelStyle}>
                Bedrooms
                <input type="number" value={stayForm.bedrooms} onChange={(e) => setStayForm({ ...stayForm, bedrooms: e.target.value })} style={inputFull} />
              </label>
              <label style={{ ...labelStyle, gridColumn: "1 / -1" }}>
                Cover Image URL
                <input placeholder="https://..." value={stayForm.image} onChange={(e) => setStayForm({ ...stayForm, image: e.target.value })} style={inputFull} />
              </label>
              <label style={{ ...labelStyle, gridColumn: "1 / -1" }}>
                Specs Line
                <input placeholder="Up to 4 Guests · Infinity Pool · Private Butler" value={stayForm.specs} onChange={(e) => setStayForm({ ...stayForm, specs: e.target.value })} style={inputFull} />
              </label>
              <label style={{ ...labelStyle, gridColumn: "1 / -1" }}>
                Description
                <textarea rows={3} value={stayForm.description} onChange={(e) => setStayForm({ ...stayForm, description: e.target.value })} style={inputFull} />
              </label>
              <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
                <button type="button" onClick={() => setShowStayModal(false)} style={btnSecondary}>
                  Cancel
                </button>
                <button type="submit" disabled={saving} style={btnPrimary}>
                  {saving ? "Saving..." : editingStayId ? "Save Changes" : "Publish Stay"}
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
const statCard = { background: "#fff", border: "1px solid #e6e1d8", borderRadius: 14, padding: 20, display: "flex", flexDirection: "column", gap: 6 };
const statLabel = { fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", color: "#777" };
const statValue = { fontSize: 28, color: "#1e1e1e" };
const tableStyle = { width: "100%", borderCollapse: "collapse", fontSize: 14 };
const thStyle = { textAlign: "left", padding: "14px 16px", borderBottom: "1px solid #e6e1d8", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.06em", color: "#666", background: "#faf8f5" };
const tdStyle = { padding: "14px 16px", borderBottom: "1px solid #f0ece4", verticalAlign: "middle" };
const badgeStyle = { display: "inline-block", padding: "4px 10px", borderRadius: 999, fontSize: 12, fontWeight: 600, background: "#f1efe9", color: "#333" };
const btnPrimary = { padding: "10px 18px", background: "#1e1e1e", color: "#fff", border: "none", borderRadius: 999, cursor: "pointer", fontSize: 14, fontWeight: 500 };
const btnSecondary = { padding: "10px 18px", background: "#fff", color: "#1e1e1e", border: "1px solid #d5cfc4", borderRadius: 999, cursor: "pointer", fontSize: 14 };
const btnDanger = { padding: "10px 14px", background: "#fff", color: "#b91c1c", border: "1px solid #fecaca", borderRadius: 999, cursor: "pointer", fontSize: 13 };
const btnSmall = { padding: "6px 12px", background: "#1e1e1e", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 12 };
const inputStyle = { padding: "6px 10px", border: "1px solid #d5cfc4", borderRadius: 8, fontSize: 13 };
const inputFull = { width: "100%", padding: "9px 12px", border: "1px solid #d5cfc4", borderRadius: 8, fontSize: 14, marginTop: 4, boxSizing: "border-box" };
const labelStyle = { display: "flex", flexDirection: "column", fontSize: 12, fontWeight: 600, color: "#444" };
const modalBackdrop = { position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 999, padding: 16 };
const modalCard = { background: "#fff", borderRadius: 16, padding: 24, width: "100%", maxWidth: 620, maxHeight: "90vh", overflowY: "auto" };