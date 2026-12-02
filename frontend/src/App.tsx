import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { DevelopmentRoleSwitcher } from './components/DevelopmentRoleSwitcher';
import { ProtectedRoute, RoleProtectedRoute } from './components/ProtectedRoute';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { StatsStrip } from './components/StatsStrip';
import { ServicesSection } from './components/ServicesSection';
import { AboutSection } from './components/AboutSection';
import { WhyChooseUs } from './components/WhyChooseUs';
import { ProcessTimeline } from './components/ProcessTimeline';
import { GallerySection } from './components/GallerySection';
import { BeforeAfterSlider } from './components/BeforeAfterSlider';
import { TestimonialsSection } from './components/TestimonialsSection';
import { SpecialOffer } from './components/SpecialOffer';
import { BookingSection } from './components/BookingSection';
import { ContactSection } from './components/ContactSection';
import { Footer } from './components/Footer';
import { FloatingCTAs } from './components/FloatingCTAs';
import { LegalModal } from './components/LegalModal';
import { Toast } from './components/Toast';
import { AuthService } from './services/authService';

// Full platform components
import { BookingWizard } from './components/BookingWizard';
import { ServiceTracker } from './components/ServiceTracker';
import { CustomerDashboard } from './components/CustomerDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { TechnicianDashboard } from './components/TechnicianDashboard';
import { ServicesPage } from './components/ServicesPage';
import { AboutPage } from './components/AboutPage';
import { ContactPage } from './components/ContactPage';
import { LoginPage } from './components/LoginPage';
import { RegisterPage } from './components/RegisterPage';
import { ForgotPasswordPage } from './components/ForgotPasswordPage';
import { TrackBookingPage } from './components/TrackBookingPage';

// Home Page Component preserving exact marketing layout
function HomePage({
  selectedService,
  onSelectService,
  onBookingSuccess,
  scrollToSection,
}: {
  selectedService: string;
  onSelectService: (serviceName: string) => void;
  onBookingSuccess: (bookingId: string) => void;
  scrollToSection: (sectionId: string) => void;
}) {
  return (
    <main className="flex-1">
      {/* Cinematic Hero */}
      <Hero
        onBookClick={() => scrollToSection('booking')}
        onExploreServices={() => scrollToSection('services')}
      />

      {/* Animated Numbers / Stats Strip */}
      <StatsStrip />

      {/* Services Section */}
      <ServicesSection onSelectService={onSelectService} />

      {/* About Garage / Split-Screen Tech Facility */}
      <AboutSection />

      {/* Why Choose Us */}
      <WhyChooseUs />

      {/* Process Timeline */}
      <ProcessTimeline />

      {/* Before & After Interactive Draggable Slider */}
      <BeforeAfterSlider />

      {/* Our Work / Masonry Garage Gallery */}
      <GallerySection />

      {/* Testimonials Carousel */}
      <TestimonialsSection />

      {/* Special Offer Promotional Callout */}
      <SpecialOffer onBookClick={() => scrollToSection('booking')} />

      {/* Interactive Service Booking Form */}
      <BookingSection
        preselectedService={selectedService}
        onBookingSuccess={onBookingSuccess}
      />

      {/* Contact & Location Section */}
      <ContactSection />
    </main>
  );
}

// Standalone Booking Page wrapper
function StandaloneBookingPage() {
  return (
    <div className="pt-8 pb-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 mb-6 text-center">
        <span className="text-xs font-tech font-bold uppercase tracking-widest text-[#ff5500] px-3 py-1 rounded bg-[#ff5500]/10 border border-[#ff5500]/25">
          TORQX Precision Booking Engine
        </span>
        <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-white mt-2">
          Configure Your Automotive Service
        </h1>
        <p className="text-xs sm:text-sm text-neutral-400 mt-1">
          Dynamic itemized quotes, genuine OEM add-on packages, and verified technician allocation.
        </p>
      </div>
      <BookingWizard />
    </div>
  );
}

export default function App() {
  const [selectedService, setSelectedService] = useState<string>('Periodic Service');
  const [legalModalType, setLegalModalType] = useState<'privacy' | 'terms' | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Restore the session (validates the stored JWT with the backend and loads the user's data) before routing.
  useEffect(() => {
    AuthService.initialize().finally(() => setAuthReady(true));
  }, []);

  // Any service can raise a toast with showToast() / reportError() from services/apiClient.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const onToast = (e: Event) => {
      setToastMessage((e as CustomEvent<string>).detail);
      clearTimeout(timer);
      timer = setTimeout(() => setToastMessage(null), 6000);
    };
    window.addEventListener('torqx:toast', onToast);
    return () => {
      window.removeEventListener('torqx:toast', onToast);
      clearTimeout(timer);
    };
  }, []);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      const navOffset = 75;
      const elementPosition = el.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - navOffset;
      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth'
      });
    }
  };

  const handleSelectServiceFromCard = (serviceName: string) => {
    setSelectedService(serviceName);
    scrollToSection('booking');
    setToastMessage(`Selected "${serviceName}". Choose your preferred date & time.`);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  const handleBookingSuccess = (bookingId: string) => {
    setToastMessage(`Service bay booked successfully! Token #${bookingId}`);
    setTimeout(() => {
      setToastMessage(null);
    }, 6000);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0a0c10] flex items-center justify-center text-neutral-500 text-xs font-tech uppercase tracking-widest">
        Loading TORQX AUTOCARE...
      </div>
    );
  }

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-[#0a0c10] text-[#f1f3f7] flex flex-col selection:bg-[#ff5500] selection:text-white">
        {/* Development-only Floating Role Switcher Emulator */}
        <DevelopmentRoleSwitcher />

        {/* Top Sticky Transparent/Blurred Navbar */}
        <Navbar onBookClick={() => scrollToSection('booking')} />

        <div className="flex-1 pt-14">
          <Routes>
            <Route
              path="/"
              element={
                <HomePage
                  selectedService={selectedService}
                  onSelectService={handleSelectServiceFromCard}
                  onBookingSuccess={handleBookingSuccess}
                  scrollToSection={scrollToSection}
                />
              }
            />
            <Route path="/book-service" element={<StandaloneBookingPage />} />
            <Route path="/service/:bookingId" element={<ServiceTracker />} />
            
            {/* RBAC Protected Portals */}
            <Route
              path="/dashboard/*"
              element={
                <RoleProtectedRoute allowedRole="customer">
                  <CustomerDashboard />
                </RoleProtectedRoute>
              }
            />
            <Route
              path="/admin/*"
              element={
                <RoleProtectedRoute allowedRole="admin">
                  <AdminDashboard />
                </RoleProtectedRoute>
              }
            />
            <Route
              path="/technician/*"
              element={
                <RoleProtectedRoute allowedRole="technician">
                  <TechnicianDashboard />
                </RoleProtectedRoute>
              }
            />

            <Route path="/services" element={<ServicesPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/track" element={<TrackBookingPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>

        {/* Premium Dark Footer */}
        <Footer
          onOpenLegal={(type) => setLegalModalType(type)}
          onSelectService={handleSelectServiceFromCard}
        />

        {/* Floating Action Buttons (WhatsApp, Scroll-To-Top, Mobile Bar) */}
        <FloatingCTAs onBookClick={() => scrollToSection('booking')} />

        {/* Legal Information Modal */}
        <LegalModal
          type={legalModalType}
          onClose={() => setLegalModalType(null)}
        />

        {/* Toast Notification */}
        <Toast
          message={toastMessage}
          onClose={() => setToastMessage(null)}
        />
      </div>
    </BrowserRouter>
  );
}
