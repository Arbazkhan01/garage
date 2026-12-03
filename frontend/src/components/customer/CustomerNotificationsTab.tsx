import { reportError } from '../../services/apiClient';
import { NotificationService } from '../../services/notificationService';
import { type CustomerDashboardModel } from './useCustomerDashboard';

export const CustomerNotificationsTab = ({ m }: { m: CustomerDashboardModel }) => {
  const { navigate, currentUser, notifications, loadAll } = m;
  return (
    <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-4">
      <div className="flex justify-between items-center border-b border-white/10 pb-4">
        <div>
          <h3 className="text-xl font-bold text-white">Notifications & Alerts</h3>
          <p className="text-xs text-neutral-400">
            Service status alerts, inspection reports, and preventive care reminders.
          </p>
        </div>
        <button
          onClick={async () => {
            try {
              await NotificationService.markAllAsRead(currentUser.id);
              loadAll();
            } catch (err) {
              reportError(err);
            }
          }}
          className="text-xs font-tech text-[#ff5500] hover:underline"
        >
          Mark All as Read
        </button>
      </div>

      <div className="space-y-3">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`p-4 rounded-xl border transition-all flex items-start justify-between gap-4 ${
              n.read ? 'bg-black/20 border-white/5 opacity-70' : 'bg-white/5 border-white/15'
            }`}
          >
            <div>
              <h4 className="font-bold text-sm text-white">{n.title}</h4>
              <p className="text-xs text-neutral-300 mt-1">{n.message}</p>
              <span className="text-[11px] text-neutral-500 font-tech mt-2 block">
                {n.createdAt}
              </span>
            </div>

            {n.link && (
              <button
                onClick={() => navigate(n.link!)}
                className="px-3 py-1.5 rounded-lg bg-[#ff5500]/15 text-[#ff5500] hover:bg-[#ff5500] hover:text-white text-xs font-tech font-bold shrink-0 transition-colors"
              >
                View
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
