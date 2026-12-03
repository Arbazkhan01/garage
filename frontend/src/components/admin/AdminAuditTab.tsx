import { History } from 'lucide-react';
import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminAuditTab = ({ m }: { m: AdminDashboardModel }) => {
  const { auditLogs } = m;
  return (
    <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex justify-between items-center border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-[#ff5500]" />
            <h3 className="text-xl font-bold text-white">System Security & Operations Audit Trail</h3>
          </div>
          <p className="text-xs text-neutral-400 mt-0.5">
            Immutable chronological log of all garage events, parts adjustments, approvals, and authorization sessions.
          </p>
        </div>
        <span className="text-xs font-mono px-3 py-1 rounded bg-white/5 text-neutral-400 border border-white/10">
          Total Log Entries: {auditLogs.length}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-neutral-400 font-tech">
              <th className="py-3 px-3">Timestamp</th>
              <th className="py-3 px-3">User & Role</th>
              <th className="py-3 px-3">Action Type</th>
              <th className="py-3 px-3">Target Entity</th>
              <th className="py-3 px-3">Operational Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {auditLogs.map((log) => (
              <tr key={log.id} className="hover:bg-white/5 transition-colors">
                <td className="py-3.5 px-3 font-mono text-neutral-400 text-[11px] whitespace-nowrap">
                  {log.timestamp}
                </td>
                <td className="py-3.5 px-3">
                  <strong className="text-white block">{log.userName}</strong>
                  <span className="text-[11px] font-tech px-1.5 py-0.2 rounded bg-white/10 text-neutral-300">
                    {log.userRole}
                  </span>
                </td>
                <td className="py-3.5 px-3">
                  <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-amber-400/10 text-amber-400 border border-amber-400/20">
                    {log.action}
                  </span>
                </td>
                <td className="py-3.5 px-3">
                  <span className="font-tech text-white text-[11px] block">{log.entity}</span>
                  <span className="text-neutral-500 font-mono text-[11px]">{log.entityId}</span>
                </td>
                <td className="py-3.5 px-3 text-neutral-300 max-w-md">
                  {log.details}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
