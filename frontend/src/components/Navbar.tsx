import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Phone, Menu, X, ShieldCheck, ChevronRight, Gauge, Activity, User, Shield, Wrench, LogIn, LogOut } from 'lucide-react';
import { BRAND_INFO } from '../data/automotiveData';
import { AuthService } from '../services/authService';

interface NavbarProps {
  onBookClick?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onBookClick }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMobileMenuOpen(false);
      document.getElementById('mobile-menu-toggle-btn')?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);
  const [currentUser, setCurrentUser] = useState(AuthService.getCurrentUser());

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const unsub = AuthService.subscribe((u) => setCurrentUser(u));
    return unsub;
  }, []);

  const handleNavigation = (pathOrHash: string) => {
    setMobileMenuOpen(false);
    if (pathOrHash.startsWith('#')) {
      if (location.pathname !== '/') {
        navigate('/' + pathOrHash);
        setTimeout(() => {
          const el = document.querySelector(pathOrHash);
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 150);
      } else {
        const el = document.querySelector(pathOrHash);
        if (el) {
          const navOffset = 80;
          const elementPosition = el.getBoundingClientRect().top;
          const offsetPosition = elementPosition + window.pageYOffset - navOffset;
          window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
        }
      }
    } else if (pathOrHash === '/login' && !['/', '/login', '/register', '/forgot-password'].includes(location.pathname)) {
      // Come back to this page (e.g. a service tracker link) after signing in.
      navigate('/login', { state: { from: location } });
    } else {
      navigate(pathOrHash);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleLogout = () => {
    setMobileMenuOpen(false);
    AuthService.logout();
    navigate('/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navLinks = [
    { label: 'Home', target: '#hero' },
    { label: 'Services', target: '/services' },
    { label: 'Live Tracker', target: '/track' },
    { label: 'About', target: '/about' },
    { label: 'Reviews', target: '#reviews' },
    { label: 'Contact', target: '/contact' },
  ];

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          isScrolled
            ? 'bg-[#09090a]/95 backdrop-blur-md border-b border-white/10 shadow-2xl shadow-black/60 py-3'
            : 'bg-gradient-to-b from-[#09090a]/95 via-[#09090a]/60 to-transparent py-4'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          {/* Logo */}
          <button
            onClick={() => handleNavigation('/')}
            className="flex items-center gap-3 group focus:outline-none text-left shrink-0"
            id="brand-logo"
          >
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#1f1f1f] to-[#0d0d0d] border border-white/10 flex items-center justify-center relative overflow-hidden group-hover:border-[#ff5500]/60 transition-colors shadow-lg shadow-black/40">
              <div className="absolute inset-0 bg-[#ff5500]/10 opacity-0 group-hover:opacity-100 transition-opacity" />
              <Gauge className="w-5 h-5 text-[#ff5500] transform group-hover:rotate-12 transition-transform duration-300" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="font-display font-extrabold text-xl tracking-wider text-white">
                  {BRAND_INFO.logoMain}
                </span>
                <span className="text-[10px] font-tech font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-[#ff5500]/15 text-[#ff5500] border border-[#ff5500]/30">
                  {BRAND_INFO.logoBadge}
                </span>
              </div>
              <span className="text-[10px] uppercase font-tech tracking-[0.2em] text-neutral-400 -mt-1 group-hover:text-neutral-200 transition-colors">
                {BRAND_INFO.city}
              </span>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden xl:flex items-center gap-0.5 xl:gap-1 bg-[#141416]/80 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 shadow-inner">
            {navLinks.map((link) => {
              const isActive =
                link.target.startsWith('#')
                  ? location.pathname === '/' && location.hash === link.target
                  : location.pathname === link.target;

              return (
                <button
                  key={link.label}
                  onClick={() => handleNavigation(link.target)}
                  className={`relative px-2.5 xl:px-3.5 py-1.5 text-xs font-semibold tracking-wider transition-colors rounded-full uppercase font-tech whitespace-nowrap ${
                    isActive ? 'text-white' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="activeNavIndicator"
                      className="absolute inset-0 bg-white/10 rounded-full border border-white/15"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}
                  <span className="relative z-10">{link.label}</span>
                </button>
              );
            })}

            {currentUser?.role === 'customer' && (
              <button
                onClick={() => handleNavigation('/dashboard')}
                className={`px-2.5 xl:px-3 py-1.5 text-xs font-semibold tracking-wider rounded-full uppercase font-tech transition-colors whitespace-nowrap ${
                  location.pathname.startsWith('/dashboard')
                    ? 'bg-[#ff5500]/20 text-[#ff5500] font-bold border border-[#ff5500]/30'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                My Garage
              </button>
            )}

            {currentUser?.role === 'technician' && (
              <button
                onClick={() => handleNavigation('/technician')}
                className={`px-2.5 xl:px-3 py-1.5 text-xs font-semibold tracking-wider rounded-full uppercase font-tech transition-colors whitespace-nowrap ${
                  location.pathname.startsWith('/technician')
                    ? 'bg-cyan-500/20 text-cyan-400 font-bold border border-cyan-500/30'
                    : 'text-cyan-400/80 hover:text-cyan-300'
                }`}
              >
                Tech Bay
              </button>
            )}

            {currentUser?.role === 'driver' && (
              <button
                onClick={() => handleNavigation('/driver')}
                className="px-2.5 xl:px-3 py-1.5 text-xs font-semibold tracking-wider rounded-full uppercase font-tech transition-colors whitespace-nowrap text-violet-300 hover:text-violet-200"
              >
                My Trips
              </button>
            )}

            {(currentUser?.role === 'admin' || currentUser?.role === 'staff') && (
              <button
                onClick={() => handleNavigation('/admin')}
                className={`px-2.5 xl:px-3 py-1.5 text-xs font-semibold tracking-wider rounded-full uppercase font-tech transition-colors whitespace-nowrap ${
                  location.pathname === '/admin'
                    ? 'bg-amber-500/20 text-amber-400 font-bold border border-amber-500/30'
                    : 'text-amber-400/80 hover:text-amber-300'
                }`}
              >
                Admin Bay
              </button>
            )}
          </nav>

          {/* Right CTA */}
          <div className="hidden sm:flex items-center gap-2 xl:gap-3 shrink-0 ml-auto xl:ml-0">
            <a
              href={`tel:${BRAND_INFO.phoneRaw}`}
              className="hidden 2xl:flex items-center gap-2 text-xs font-tech text-neutral-300 hover:text-white transition-colors py-1.5 px-3 rounded-lg border border-white/5 bg-white/5 whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5 text-[#ff5500]" />
              <span>{BRAND_INFO.phoneDisplay}</span>
            </a>

            {currentUser ? (
              <button
                onClick={handleLogout}
                title={`Signed in as ${currentUser.name} (${currentUser.role})`}
                className="flex items-center gap-2 text-xs font-tech font-bold uppercase tracking-wider text-neutral-300 hover:text-white py-2.5 px-3 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 transition-colors whitespace-nowrap"
                aria-label="Logout"
                id="nav-logout-btn"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden 2xl:inline">Logout</span>
              </button>
            ) : (
              <button
                onClick={() => handleNavigation('/login')}
                className="flex items-center gap-2 text-xs font-tech font-bold uppercase tracking-wider text-white py-2.5 px-3.5 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 transition-colors whitespace-nowrap"
                id="nav-login-btn"
              >
                <LogIn className="w-3.5 h-3.5 text-[#ff5500]" />
                <span>Login</span>
              </button>
            )}

            <button
              onClick={() => {
                if (onBookClick && location.pathname === '/') {
                  onBookClick();
                } else {
                  navigate('/book-service');
                }
              }}
              className="relative group overflow-hidden whitespace-nowrap px-4 sm:px-5 py-2.5 rounded-xl font-tech font-bold text-xs uppercase tracking-wider text-white bg-[#ff5500] hover:bg-[#ff6a1a] transition-all duration-200 hover:shadow-[#ff5500]/40 flex items-center gap-2"
              id="nav-book-service-btn"
            >
              <span>Book a Service</span>
              <ChevronRight className="w-4 h-4 transform group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>

          {/* Mobile menu button */}
          <div className="flex items-center gap-2 xl:hidden ml-2 sm:ml-0">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2.5 rounded-lg bg-[#171719] text-neutral-200 hover:text-white border border-white/10"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav"
              id="mobile-menu-toggle-btn"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Navigation */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.25 }}
            id="mobile-nav"
            role="navigation"
            aria-label="Mobile"
            className="fixed inset-x-0 top-[65px] z-40 bg-[#09090a]/98 backdrop-blur-xl border-b border-white/10 p-6 xl:hidden shadow-2xl max-h-[calc(100vh-80px)] overflow-y-auto"
          >
            <div className="flex flex-col space-y-2.5">
              {navLinks.map((link) => (
                <button
                  key={link.label}
                  onClick={() => handleNavigation(link.target)}
                  className="flex items-center justify-between py-2.5 px-3 rounded-lg text-sm font-tech uppercase tracking-wider text-neutral-300 hover:text-white hover:bg-white/5 transition-colors text-left"
                >
                  <span>{link.label}</span>
                  <ChevronRight className="w-4 h-4 text-neutral-500" />
                </button>
              ))}

              {currentUser?.role === 'customer' && (
                <button
                  onClick={() => handleNavigation('/dashboard')}
                  className="flex items-center justify-between py-2.5 px-3 rounded-lg text-sm font-tech uppercase tracking-wider text-[#ff5500] hover:bg-white/5 transition-colors text-left"
                >
                  <span>My Customer Garage</span>
                  <ChevronRight className="w-4 h-4 text-[#ff5500]" />
                </button>
              )}

              {currentUser?.role === 'technician' && (
                <button
                  onClick={() => handleNavigation('/technician')}
                  className="flex items-center justify-between py-2.5 px-3 rounded-lg text-sm font-tech uppercase tracking-wider text-cyan-400 hover:bg-white/5 transition-colors text-left"
                >
                  <span>Technician Workshop</span>
                  <ChevronRight className="w-4 h-4 text-cyan-400" />
                </button>
              )}

              {currentUser?.role === 'driver' && (
                <button
                  onClick={() => handleNavigation('/driver')}
                  className="flex items-center justify-between py-2.5 px-3 rounded-lg text-sm font-tech uppercase tracking-wider text-violet-300 hover:bg-white/5 transition-colors text-left"
                >
                  <span>My Trips</span>
                  <ChevronRight className="w-4 h-4 text-violet-300" />
                </button>
              )}

              {(currentUser?.role === 'admin' || currentUser?.role === 'staff') && (
                <button
                  onClick={() => handleNavigation('/admin')}
                  className="flex items-center justify-between py-2.5 px-3 rounded-lg text-sm font-tech uppercase tracking-wider text-amber-400 hover:bg-white/5 transition-colors text-left"
                >
                  <span>Admin Operations</span>
                  <ChevronRight className="w-4 h-4 text-amber-400" />
                </button>
              )}

              <div className="pt-4 border-t border-white/10 flex flex-col gap-3">
                {currentUser ? (
                  <button
                    onClick={handleLogout}
                    className="flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#171719] text-white border border-white/10 font-tech text-xs tracking-wider"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Logout ({currentUser.name})</span>
                  </button>
                ) : (
                  <button
                    onClick={() => handleNavigation('/login')}
                    className="flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#171719] text-white border border-white/10 font-tech text-xs tracking-wider"
                  >
                    <LogIn className="w-4 h-4 text-[#ff5500]" />
                    <span>Login</span>
                  </button>
                )}

                <a
                  href={`tel:${BRAND_INFO.phoneRaw}`}
                  className="flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#171719] text-white border border-white/10 font-tech text-xs tracking-wider"
                >
                  <Phone className="w-4 h-4 text-[#ff5500]" />
                  <span>Call: {BRAND_INFO.phoneDisplay}</span>
                </a>

                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate('/book-service');
                  }}
                  className="w-full py-3.5 px-4 rounded-lg bg-[#ff5500] text-white font-tech font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Schedule Service Now</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
