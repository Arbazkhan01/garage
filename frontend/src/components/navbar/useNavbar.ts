import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthService } from '../../services/authService';
import { UserProfile } from '../../types';

/** Main site links. A target starting with '#' is a section of the home page. */
export const NAV_LINKS = [
  { label: 'Home', target: '#hero' },
  { label: 'Services', target: '/services' },
  { label: 'Prices', target: '#prices' },
  { label: 'Track Service', target: '/track' },
  { label: 'About', target: '/about' },
  { label: 'Reviews', target: '#reviews' },
  { label: 'Contact', target: '/contact' },
];

/** The signed-in user's portal link, shown next to the main links. */
export interface PortalLink {
  path: string;
  label: string;
  /** Text colour classes (desktop + mobile). */
  tone: string;
  /** Desktop classes while the portal is open. */
  activeTone: string;
}

export function portalLinkFor(user: UserProfile | null): PortalLink | null {
  switch (user?.role) {
    case 'customer':
      return { path: '/dashboard', label: 'My Garage', tone: 'text-[#ff5500]', activeTone: 'bg-[#ff5500]/20 border border-[#ff5500]/30' };
    case 'technician':
      return { path: '/technician', label: 'My Jobs', tone: 'text-cyan-400', activeTone: 'bg-cyan-500/20 border border-cyan-500/30' };
    case 'driver':
      return { path: '/driver', label: 'My Trips', tone: 'text-violet-300', activeTone: 'bg-violet-500/20 border border-violet-500/30' };
    case 'admin':
    case 'staff':
      return { path: '/admin', label: 'Admin', tone: 'text-amber-400', activeTone: 'bg-amber-500/20 border border-amber-500/30' };
    default:
      return null;
  }
}

/** State and actions for the navbar and its mobile menu. */
export function useNavbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState(AuthService.getCurrentUser());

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

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => AuthService.subscribe((u) => setCurrentUser(u)), []);

  const handleNavigation = (pathOrHash: string) => {
    setMobileMenuOpen(false);
    if (pathOrHash.startsWith('#')) {
      if (location.pathname !== '/') {
        navigate('/' + pathOrHash);
        setTimeout(() => document.querySelector(pathOrHash)?.scrollIntoView({ behavior: 'smooth' }), 150);
      } else {
        const el = document.querySelector(pathOrHash);
        if (el) {
          const navOffset = 80;
          window.scrollTo({ top: el.getBoundingClientRect().top + window.pageYOffset - navOffset, behavior: 'smooth' });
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

  const isActive = (target: string) =>
    target.startsWith('#') ? location.pathname === '/' && location.hash === target : location.pathname === target;

  return {
    navigate,
    location,
    isScrolled,
    mobileMenuOpen,
    setMobileMenuOpen,
    currentUser,
    portalLink: portalLinkFor(currentUser),
    handleNavigation,
    handleLogout,
    isActive,
  };
}

export type NavbarModel = ReturnType<typeof useNavbar>;
