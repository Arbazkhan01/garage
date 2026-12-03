import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminInvoicesTab = ({ m }: { m: AdminDashboardModel }) => {
  const { navigate, invoices } = m;
  return (
    <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex justify-between items-center border-b border-white/10 pb-4">
        <div>
          <h3 className="text-xl font-bold text-white">All Issued GST Invoices</h3>
          <p className="text-xs text-neutral-400">
            Official billing registers and payment collection status.
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-neutral-400 font-tech">
              <th className="py-3 px-3">Invoice Number</th>
              <th className="py-3 px-3">Date</th>
              <th className="py-3 px-3">Customer Name</th>
              <th className="py-3 px-3">Vehicle Details</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3 text-right">Amount (INR)</th>
              <th className="py-3 px-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {invoices.map((inv) => (
              <tr key={inv.id} className="hover:bg-white/5 transition-colors">
                <td className="py-3.5 px-3 font-mono font-bold text-[#ff5500]">{inv.invoiceNumber}</td>
                <td className="py-3.5 px-3 text-neutral-300 font-tech">{inv.date}</td>
                <td className="py-3.5 px-3 text-white font-medium">{inv.customerName}</td>
                <td className="py-3.5 px-3 text-neutral-400">{inv.vehicleDetails}</td>
                <td className="py-3.5 px-3">
                  <span
                    className={`text-[11px] font-tech font-bold px-2.5 py-0.5 rounded-full ${
                      inv.paymentStatus === 'paid'
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                    }`}
                  >
                    {inv.paymentStatus}
                  </span>
                </td>
                <td className="py-3.5 px-3 text-right font-mono font-bold text-white">
                  ₹{inv.total.toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-3 text-center">
                  <button
                    onClick={() => navigate(`/service/${inv.bookingId}`)}
                    className="text-[#ff5500] hover:underline font-tech text-[11px]"
                  >
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
