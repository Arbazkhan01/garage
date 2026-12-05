import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { LazyMotion, MotionConfig } from 'motion/react';
import { DevelopmentRoleSwitcher } from './components/DevelopmentRoleSwitcher';
import { ProtectedRoute, RoleProtectedRoute } from './components/ProtectedRoute';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { StatsStrip } from './components/StatsStrip';
import { ServicesSection } from './components/ServicesSection';
import { PriceListSection } from './components/PriceListSection';
import { TeamSection } from './components/TeamSection';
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
import { MarketingOnly, MainContent, isPortalPath } from './components/portal/MarketingOnly';
import { FloatingCTAs } from './components/FloatingCTAs';
import { LegalModal } from './components/LegalModal';
import { Toast } from './components/Toast';
import { AuthService } from './services/authService';
import { Analytics } from './services/analytics';
import { RouteMeta } from './components/RouteMeta';
import { BRAND_INFO } from './data/automotiveData';
import { isPrerenderedPath } from './config/seoRoutes';

// Full platform components: loaded on demand so the home page bundle stays small
const BookingWizard = lazy(() => import('./components/BookingWizard').then(m => ({ default: m.BookingWizard })));
const ServiceTracker = lazy(() => import('./components/ServiceTracker').then(m => ({ default: m.ServiceTracker })));
const CustomerDashboard = lazy(() => import('./components/CustomerDashboard').then(m => ({ default: m.CustomerDashboard })));
const AdminDashboard = lazy(() => import('./components/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const TechnicianDashboard = lazy(() => import('./components/TechnicianDashboard').then(m => ({ default: m.TechnicianDashboard })));
const DriverDashboard = lazy(() => import('./components/DriverDashboard').then(m => ({ default: m.DriverDashboard })));
const ServicesPage = lazy(() => import('./components/ServicesPage').then(m => ({ default: m.ServicesPage })));
const AboutPage = lazy(() => import('./components/AboutPage').then(m => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./components/ContactPage').then(m => ({ default: m.ContactPage })));
const LoginPage = lazy(() => import('./components/LoginPage').then(m => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./components/RegisterPage').then(m => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('./components/ForgotPasswordPage').then(m => ({ default: m.ForgotPasswordPage })));
const SetPasswordPage = lazy(() => import('./components/SetPasswordPage').then(m => ({ default: m.SetPasswordPage })));
const TrackBookingPage = lazy(() => import('./components/TrackBookingPage').then(m => ({ default: m.TrackBookingPage })));
const ServiceDetailPage = lazy(() => import('./components/seo/ServiceDetailPage').then(m => ({ default: m.ServiceDetailPage })));
const AreaPage = lazy(() => import('./components/seo/AreaPage').then(m => ({ default: m.AreaPage })));

function PageLoader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center text-neutral-500 text-xs font-tech uppercase tracking-widest">
      Loading...
    </div>
  );
}

// Animation features for LazyMotion (layout animations included: the navbar and service grid use them).
const loadMotionFeatures = () => import('./motionFeatures').then((mod) => mod.default);

// Home page: marketing sections in display order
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
    <div className="flex-1">
      {/* Hero */}
      <Hero
        onBookClick={() => scrollToSection('booking')}
        onExploreServices={() => scrollToSection('services')}
      />

      {/* Stats */}
      <StatsStrip />

      {/* Services */}
      <ServicesSection onSelectService={onSelectService} />

      {/* Price list */}
      <PriceListSection />

      {/* About */}
      <AboutSection />

      {/* Team (hidden until TEAM_MEMBERS has people) */}
      <TeamSection />

      {/* Why Choose Us */}
      <WhyChooseUs />

      {/* Process Timeline */}
      <ProcessTimeline />

      {/* Before / after slider */}
      <BeforeAfterSlider />

      {/* Gallery */}
      <GallerySection />

      {/* Testimonials */}
      <TestimonialsSection />

      {/* Special offer */}
      <SpecialOffer onBookClick={() => scrollToSection('booking')} />

      {/* Booking form */}
      <BookingSection
        preselectedService={selectedService}
        onBookingSuccess={onBookingSuccess}
      />

      {/* Contact */}
      <ContactSection />
    </div>
  );
}

// /book-service page
function StandaloneBookingPage() {
  return (
    <div className="pt-28 pb-28">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 mb-10">
        <div className="flex items-center gap-3 mb-5">
          <span className="w-7 h-px bg-[#ff5500]" />
          <span className="eyebrow">Book online</span>
        </div>
        <h1 className="text-4xl sm:text-5xl text-white leading-[1.05] mb-4">Book a service for your car</h1>
        <p className="text-base text-neutral-400 max-w-2xl">
          Choose your car and the service you need. You see the price before you book, and we call to confirm your slot.
        </p>
      </div>
      <BookingWizard />
    </div>
  );
}

/** The whole app, without a router: main.tsx wraps it in BrowserRouter, entry-server.tsx in StaticRouter. */
export default function App() {
  const { pathname } = useLocation();
  const [selectedService, setSelectedService] = useState<string>('Periodic Service');
  const [legalModalType, setLegalModalType] = useState<'privacy' | 'terms' | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Restore the session (validates the stored JWT with the backend and loads the user's data) before routing.
  useEffect(() => {
    AuthService.initialize().finally(() => setAuthReady(true));
  }, []);

  // Google Analytics (only when an ID is set in site.config.ts, production builds only).
  useEffect(() => {
    Analytics.init();
  }, []);

  // Page view per route change. Runs after RouteMeta's effect (children first), so the new title is set.
  useEffect(() => {
    Analytics.pageView();
  }, [pathname]);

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
    setToastMessage(`Booking received! Your booking ID is ${bookingId}`);
    setTimeout(() => {
      setToastMessage(null);
    }, 6000);
  };

  // Public marketing pages render straight away as a guest (they are prerendered to static HTML at build
  // time); the navbar updates itself once the session is restored. Everything else waits for the session.
  if (!authReady && !isPrerenderedPath(pathname)) {
    return (
    <div className="min-h-screen bg-[#0b0b0c] flex items-center justify-center text-neutral-500 text-xs font-tech uppercase tracking-widest">
      Loading {BRAND_INFO.name}...
    </div>
  );
}

return (
    // reducedMotion="user": visitors whose device asks for less motion get no motion animations.
    // LazyMotion + `m.*` components: the animation engine loads as its own chunk after first paint.
    <LazyMotion features={loadMotionFeatures} strict>
    <MotionConfig reducedMotion="user">
    {/* `site` = public website (not the portals): scopes the touch-target rule in index.css */}
    <div className={`${isPortalPath(pathname) ? '' : 'site '}min-h-screen bg-[#0b0b0c] text-[#f1f3f7] flex flex-col selection:bg-[#ff5500] selection:text-white`}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#ff5500] focus:text-white focus:text-sm focus:font-bold"
      >
        Skip to main content
      </a>

      {/* Role switcher (dev builds only) */}
      <DevelopmentRoleSwitcher />

      {/* Navbar */}
      <MarketingOnly>
        <Navbar onBookClick={() => scrollToSection('booking')} />
      </MarketingOnly>

      <RouteMeta />

      <MainContent>
        <Suspense fallback={<PageLoader />}>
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
          
          {/* Role-protected portals */}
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
              <RoleProtectedRoute allowedRole={['admin', 'staff']}>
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
          <Route
            path="/driver/*"
            element={
              <RoleProtectedRoute allowedRole="driver">
                <DriverDashboard />
              </RoleProtectedRoute>
            }
          />

          <Route path="/services" element={<ServicesPage />} />
          <Route path="/services/:serviceId" element={<ServiceDetailPage />} />
          <Route path="/car-service/:areaSlug" element={<AreaPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/set-password" element={<SetPasswordPage />} />
          <Route path="/track" element={<TrackBookingPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </MainContent>

      {/* Footer */}
      <MarketingOnly>
        <Footer onOpenLegal={(type) => setLegalModalType(type)} />
      </MarketingOnly>

      {/* WhatsApp button, scroll-to-top, mobile bar */}
      <MarketingOnly>
        <FloatingCTAs onBookClick={() => scrollToSection('booking')} />
      </MarketingOnly>

      {/* Privacy / terms modal */}
      <LegalModal
        type={legalModalType}
        onClose={() => setLegalModalType(null)}
      />

      {/* Toast */}
      <Toast
        message={toastMessage}
        onClose={() => setToastMessage(null)}
      />
    </div>
    </MotionConfig>
    </LazyMotion>
  );
}
