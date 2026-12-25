const API_BASE =
  import.meta.env.VITE_API_URL ||
  `http://${window.location.hostname}:5050/api`;

async function request(path, options = {}) {
  const token = localStorage.getItem("brabo_token");
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    ...options,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "API request failed");
  }
  return data;
}

export const api = {
  getStays: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/stays${qs ? `?${qs}` : ""}`);
  },
  getStayBySlug: (slug) => request(`/stays/${slug}`),
  register: (payload) =>
    request("/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload) =>
    request("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  createBooking: (payload) =>
    request("/bookings", { method: "POST", body: JSON.stringify(payload) }),
  getBooking: (id) => request(`/bookings/${id}`),
  paySplitShare: (bookingId, splitId, payload) =>
    request(`/bookings/${bookingId}/splits/${splitId}/pay`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  googleLogin: (credential, mode = "login") =>
    request("/auth/google", {
      method: "POST",
      body: JSON.stringify({ credential, mode }),
    }),
  getBookedDates: (stayId) => request(`/stays/${stayId}/booked-dates`),
  getMyTrips: () => request("/my-trips"),
  getWishlist: () => request("/wishlists"),
  toggleWishlist: (stayId) =>
    request("/wishlists/toggle", {
      method: "POST",
      body: JSON.stringify({ stayId }),
    }),
  clearWishlist: () => request("/wishlists", { method: "DELETE" }),
  getBookedDates: (stayId) => request(`/stays/${stayId}/booked-dates`),
  cancelBooking: (bookingId) =>
    request(`/bookings/${bookingId}/cancel`, { method: "PATCH" }),
};