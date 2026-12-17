import React from "react";
import { Routes, Route } from "react-router-dom";
import { BookingProvider, useBooking } from "./context/BookingContext";
import ScrollToTop from "./components/ScrollToTop";
import Navbar from "./components/Navbar";
import MobileBottomNav from "./components/MobileBottomNav";
import Footer from "./components/Footer";
import HomePage from "./pages/HomePage";
import ExplorePage from "./pages/ExplorePage";
import StayDetailPage from "./pages/StayDetailPage";
import CheckoutPage from "./pages/CheckoutPage";
import TripsPage from "./pages/TripsPage";
import AuthPage from "./pages/AuthPage";

function AppShell() {
  const { toastMessage } = useBooking();

  return (
    <div className="brabo-app">
      <ScrollToTop />
      <Navbar />

      <main className="app-main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/stay/:slug" element={<StayDetailPage />} />
          <Route path="/checkout/:slug" element={<CheckoutPage />} />
          <Route path="/trips" element={<TripsPage />} />
          <Route path="/auth" element={<AuthPage />} />
        </Routes>
      </main>

      <Footer />
      <MobileBottomNav />
      {toastMessage && <div className="toast">{toastMessage}</div>}
    </div>
  );
}

export default function App() {
  return (
    <BookingProvider>
      <AppShell />
    </BookingProvider>
  );
}