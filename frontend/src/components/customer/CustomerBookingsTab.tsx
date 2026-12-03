import { Plus } from 'lucide-react';
import { ServiceStateMachine } from '../../services/serviceStateMachine';
import { type CustomerDashboardModel } from './useCustomerDashboard';

export const CustomerBookingsTab = ({ m }: { m: CustomerDashboardModel }) => {
  const { navigate, bookings } = m;
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-xl font-bold text-white">All Service Bookings</h3>
          <p className="text-xs text-neutral-400">
            Track status in real-time, view invoices, and inspect technician notes.
          </p>
        </div>
        <button
          onClick={() => navigate('/book-service')}
          className="px-4 py-2 rounded-xl bg-[#ff5500] text-white font-tech font-bold text-xs flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>New Booking</span>
        </button>
      </div>

      <div className="space-y-4">
        {bookings.map((b) => (
          <div
            key={b.id}
            className="bg-[#141416] border border-white/10 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-bold text-[#ff5500]">{b.id}</span>
                <span
                  className={`text-[11px] font-tech font-bold px-2.5 py-0.5 rounded-full ${
                    ServiceStateMachine.normalizeStatus(b.status) === 'COMPLETED'
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : 'bg-[#ff5500]/15 text-[#ff5500] border border-[#ff5500]/30'
                  }`}
                >
                  {b.status.replace(/_/g, ' ')}
                </span>
                <span className="text-xs text-neutral-400 font-tech">
                  • {b.serviceDate} ({b.serviceTime})
                </span>
              </div>

              <h4 className="text-base font-bold text-white">
                {b.serviceName} - {b.vehicleBrand} {b.vehicleModel}
              </h4>
              <p className="text-xs text-neutral-400">
                Reg: {b.vehicleRegNumber} • Valet: {b.pickupDrop === 'garage_drop' ? 'Self Drop' : 'Doorstep Pickup'} • Total: <strong className="text-white font-mono">₹{b.priceBreakdown.grandTotal.toLocaleString('en-IN')}</strong>
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate(`/service/${b.id}`)}
                className="px-4 py-2 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-tech font-bold text-xs shadow"
              >
                Track Live
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
