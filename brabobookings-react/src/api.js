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
  getBookedDates: (stayId) => request(`/stays/${stayId}/booked-dates`),
  getUnavailableStayIds: (checkIn, checkOut) => {
    const qs = new URLSearchParams({ checkIn, checkOut }).toString();
    return request(`/stays/unavailable?${qs}`);
  },
  validatePromoCode: (payload) =>
    request("/promo-codes/validate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  register: (payload) =>
    request("/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload) =>
    request("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  googleLogin: (credential, mode = "login") =>
    request("/auth/google", {
      method: "POST",
      body: JSON.stringify({ credential, mode }),
    }),
  getProfile: () => request("/me"),
  updateProfile: (payload) =>
    request("/me", { method: "PATCH", body: JSON.stringify(payload) }),
  changePassword: (payload) =>
    request("/me/password", { method: "PATCH", body: JSON.stringify(payload) }),
  getMyReviews: () => request("/me/reviews"),
  deleteReview: (stayId, reviewId) =>
    request(`/stays/${stayId}/reviews/${reviewId}`, { method: "DELETE" }),
  createBooking: (payload) =>
    request("/bookings", { method: "POST", body: JSON.stringify(payload) }),
  getBooking: (id) => request(`/bookings/${id}`),
  paySplitShare: (bookingId, splitId, payload) =>
    request(`/bookings/${bookingId}/splits/${splitId}/pay`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getMyTrips: () => request("/my-trips"),
  cancelBooking: (bookingId) =>
    request(`/bookings/${bookingId}/cancel`, { method: "PATCH" }),
  getWishlist: () => request("/wishlists"),
  toggleWishlist: (stayId) =>
    request("/wishlists/toggle", {
      method: "POST",
      body: JSON.stringify({ stayId }),
    }),
  clearWishlist: () => request("/wishlists", { method: "DELETE" }),
};