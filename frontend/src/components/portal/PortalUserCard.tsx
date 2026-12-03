import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, LogOut } from 'lucide-react';

interface PortalUserCardProps {
  user: { name: string; email?: string; avatar?: string };
  onSignOut: () => void;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

/** Signed-in user, website link and sign-out at the bottom of the portal sidebar. */
export const PortalUserCard: React.FC<PortalUserCardProps> = ({ user, onSignOut }) => (
  <div className="border-t border-white/[0.06] p-3 space-y-1 shrink-0">
    <Link
      to="/"
      className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-neutral-400 hover:text-white hover:bg-white/[0.04] transition-colors"
    >
      <ArrowUpRight aria-hidden="true" className="w-4 h-4 text-neutral-500" />
      Back to website
    </Link>
    <div className="flex items-center gap-3 px-3 py-2">
      {user.avatar ? (
        <img src={user.avatar} alt="" className="w-8 h-8 rounded-full object-cover border border-white/10 shrink-0" />
      ) : (
        <span
          aria-hidden="true"
          className="w-8 h-8 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-xs font-semibold text-white shrink-0"
        >
          {initials(user.name)}
        </span>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-sm text-white truncate">{user.name}</p>
        {user.email && <p className="text-[11px] text-neutral-500 truncate">{user.email}</p>}
      </div>
      <button
        type="button"
        onClick={onSignOut}
        aria-label="Sign out"
        title="Sign out"
        className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/[0.06] transition-colors"
      >
        <LogOut className="w-4 h-4" />
      </button>
    </div>
  </div>
);
