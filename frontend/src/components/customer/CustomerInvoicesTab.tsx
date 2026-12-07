import { type CustomerDashboardModel } from './useCustomerDashboard';
import { isClosed } from '../../services/paymentService';
import { InsuranceLine } from '../payment/InsuranceLine';
import { BillShareButtons } from '../payment/BillShareButtons';

export const CustomerInvoicesTab = ({ m }: { m: CustomerDashboardModel }) => {
  const { navigate, invoices, setPayingInvoice } = m;
  return (
    <div className="space-y-6">
      <h2 className="sr-only">Invoices</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {invoices.map((inv) => (
          <div
            key={inv.id}
            className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 flex flex-col justify-between space-y-4"
          >
            <div>
              <div className="flex justify-between items-start mb-2">
                <div>
                  <span className="font-mono text-sm font-bold text-[#ff5500]">
                    {inv.invoiceNumber}
                  </span>
                  <span className="text-xs text-neutral-400 block">{inv.date}</span>
                  <InsuranceLine invoice={inv} compact />
                </div>
                <span
                  className={`px-3 py-0.5 rounded-full text-[11px] font-tech font-bold ${
                    isClosed(inv)
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                  }`}
                >
                  {inv.paymentStatus.toUpperCase()}
                </span>
              </div>

              <h3 className="font-semibold text-base text-white">{inv.vehicleDetails}</h3>
              {inv.vehicleReg && <p className="text-xs text-neutral-400 font-mono">Reg: {inv.vehicleReg}</p>}

              <div className="mt-4 pt-3 border-t border-white/5 space-y-1 text-xs">
                <div className="flex justify-between text-neutral-400">
                  <span>Subtotal:</span>
                  <span className="font-mono text-white">₹{inv.subtotal.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-neutral-400">
                  <span>GST @ 18%:</span>
                  <span className="font-mono text-white">₹{inv.gst.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-white pt-1">
                  <span>Total Billed:</span>
                  <span className="font-mono text-[#ff5500]">₹{inv.total.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

            <BillShareButtons invoice={inv} />
            <div className="flex items-center gap-2 pt-3 border-t border-white/10">
              {!isClosed(inv) ? (
                <button
                  onClick={() => setPayingInvoice(inv)}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-tech font-bold text-xs shadow"
                >
                  Payment info
                </button>
              ) : (
                <button
                  onClick={() => navigate(`/service/${inv.bookingId}`)}
                  className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-tech font-bold text-xs"
                >
                  View Tax Invoice
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
