import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminTechniciansTab = ({ m }: { m: AdminDashboardModel }) => {
  const { technicians } = m;
  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-6">
      <h2 className="sr-only">Technicians</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {technicians.map((t) => (
          <div
            key={t.id}
            className="p-4 sm:p-5 rounded-lg bg-black/30 border border-white/[0.06] space-y-4 flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="flex items-center gap-4">
                <img
                  src={t.avatar}
                  alt={t.name}
                  className="w-14 h-14 rounded-xl object-cover border-2 border-white/10 shadow"
                />
                <div>
                  <h3 className="font-semibold text-base text-white">{t.name}</h3>
                  <span className="text-xs font-tech text-[#ff5500] block">{t.role}</span>
                  <span className="text-xs text-amber-400 font-tech">★ {t.rating} Rating</span>
                </div>
              </div>

              <p className="text-xs text-neutral-300 bg-white/5 p-2.5 rounded-lg border border-white/5">
                {t.specialization}
              </p>

              <div className="grid grid-cols-2 gap-2 text-xs text-neutral-400 pt-2 border-t border-white/5">
                <div>
                  <span className="block text-[11px] font-tech">Experience</span>
                  <strong className="text-white">{t.experienceYears} Years</strong>
                </div>
                <div>
                  <span className="block text-[11px] font-tech">Completed Jobs</span>
                  <strong className="text-white">{t.completedJobs} Cars</strong>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/5 flex items-center justify-between text-xs">
              <span className="text-neutral-400 font-mono">{t.phone}</span>
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-tech ${
                  t.status === 'available'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-amber-500/20 text-amber-400'
                }`}
              >
                {t.status.toUpperCase()}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
