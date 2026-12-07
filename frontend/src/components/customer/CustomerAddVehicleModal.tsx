import { useCatalog } from '../../services/catalogStore';
import { type CustomerDashboardModel } from './useCustomerDashboard';

export const CustomerAddVehicleModal = ({ m }: { m: CustomerDashboardModel }) => {
  const { setShowAddVehicleModal, addVehicleDialogRef, newBrand, setNewBrand, newModel, setNewModel, newVariant, setNewVariant, newReg, setNewReg, newKm, setNewKm, newFuel, setNewFuel, handleAddVehicleSubmit, showAddVehicleModal } = m;
  const { brands } = useCatalog();
  if (!showAddVehicleModal) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div ref={addVehicleDialogRef} role="dialog" aria-modal="true" aria-labelledby="addVehicle-dialog-title" tabIndex={-1} className="bg-[#141416] border border-white/10 rounded-xl max-w-md w-full p-6 space-y-5 shadow-2xl">
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <h3 id="addVehicle-dialog-title" className="font-bold text-lg text-white">Add Vehicle to Garage</h3>
          <button aria-label="Close"
            onClick={() => setShowAddVehicleModal(false)}
            className="text-neutral-400 hover:text-white"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleAddVehicleSubmit} className="space-y-4 text-xs">
          <div>
            <label htmlFor="customer-brand" className="block font-tech text-neutral-400 mb-1">Brand</label>
            <select id="customer-brand"
              value={newBrand}
              onChange={(e) => {
                setNewBrand(e.target.value);
                const b = brands.find((item) => item.name === e.target.value);
                if (b && b.models.length > 0) {
                  setNewModel(b.models[0].name);
                }
              }}
              className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
            >
              {brands.map((b) => (
                <option key={b.name} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="customer-model" className="block font-tech text-neutral-400 mb-1">Model</label>
            <input id="customer-model"
              type="text"
              required
              value={newModel}
              onChange={(e) => setNewModel(e.target.value)}
              className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
            />
          </div>

          <div>
            <label htmlFor="customer-variant" className="block font-tech text-neutral-400 mb-1">Variant</label>
            <input id="customer-variant"
              type="text"
              required
              value={newVariant}
              onChange={(e) => setNewVariant(e.target.value)}
              className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
            />
          </div>

          <div>
            <label htmlFor="customer-registration-number" className="block font-tech text-neutral-400 mb-1">Registration Number</label>
            <input id="customer-registration-number"
              type="text"
              required
              placeholder="MH 12 AB 1234"
              value={newReg}
              onChange={(e) => setNewReg(e.target.value.toUpperCase())}
              className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="customer-fuel-type" className="block font-tech text-neutral-400 mb-1">Fuel Type</label>
              <select id="customer-fuel-type"
                value={newFuel}
                onChange={(e) => setNewFuel(e.target.value as any)}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
              >
                <option value="Petrol">Petrol</option>
                <option value="Diesel">Diesel</option>
                <option value="Hybrid">Hybrid</option>
                <option value="Electric">Electric</option>
                <option value="CNG">CNG</option>
              </select>
            </div>
            <div>
              <label htmlFor="customer-odometer-km" className="block font-tech text-neutral-400 mb-1">Odometer KM</label>
              <input id="customer-odometer-km"
                type="number"
                value={newKm}
                onChange={(e) => setNewKm(Number(e.target.value))}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddVehicleModal(false)}
              className="px-4 py-2 rounded-xl bg-white/5 text-neutral-300 font-tech"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#ff5500] text-white font-tech font-bold shadow"
            >
              Add to Garage
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
