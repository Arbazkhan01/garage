import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Gauge, Menu, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { BRAND_INFO } from '../../data/automotiveData';
import { useDialogA11y } from '../a11y';
import { PortalUserCard } from './PortalUserCard';

export interface PortalNavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  /** Small number shown at the right of the item (omit or 0 to hide). */
  count?: number;
  /** Highlight the count (e.g. low stock, unread). */
  alert?: boolean;
  /** One-line description shown under the page title. */
  description?: string;
}

export interface PortalNavGroup {
  label?: string;
  items: PortalNavItem[];
}

interface PortalShellProps {
  /** Short role name shown under the logo, e.g. "Admin console". */
  area: string;
  groups: PortalNavGroup[];
  activeId: string;
  onSelect: (id: string) => void;
  user: { name: string; email?: string; avatar?: string };
  onSignOut: () => void;
  /** Buttons shown at the right of the top bar. */
  actions?: React.ReactNode;
  children: React.ReactNode;
}

/** App layout shared by the admin, customer and technician portals. */
export const PortalShell: React.FC<PortalShellProps> = ({ area, groups, activeId, onSelect, user, onSignOut, actions, children }) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useDialogA11y<HTMLDivElement>(drawerOpen, () => setDrawerOpen(false));
  const allItems = groups.flatMap((g) => g.items);
  const active = allItems.find((i) => i.id === activeId);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [activeId]);

  const select = (id: string) => {
    setDrawerOpen(false);
    onSelect(id);
  };

  const sidebar = (
    <div className="flex flex-col h-full">
      <div className="px-5 h-16 flex items-center border-b border-white/[0.06] shrink-0">
        <Link to="/" className="flex items-center gap-2.5 group" aria-label={`${BRAND_INFO.name} home`}>
          <span className="w-8 h-8 rounded-lg bg-[#ff5500]/10 border border-[#ff5500]/25 flex items-center justify-center">
            <Gauge className="w-4 h-4 text-[#ff5500]" />
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-bold text-white tracking-wide">{BRAND_INFO.logoMain}</span>
            <span className="block text-[11px] text-neutral-500">{area}</span>
          </span>
        </Link>
      </div>

      <nav aria-label={`${area} sections`} className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((group, gi) => (
          <div key={group.label ?? gi}>
            {group.label && <p className="px-3 mb-1.5 text-[11px] font-medium text-neutral-500">{group.label}</p>}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = item.id === activeId;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => select(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`relative w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff5500]/60 ${
                        isActive ? 'bg-white/[0.07] text-white font-medium' : 'text-neutral-400 hover:text-white hover:bg-white/[0.04]'
                      }`}
                    >
                      {isActive && <span aria-hidden="true" className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-[#ff5500]" />}
                      <Icon aria-hidden="true" className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#ff5500]' : 'text-neutral-500'}`} />
                      <span className="flex-1 text-left truncate">{item.label}</span>
                      {!!item.count && (
                        <span
                          className={`min-w-[1.5rem] px-1.5 py-0.5 rounded-md text-[11px] text-center tabular-nums ${
                            item.alert ? 'bg-amber-500/15 text-amber-400' : 'bg-white/[0.06] text-neutral-400'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <PortalUserCard user={user} onSignOut={onSignOut} />
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0b0b0c]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 bg-[#0f0f11] border-r border-white/[0.06] z-30">{sidebar}</aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/70" aria-hidden="true" onClick={() => setDrawerOpen(false)} />
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label={`${area} menu`}
            className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-[#0f0f11] border-r border-white/[0.08]"
          >
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close menu"
              className="absolute top-3.5 right-3 p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/[0.06]"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebar}
          </div>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 bg-[#0b0b0c]/90 backdrop-blur border-b border-white/[0.06]">
          <div className="px-4 sm:px-6 lg:px-8 min-h-16 py-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              aria-expanded={drawerOpen}
              className="lg:hidden p-2 -ml-2 rounded-lg text-neutral-300 hover:text-white hover:bg-white/[0.06]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex-1 min-w-0">
              <h1 className="font-tech text-lg sm:text-xl font-semibold text-white truncate">{active?.label ?? area}</h1>
              {active?.description && <p className="hidden sm:block text-xs text-neutral-500 truncate">{active.description}</p>}
            </div>
            {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
          </div>
        </header>

        <div className="px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1440px]">{children}</div>
      </div>
    </div>
  );
};
