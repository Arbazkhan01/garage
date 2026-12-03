import { reportError } from '../../services/apiClient';
import { NotificationService } from '../../services/notificationService';
import { type CustomerDashboardModel } from './useCustomerDashboard';

export const CustomerNotificationsTab = ({ m }: { m: CustomerDashboardModel }) => {
  const { navigate, currentUser, notifications, loadAll } = m;
  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="sr-only">Notifications</h2>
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
          Mark all as read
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
              <h3 className="font-semibold text-sm text-white">{n.title}</h3>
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
