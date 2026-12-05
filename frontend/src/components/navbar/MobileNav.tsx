import React from 'react';
import { m as motion, AnimatePresence } from 'motion/react';
import { ChevronRight, LogIn, LogOut, Phone, ShieldCheck } from 'lucide-react';
import { BRAND_INFO } from '../../data/automotiveData';
import { NAV_LINKS, NavbarModel } from './useNavbar';

const rowCls =
  'flex items-center justify-between py-2.5 px-3 rounded-lg text-sm font-tech uppercase tracking-wider hover:bg-white/5 transition-colors text-left';
const secondaryCls =
  'flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#171719] text-white border border-white/10 font-tech text-xs tracking-wider';

/** Drop-down menu for phones and tablets (below the xl breakpoint). */
export const MobileNav: React.FC<{ m: NavbarModel }> = ({ m }) => (
  <AnimatePresence>
    {m.mobileMenuOpen && (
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
          {NAV_LINKS.map((link) => (
            <button key={link.label} onClick={() => m.handleNavigation(link.target)} className={`${rowCls} text-neutral-300 hover:text-white`}>
              <span>{link.label}</span>
              <ChevronRight className="w-4 h-4 text-neutral-500" />
            </button>
          ))}

          {m.portalLink && (
            <button onClick={() => m.handleNavigation(m.portalLink!.path)} className={`${rowCls} ${m.portalLink.tone}`}>
              <span>{m.portalLink.label}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}

          <div className="pt-4 border-t border-white/10 flex flex-col gap-3">
            {m.currentUser ? (
              <button onClick={m.handleLogout} className={secondaryCls}>
                <LogOut className="w-4 h-4" />
                <span>Logout ({m.currentUser.name})</span>
              </button>
            ) : (
              <button onClick={() => m.handleNavigation('/login')} className={secondaryCls}>
                <LogIn className="w-4 h-4 text-[#ff5500]" />
                <span>Login</span>
              </button>
            )}

            <a href={`tel:${BRAND_INFO.phoneRaw}`} className={secondaryCls}>
              <Phone className="w-4 h-4 text-[#ff5500]" />
              <span>Call: {BRAND_INFO.phoneDisplay}</span>
            </a>

            <button
              onClick={() => {
                m.setMobileMenuOpen(false);
                m.navigate('/book-service');
              }}
              className="w-full py-3.5 px-4 rounded-lg bg-[#ff5500] text-white font-tech font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Book a Service</span>
            </button>
          </div>
        </div>
      </motion.div>
    )}
  </AnimatePresence>
);
