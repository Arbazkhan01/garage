import { useLocation, useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { AuthService } from '../../services/authService';

/** Shown to viewers who aren't the booking's owner: the details are behind sign-in. */
export const TrackerSignInPrompt = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const signedIn = !!AuthService.getCurrentUser();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 sm:p-5 rounded-xl border border-white/[0.06] bg-[#121214]">
      <span className="w-9 h-9 rounded-full bg-white/[0.06] flex items-center justify-center shrink-0">
        <Lock aria-hidden="true" className="w-4 h-4 text-neutral-400" />
      </span>
      <div className="flex-1">
        <h2 className="font-tech text-sm font-semibold text-white">Inspection report, quote and invoice are private</h2>
        <p className="text-xs text-neutral-400 mt-0.5">
          {signedIn
            ? 'This booking belongs to a different account. Sign in with the account (or email) used for the booking to see them.'
            : 'Sign in with the account or email used for this booking to see them and approve or pay online.'}
        </p>
      </div>
      <button
        onClick={() => {
          if (signedIn) AuthService.logout();
          navigate('/login', { state: { from: location } });
        }}
        className="shrink-0 px-3.5 py-2 rounded-lg bg-[#ff5500] hover:bg-[#ff6a1a] text-white text-sm font-semibold transition-colors"
      >
        {signedIn ? 'Switch account' : 'Sign in'}
      </button>
    </div>
  );
};
