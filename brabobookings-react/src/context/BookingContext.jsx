import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
} from "react";
import { STAYS_DATA, calculateNights } from "../data/staysData";
import { api } from "../api";

const BookingContext = createContext(null);

const KEYS = {
  currency: "brabo_currency_v2",
  mode: "brabo_mode_v2",
  trips: "brabo_trips_v2",
  wishlist: "brabo_wishlist_v2",
  user: "brabo_user_v2",
  token: "brabo_token",
  staysCache: "brabo_stays_cache_v1",
};

const getOffsetDate = (daysFromToday) => {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  return d.toISOString().slice(0, 10);
};

export function BookingProvider({ children }) {
  const [stays, setStays] = useState(() => {
    try {
      const cached = localStorage.getItem(KEYS.staysCache);
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [staysLoading, setStaysLoading] = useState(true);
  const [apiConnected, setApiConnected] = useState(false);

  const [currency, setCurrency] = useState(
    () => localStorage.getItem(KEYS.currency) || "USD"
  );
  const [bookingMode, setBookingMode] = useState(
    () => localStorage.getItem(KEYS.mode) || "stays"
  );

  // Universal Search & Trip Parameters
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [checkIn, setCheckIn] = useState(() => getOffsetDate(1));
  const [checkOut, setCheckOut] = useState(() => getOffsetDate(5));
  const [guestsCount, setGuestsCount] = useState(2);

  // User, Saved Trips, Wishlist & Toast
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem(KEYS.user);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [savedTrips, setSavedTrips] = useState(() => {
    try {
      const raw = localStorage.getItem(KEYS.trips);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [wishlistIds, setWishlistIds] = useState(() => {
    try {
      const raw = localStorage.getItem(KEYS.wishlist);
      return raw ? JSON.parse(raw) : [1];
    } catch {
      return [];
    }
  });

  const [toastMessage, setToastMessage] = useState("");

  // 1. Fetch live stays from Express + Neon and update cache
  const refreshStays = async () => {
    try {
      const data = await api.getStays();
      if (Array.isArray(data) && data.length > 0) {
        setStays(data);
        try {
          localStorage.setItem(KEYS.staysCache, JSON.stringify(data));
        } catch {
          // Ignore storage quota errors
        }
        setApiConnected(true);
      }
    } catch {
      setApiConnected(false);
      setStays((prev) => (prev.length > 0 ? prev : STAYS_DATA));
    } finally {
      setStaysLoading(false);
    }
  };

  useEffect(() => {
    refreshStays();
  }, []);

  // 2. Sync Profile, Trips & Wishlists from Neon whenever user ID changes
  useEffect(() => {
    if (!user?.id || !localStorage.getItem(KEYS.token)) return;
    let active = true;

    Promise.all([api.getProfile(), api.getMyTrips(), api.getWishlist()])
      .then(([profileData, tripsData, wishlistData]) => {
        if (!active) return;
        if (profileData?.id) {
          setUser(profileData);
          if (profileData.preferences?.preferredCurrency) {
            setCurrency(profileData.preferences.preferredCurrency);
          }
        }
        if (Array.isArray(tripsData)) setSavedTrips(tripsData);
        if (Array.isArray(wishlistData)) setWishlistIds(wishlistData);
      })
      .catch(() => {
        // Keep local cache if backend is offline
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  // 3. Persist state to localStorage
  useEffect(() => localStorage.setItem(KEYS.currency, currency), [currency]);
  useEffect(() => localStorage.setItem(KEYS.mode, bookingMode), [bookingMode]);
  useEffect(
    () => localStorage.setItem(KEYS.trips, JSON.stringify(savedTrips)),
    [savedTrips]
  );
  useEffect(
    () => localStorage.setItem(KEYS.wishlist, JSON.stringify(wishlistIds)),
    [wishlistIds]
  );
  useEffect(() => {
    if (user) localStorage.setItem(KEYS.user, JSON.stringify(user));
    else localStorage.removeItem(KEYS.user);
  }, [user]);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(""), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const nights = useMemo(
    () => calculateNights(checkIn, checkOut),
    [checkIn, checkOut]
  );

  // ==================== AUTH & PROFILE ACTIONS ====================
  const registerUser = async ({
    name,
    email,
    password,
    whatsapp = "",
    preferences = {},
  }) => {
    const { user: newUser, token } = await api.register({
      name,
      email,
      password,
      whatsapp,
      preferences,
    });
    localStorage.setItem(KEYS.token, token);
    setUser(newUser);
    setToastMessage(`Welcome to Brabo, ${newUser.name}!`);
    return newUser;
  };

  const loginUser = async ({ email, password }) => {
    const { user: loggedInUser, token } = await api.login({ email, password });
    localStorage.setItem(KEYS.token, token);
    setUser(loggedInUser);
    setToastMessage(`Welcome back, ${loggedInUser.name}`);
    return loggedInUser;
  };

  const loginWithGoogle = async (credential, mode = "login") => {
    const { user: googleUser, token } = await api.googleLogin(credential, mode);
    localStorage.setItem(KEYS.token, token);
    setUser(googleUser);
    setToastMessage(
      mode === "signup"
        ? `Welcome to Brabo, ${googleUser.name}!`
        : `Welcome back, ${googleUser.name}`
    );
    return googleUser;
  };

  const updateProfile = async (payload) => {
    const updatedUser = await api.updateProfile(payload);
    setUser(updatedUser);
    if (updatedUser.preferences?.preferredCurrency) {
      setCurrency(updatedUser.preferences.preferredCurrency);
    }
    setToastMessage("Profile updated");
    return updatedUser;
  };

  const changePassword = async ({ currentPassword, newPassword }) => {
    await api.changePassword({ currentPassword, newPassword });
    setToastMessage("Password updated successfully");
  };

  const logoutUser = () => {
    localStorage.removeItem(KEYS.token);
    setUser(null);
    setToastMessage("Signed out");
  };

  // ==================== WISHLIST ACTIONS ====================
  const toggleWishlist = (stayId) => {
    setWishlistIds((prev) => {
      const exists = prev.includes(stayId);
      setToastMessage(
        exists ? "Removed from saved stays" : "Saved to your wishlist"
      );
      return exists ? prev.filter((id) => id !== stayId) : [...prev, stayId];
    });

    if (user && localStorage.getItem(KEYS.token)) {
      api.toggleWishlist(stayId).catch(() => {});
    }
  };

  const clearWishlist = () => {
    setWishlistIds([]);
    setToastMessage("Wishlist cleared");
    if (user && localStorage.getItem(KEYS.token)) {
      api.clearWishlist().catch(() => {});
    }
  };

  // ==================== BOOKING ACTIONS ====================
  const addConfirmedTrip = (trip) => {
    setSavedTrips((prev) => [trip, ...prev]);
    setToastMessage(`Itinerary confirmed (${trip.bookingId})`);
  };

  const createBooking = async (bookingPayload, stayObj) => {
    try {
      const res = await api.createBooking({
        ...bookingPayload,
        userId: user?.id || null,
      });

      const confirmedTrip = {
        ...bookingPayload,
        bookingId: res.bookingId,
        status: res.status === "group_hold" ? "48h Group Hold" : "Confirmed",
        holdExpiresAt: res.holdExpiresAt,
        stay: stayObj,
      };

      addConfirmedTrip(confirmedTrip);
      return confirmedTrip;
    } catch (err) {
      if (err.message && !err.message.includes("Failed to fetch")) {
        throw err;
      }

      const fallbackId = `BRB-${Math.floor(100000 + Math.random() * 900000)}`;
      const fallbackTrip = {
        ...bookingPayload,
        bookingId: fallbackId,
        status:
          bookingPayload.splitCount > 1 ? "48h Group Hold" : "Confirmed",
        stay: stayObj,
      };
      addConfirmedTrip(fallbackTrip);
      return fallbackTrip;
    }
  };

  const removeTrip = async (bookingId) => {
    if (user && localStorage.getItem(KEYS.token)) {
      try {
        await api.cancelBooking(bookingId);
      } catch {
        // Continue local removal if already cancelled or offline
      }
    }
    setSavedTrips((prev) => prev.filter((t) => t.bookingId !== bookingId));
    setToastMessage("Reservation cancelled");
  };

  const getTripById = (bookingId) =>
    savedTrips.find((t) => String(t.bookingId) === String(bookingId)) || null;

  return (
    <BookingContext.Provider
      value={{
        stays,
        refreshStays,
        staysLoading,
        apiConnected,
        currency,
        setCurrency,
        bookingMode,
        setBookingMode,
        searchQuery,
        setSearchQuery,
        activeCategory,
        setActiveCategory,
        checkIn,
        setCheckIn,
        checkOut,
        setCheckOut,
        guestsCount,
        setGuestsCount,
        nights,
        user,
        setUser,
        registerUser,
        loginUser,
        loginWithGoogle,
        updateProfile,
        changePassword,
        logoutUser,
        savedTrips,
        addConfirmedTrip,
        createBooking,
        removeTrip,
        getTripById,
        wishlistIds,
        toggleWishlist,
        clearWishlist,
        toastMessage,
        setToastMessage,
      }}
    >
      {children}
    </BookingContext.Provider>
  );
}

export function useBooking() {
  const ctx = useContext(BookingContext);
  if (!ctx) throw new Error("useBooking must be used inside BookingProvider");
  return ctx;
}