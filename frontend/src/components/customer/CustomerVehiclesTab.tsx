import { Plus, Trash2 } from 'lucide-react';
import { type CustomerDashboardModel } from './useCustomerDashboard';

export const CustomerVehiclesTab = ({ m }: { m: CustomerDashboardModel }) => {
  const { navigate, vehicles, setShowAddVehicleModal, handleDeleteVehicle } = m;
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-xl font-bold text-white">Registered Garage Fleet</h3>
          <p className="text-xs text-neutral-400">
            Manage your vehicles, track service due intervals, and schedule bookings.
          </p>
        </div>
        <button
          onClick={() => setShowAddVehicleModal(true)}
          className="px-4 py-2 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-tech font-bold text-xs flex items-center gap-1.5 shadow"
        >
          <Plus className="w-4 h-4" />
          <span>Add Vehicle</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {vehicles.map((v) => (
          <div
            key={v.id}
            className="bg-[#141416] border border-white/10 rounded-2xl p-6 flex flex-col justify-between space-y-4 hover:border-white/20 transition-all"
          >
            <div>
              <div className="flex justify-between items-start mb-2">
                <span className="px-2.5 py-0.5 rounded bg-white/5 border border-white/10 text-xs font-mono font-bold text-neutral-200">
                  {v.regNumber}
                </span>
                <button
                  onClick={() => handleDeleteVehicle(v.id)}
                  title="Remove vehicle"
                  className="text-neutral-500 hover:text-red-400 transition-colors p-1"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <h4 className="text-lg font-bold text-white">{v.brand} {v.model}</h4>
              <p className="text-xs text-neutral-400">{v.variant}</p>

              <div className="mt-4 space-y-2 text-xs text-neutral-300">
                <div className="flex justify-between py-1 border-b border-white/5">
                  <span className="text-neutral-500">Year / Fuel:</span>
                  <span className="font-semibold text-white">{v.year} • {v.fuelType}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-white/5">
                  <span className="text-neutral-500">Odometer:</span>
                  <span className="font-mono text-white">{v.currentKm.toLocaleString('en-IN')} KM</span>
                </div>
                <div className="flex justify-between py-1 border-b border-white/5">
                  <span className="text-neutral-500">Next Service Due:</span>
                  <span className="text-amber-400 font-semibold">{v.nextServiceDueDate || 'In 6 Months'}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-neutral-500">Insurance Expiry:</span>
                  <span className="text-neutral-300">{v.insuranceExpiry || 'Valid'}</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 flex gap-2">
              <button
                onClick={() => navigate('/book-service')}
                className="w-full py-2.5 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-tech font-bold text-xs transition-colors shadow"
              >
                Schedule Service
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
