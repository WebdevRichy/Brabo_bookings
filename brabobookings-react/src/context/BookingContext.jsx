import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import { calculateNights } from "../data/staysData";

const BookingContext = createContext(null);

const KEYS = {
  currency: "brabo_currency_v2",
  mode: "brabo_mode_v2",
  trips: "brabo_trips_v2",
  wishlist: "brabo_wishlist_v2",
  user: "brabo_user_v2",
};

export function BookingProvider({ children }) {
  const [currency, setCurrency] = useState(() => localStorage.getItem(KEYS.currency) || "USD");
  const [bookingMode, setBookingMode] = useState(() => localStorage.getItem(KEYS.mode) || "stays");

  // Universal Search & Trip Parameters
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [checkIn, setCheckIn] = useState("2026-12-20");
  const [checkOut, setCheckOut] = useState("2026-12-24");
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

  useEffect(() => localStorage.setItem(KEYS.currency, currency), [currency]);
  useEffect(() => localStorage.setItem(KEYS.mode, bookingMode), [bookingMode]);
  useEffect(() => localStorage.setItem(KEYS.trips, JSON.stringify(savedTrips)), [savedTrips]);
  useEffect(() => localStorage.setItem(KEYS.wishlist, JSON.stringify(wishlistIds)), [wishlistIds]);
  useEffect(() => {
    if (user) localStorage.setItem(KEYS.user, JSON.stringify(user));
    else localStorage.removeItem(KEYS.user);
  }, [user]);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(""), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const nights = useMemo(() => calculateNights(checkIn, checkOut), [checkIn, checkOut]);

  const toggleWishlist = (stayId) => {
    setWishlistIds((prev) => {
      const exists = prev.includes(stayId);
      setToastMessage(exists ? "Removed from saved stays" : "Saved to your wishlist");
      return exists ? prev.filter((id) => id !== stayId) : [...prev, stayId];
    });
  };

  const addConfirmedTrip = (trip) => {
    setSavedTrips((prev) => [trip, ...prev]);
    setToastMessage(`Itinerary confirmed (${trip.bookingId})`);
  };

  const removeTrip = (bookingId) => {
    setSavedTrips((prev) => prev.filter((t) => t.bookingId !== bookingId));
    setToastMessage("Itinerary removed");
  };

  return (
    <BookingContext.Provider
      value={{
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
        savedTrips,
        addConfirmedTrip,
        removeTrip,
        wishlistIds,
        toggleWishlist,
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