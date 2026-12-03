import { Car, Calendar, ChevronRight } from 'lucide-react';
import { ServiceStateMachine } from '../../services/serviceStateMachine';
import { type CustomerDashboardModel } from './useCustomerDashboard';

export const CustomerOverviewTab = ({ m }: { m: CustomerDashboardModel }) => {
  const { navigate, vehicles, bookings, invoices, handleTabChange, activeBooking } = m;
  return (
    <div className="space-y-6">
      {/* Active Car In Workshop Callout */}
      {activeBooking && (
        <div className="p-5 sm:p-6 rounded-xl bg-[#121214] border border-[#ff5500]/30 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[#ff5500] animate-pulse" />
              <span className="text-xs font-medium text-[#ff6a1a]">
                In the workshop · {activeBooking.bayNumber || 'Bay 01'}
              </span>
            </div>
            <h2 className="font-tech text-xl sm:text-2xl font-semibold text-white pt-1">
              {activeBooking.vehicleBrand} {activeBooking.vehicleModel}
              {activeBooking.vehicleRegNumber && <span className="text-neutral-500 font-normal"> · {activeBooking.vehicleRegNumber}</span>}
            </h2>
            <p className="text-sm text-neutral-300">
              Status: <strong className="text-white font-medium capitalize">{activeBooking.status.replace(/_/g, ' ').toLowerCase()}</strong>
              {activeBooking.estimatedCompletion && <> · Estimated completion: <strong className="font-medium">{activeBooking.estimatedCompletion}</strong></>}
            </p>
          </div>

          <button
            onClick={() => navigate(`/service/${activeBooking.id}`)}
            className="px-3.5 py-2 rounded-lg bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold text-xs flex items-center gap-1.5 transition-colors"
          >
            <span>Track live progress</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Quick Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Cars', val: vehicles.length, desc: 'saved to your account' },
          { label: 'Active bookings', val: bookings.filter((b) => !['COMPLETED', 'CANCELLED'].includes(ServiceStateMachine.normalizeStatus(b.status))).length, desc: 'booked or in progress' },
          { label: 'Completed services', val: bookings.filter((b) => ServiceStateMachine.normalizeStatus(b.status) === 'COMPLETED').length, desc: 'all time' },
          { label: 'Invoices', val: invoices.length, desc: 'GST bills' }
        ].map((m, i) => (
          <div key={i} className="bg-[#121214] border border-white/[0.06] rounded-xl px-5 py-4">
            <span className="text-xs text-neutral-400 block">
              {m.label}
            </span>
            <span className="text-2xl font-tech font-semibold text-white mt-1 block tabular-nums">
              {m.val}
            </span>
            <span className="text-[11px] text-neutral-500">{m.desc}</span>
          </div>
        ))}
      </div>

      {/* Vehicles Preview & Recent Bookings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* My Cars Box */}
        <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="font-tech text-sm font-semibold text-white flex items-center gap-2">
              <Car aria-hidden="true" className="w-4 h-4 text-[#ff5500]" />
              My cars
            </h2>
            <button
              onClick={() => handleTabChange('vehicles')}
              className="text-xs font-tech text-[#ff5500] hover:underline"
            >
              View all
            </button>
          </div>

          <div className="space-y-3">
            {vehicles.slice(0, 3).map((v) => (
              <div
                key={v.id}
                className="p-3.5 rounded-lg bg-black/30 border border-white/[0.06] flex items-center justify-between"
              >
                <div>
                  <h3 className="font-semibold text-sm text-white">{v.brand} {v.model}</h3>
                  <p className="text-xs text-neutral-400 font-mono mt-0.5">
                    {v.regNumber} · {v.fuelType} · {v.currentKm.toLocaleString('en-IN')} km
                  </p>
                </div>
                <button
                  onClick={() => navigate('/book-service')}
                  className="text-xs font-tech text-neutral-300 hover:text-white px-2.5 py-1 rounded bg-white/5 hover:bg-white/10"
                >
                  Book service
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Bookings Box */}
        <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="font-tech text-sm font-semibold text-white flex items-center gap-2">
              <Calendar aria-hidden="true" className="w-4 h-4 text-[#ff5500]" />
              Recent bookings
            </h2>
            <button
              onClick={() => handleTabChange('bookings')}
              className="text-xs font-tech text-[#ff5500] hover:underline"
            >
              View all
            </button>
          </div>

          <div className="space-y-3">
            {bookings.slice(0, 3).map((b) => (
              <div
                key={b.id}
                className="p-3.5 rounded-lg bg-black/30 border border-white/[0.06] flex items-center justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#ff5500]">{b.id}</span>
                    <span className="text-xs font-tech text-neutral-400">
                      {b.serviceDate}
                    </span>
                  </div>
                  <h3 className="font-semibold text-sm text-white mt-0.5">{b.serviceName}</h3>
                  <p className="text-xs text-neutral-400">{b.vehicleBrand} {b.vehicleModel}</p>
                </div>
                <button
                  onClick={() => navigate(`/service/${b.id}`)}
                  className="px-3 py-1.5 rounded-lg bg-[#ff5500]/15 text-[#ff5500] hover:bg-[#ff5500] hover:text-white text-xs font-tech font-bold transition-colors"
                >
                  Track
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
