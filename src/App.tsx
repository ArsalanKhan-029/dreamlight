import { useEffect } from "react";
import { BrowserRouter, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { SettingsProvider } from "./context/SettingsContext";
import { ToastProvider } from "./context/ToastContext";
import { BookingProvider } from "./context/BookingContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ContactWidget from "./components/ContactWidget";
import FloatingVideo from "./components/FloatingVideo";
import BookingModal from "./components/booking/BookingModal";
import InstallAppBanner from "./components/InstallAppBanner";
import Home from "./pages/Home";
import GalleryPage from "./pages/GalleryPage";
import { TermsPage, PrivacyPage } from "./pages/LegalPages";
import NotFound from "./pages/NotFound";
import AdminGate from "./admin/AdminGate";

/** Keeps scroll at the top on route change; honours #hash navigation. */
function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.querySelector(hash);
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

function PublicLayout() {
  return (
    <>
      <Navbar />
      <main>
        <Outlet />
      </main>
      <Footer />
      <ContactWidget />
      <FloatingVideo />
      <BookingModal />
      <InstallAppBanner />
    </>
  );
}

export default function App() {
  return (
    <SettingsProvider>
      <ToastProvider>
        <BookingProvider>
          <BrowserRouter>
            <ScrollManager />
            <Routes>
              <Route element={<PublicLayout />}>
                <Route path="/" element={<Home />} />
                <Route path="/gallery" element={<GalleryPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="*" element={<NotFound />} />
              </Route>
              <Route path="/admin" element={<AdminGate />} />
            </Routes>
          </BrowserRouter>
        </BookingProvider>
      </ToastProvider>
    </SettingsProvider>
  );
}
