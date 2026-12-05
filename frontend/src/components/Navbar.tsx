import React from 'react';
import { m as motion } from 'motion/react';
import { Phone, Menu, X, ChevronRight, Gauge, LogIn, LogOut } from 'lucide-react';
import { BRAND_INFO } from '../data/automotiveData';
import { NAV_LINKS, useNavbar } from './navbar/useNavbar';
import { MobileNav } from './navbar/MobileNav';

interface NavbarProps {
  onBookClick?: () => void;
}

const pillCls = 'px-2.5 xl:px-3 py-1.5 text-xs font-semibold tracking-wider rounded-full uppercase font-tech transition-colors whitespace-nowrap';

export const Navbar: React.FC<NavbarProps> = ({ onBookClick }) => {
  const m = useNavbar();
  const portal = m.portalLink;

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          m.isScrolled
            ? 'bg-[#09090a]/95 backdrop-blur-md border-b border-white/10 shadow-2xl shadow-black/60 py-3'
            : 'bg-gradient-to-b from-[#09090a]/95 via-[#09090a]/60 to-transparent py-4'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          {/* Logo */}
          <button onClick={() => m.handleNavigation('/')} className="flex items-center gap-3 group focus:outline-none text-left shrink-0" id="brand-logo">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#1f1f1f] to-[#0d0d0d] border border-white/10 flex items-center justify-center relative overflow-hidden group-hover:border-[#ff5500]/60 transition-colors shadow-lg shadow-black/40">
              <div className="absolute inset-0 bg-[#ff5500]/10 opacity-0 group-hover:opacity-100 transition-opacity" />
              <Gauge className="w-5 h-5 text-[#ff5500] transform group-hover:rotate-12 transition-transform duration-300" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="font-display font-extrabold text-xl tracking-wider text-white">{BRAND_INFO.logoMain}</span>
                <span className="text-xs font-tech font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-[#ff5500]/15 text-[#ff5500] border border-[#ff5500]/30">
                  {BRAND_INFO.logoBadge}
                </span>
              </div>
              <span className="text-xs uppercase font-tech tracking-[0.2em] text-neutral-400 -mt-1 group-hover:text-neutral-200 transition-colors">
                {BRAND_INFO.city}
              </span>
            </div>
          </button>

          {/* Desktop navigation */}
          <nav className="hidden xl:flex items-center gap-0.5 xl:gap-1 bg-[#141416]/80 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 shadow-inner">
            {NAV_LINKS.map((link) => {
              const active = m.isActive(link.target);
              return (
                <button
                  key={link.label}
                  onClick={() => m.handleNavigation(link.target)}
                  className={`relative ${pillCls} ${active ? 'text-white' : 'text-neutral-400 hover:text-white'}`}
                >
                  {active && (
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

            {portal && (
              <button
                onClick={() => m.handleNavigation(portal.path)}
                className={`${pillCls} ${portal.tone} ${m.location.pathname.startsWith(portal.path) ? `${portal.activeTone} font-bold` : 'opacity-80 hover:opacity-100'}`}
              >
                {portal.label}
              </button>
            )}
          </nav>

          {/* Right side: phone, login/logout, book */}
          <div className="hidden sm:flex items-center gap-2 xl:gap-3 shrink-0 ml-auto xl:ml-0">
            <a
              href={`tel:${BRAND_INFO.phoneRaw}`}
              className="hidden 2xl:flex items-center gap-2 text-xs font-tech text-neutral-300 hover:text-white transition-colors py-1.5 px-3 rounded-lg border border-white/5 bg-white/5 whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5 text-[#ff5500]" />
              <span>{BRAND_INFO.phoneDisplay}</span>
            </a>

            {m.currentUser ? (
              <button
                onClick={m.handleLogout}
                title={`Signed in as ${m.currentUser.name} (${m.currentUser.role})`}
                className="flex items-center gap-2 text-xs font-tech font-bold uppercase tracking-wider text-neutral-300 hover:text-white py-2.5 px-3 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 transition-colors whitespace-nowrap"
                aria-label="Logout"
                id="nav-logout-btn"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden 2xl:inline">Logout</span>
              </button>
            ) : (
              <button
                onClick={() => m.handleNavigation('/login')}
                className="flex items-center gap-2 text-xs font-tech font-bold uppercase tracking-wider text-white py-2.5 px-3.5 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 transition-colors whitespace-nowrap"
                id="nav-login-btn"
              >
                <LogIn className="w-3.5 h-3.5 text-[#ff5500]" />
                <span>Login</span>
              </button>
            )}

            <button
              onClick={() => (onBookClick && m.location.pathname === '/' ? onBookClick() : m.navigate('/book-service'))}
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
              onClick={() => m.setMobileMenuOpen(!m.mobileMenuOpen)}
              className="w-11 h-11 flex items-center justify-center rounded-lg bg-[#171719] text-neutral-200 hover:text-white border border-white/10"
              aria-label={m.mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={m.mobileMenuOpen}
              aria-controls="mobile-nav"
              id="mobile-menu-toggle-btn"
            >
              {m.mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      <MobileNav m={m} />
    </>
  );
};
