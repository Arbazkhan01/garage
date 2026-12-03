import { type CustomerDashboardModel } from './useCustomerDashboard';

export const CustomerRemindersTab = ({ m }: { m: CustomerDashboardModel }) => {
  const { navigate, computedReminders, setShowAddVehicleModal } = m;
  return (
    <div className="space-y-6">
      <div className="bg-[#141416] border border-white/10 rounded-2xl p-6">
        <div className="border-b border-white/10 pb-5">
          <span className="text-xs font-tech font-bold text-[#ff5500]">
            Automated Preventive Maintenance
          </span>
          <h3 className="text-xl font-bold text-white mt-1">Vehicle Health & Compliance Reminders</h3>
          <p className="text-xs text-neutral-400">
            Track compliance certificates, warranty requirements, and maintenance intervals for your garage fleet.
          </p>
        </div>

        {computedReminders.length === 0 && (
          <div className="mt-6 bg-black/30 border border-dashed border-white/15 rounded-xl p-8 text-center space-y-3">
            <p className="text-sm text-neutral-300">No reminders yet.</p>
            <p className="text-xs text-neutral-400">
              Add your car to get service, insurance and PUC reminders before they are due.
            </p>
            <button
              onClick={() => setShowAddVehicleModal(true)}
              className="px-5 py-2.5 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-tech font-bold text-xs"
            >
              Add your first vehicle
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
          {computedReminders.map((rem, idx) => (
            <div key={idx} className="bg-black/30 border border-white/10 rounded-xl p-5 flex flex-col justify-between hover:border-white/20 transition-colors">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div>
                    <span className="text-[11px] font-tech font-bold text-[#ff5500] block">
                      {rem.vehicle}
                    </span>
                    <h4 className="font-bold text-white text-base">{rem.title}</h4>
                  </div>
                  <span
                    className={`text-[11px] font-tech font-bold px-2 py-0.5 rounded border ${
                      rem.badgeColor === 'red'
                        ? 'bg-red-500/10 text-red-400 border-red-500/25'
                        : rem.badgeColor === 'amber'
                        ? 'bg-amber-500/10 text-amber-400 border-amber-500/25'
                        : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                    }`}
                  >
                    {rem.badge}
                  </span>
                </div>
                <div className="text-xs font-mono font-bold text-white mb-2">{rem.due}</div>
                <p className="text-xs text-neutral-400 mb-4">{rem.desc}</p>
              </div>
              <button
                onClick={() => navigate('/book-service')}
                className="self-start px-4 py-2 rounded-xl bg-white/5 hover:bg-[#ff5500] hover:text-white text-neutral-200 font-tech text-xs border border-white/10 transition-colors"
              >
                {rem.action}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
