import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminReviewsTab = ({ m }: { m: AdminDashboardModel }) => {
  const { reviews, handleToggleReview } = m;
  return (
    <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex justify-between items-center border-b border-white/10 pb-4">
        <div>
          <h3 className="text-xl font-bold text-white">Customer Reviews Moderation</h3>
          <p className="text-xs text-neutral-400">
            Approve verified customer feedback before it displays on the homepage.
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {reviews.map((r) => (
          <div
            key={r.id}
            className="p-5 rounded-xl bg-black/40 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <strong className="text-white text-sm">{r.name}</strong>
                <span className="text-xs text-neutral-400 font-tech">({r.location})</span>
                <span className="text-amber-400 font-tech text-xs">★ {r.rating}/5</span>
              </div>
              <p className="text-xs text-neutral-300 italic">"{r.quote}"</p>
              <p className="text-[11px] text-neutral-500 font-tech">
                Car: {r.carModel} • Service: {r.serviceType}
              </p>
            </div>

            <button
              onClick={() => handleToggleReview(r.id)}
              className={`px-4 py-2 rounded-xl text-xs font-tech font-bold shrink-0 ${
                r.approved
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  : 'bg-red-500/20 text-red-400 border border-red-500/30'
              }`}
            >
              {r.approved ? 'Approved ✓' : 'Hidden ✕'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
