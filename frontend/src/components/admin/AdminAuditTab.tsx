import { History } from 'lucide-react';
import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminAuditTab = ({ m }: { m: AdminDashboardModel }) => {
  const { auditLogs } = m;
  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="sr-only">Audit trail</h2>
        <span className="text-xs text-neutral-400 tabular-nums">{auditLogs.length} entries</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-neutral-500 whitespace-nowrap">
              <th scope="col" className="py-2.5 px-3 font-medium">Timestamp</th>
              <th scope="col" className="py-2.5 px-3 font-medium">User & Role</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Action Type</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Target Entity</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Operational Details</th>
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
