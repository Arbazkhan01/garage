import { motion } from 'motion/react';
import { Car } from 'lucide-react';
import { FuelType } from '../../types';
import { VEHICLE_DATABASE } from '../../data/vehicleData';
import { type BookingWizardModel } from './useBookingWizard';

export const WizardVehicleStep = ({ m }: { m: BookingWizardModel }) => {
  const { selectedBrand, selectedModel, selectedVariant, setSelectedVariant, fuelType, setFuelType, regNumber, setRegNumber, currentModels, currentModelObj, currentVariants, handleBrandChange, handleModelChange } = m;
  return (
    <motion.div
      key="step-1"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Car className="w-5 h-5 text-[#ff5500]" />
            Step 1: Select Your Vehicle
          </h3>
          <p className="text-xs text-neutral-400 mt-0.5">
            Select your vehicle brand, model, and engine variant for calibrated pricing.
          </p>
        </div>
        <span className="text-xs font-tech uppercase tracking-wider px-3 py-1 rounded bg-[#ff5500]/15 text-[#ff5500] border border-[#ff5500]/30">
          {currentModelObj?.category.toUpperCase()} CATEGORY
        </span>
      </div>

      {/* Brands Grid */}
      <div>
        <span id="wizard-brand-label" className="block text-xs font-tech uppercase tracking-wider text-neutral-300 mb-2">
          1. Brand
        </span>
        <div role="group" aria-labelledby="wizard-brand-label" className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
          {VEHICLE_DATABASE.map((b) => (
            <button
              key={b.name}
              type="button"
              onClick={() => handleBrandChange(b.name)} aria-pressed={selectedBrand === b.name}
              className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between h-20 ${
                selectedBrand === b.name
                  ? 'bg-[#ff5500]/15 border-[#ff5500] text-white shadow-lg shadow-[#ff5500]/20'
                  : 'bg-[#171719] border-white/5 text-neutral-400 hover:border-white/20 hover:text-white'
              }`}
            >
              <span className="font-bold text-sm text-white">{b.name}</span>
              <span className="text-[10px] font-tech uppercase tracking-wider text-neutral-400">
                {b.category}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Models Grid */}
      <div>
        <span id="wizard-model-label" className="block text-xs font-tech uppercase tracking-wider text-neutral-300 mb-2">
          2. Model ({selectedBrand})
        </span>
        <div role="group" aria-labelledby="wizard-model-label" className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {currentModels.map((m) => (
            <button
              key={m.name}
              type="button"
              onClick={() => handleModelChange(m.name)} aria-pressed={selectedModel === m.name}
              className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                selectedModel === m.name
                  ? 'bg-white/10 border-white/30 text-white shadow'
                  : 'bg-[#171719] border-white/5 text-neutral-400 hover:border-white/20 hover:text-white'
              }`}
            >
              <span className="font-semibold text-sm text-white">{m.name}</span>
              <span className="text-[11px] text-neutral-400 mt-1">
                {m.variants.length} Variants
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Variants & Fuel Types */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="wizard-3-trim-powertrain-variant" className="block text-xs font-tech uppercase tracking-wider text-neutral-300 mb-2">
            3. Trim / Powertrain Variant
          </label>
          <select id="wizard-3-trim-powertrain-variant"
            value={selectedVariant}
            onChange={(e) => setSelectedVariant(e.target.value)}
            className="w-full bg-[#171719] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-[#ff5500] focus:outline-none"
          >
            {currentVariants.map((v) => (
              <option key={v.name} value={v.name}>
                {v.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span id="wizard-fuel-label" className="block text-xs font-tech uppercase tracking-wider text-neutral-300 mb-2">
            4. Fuel Type
          </span>
          <div role="group" aria-labelledby="wizard-fuel-label" className="flex flex-wrap gap-2">
            {(['Petrol', 'Diesel', 'Hybrid', 'Electric', 'CNG'] as FuelType[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFuelType(f)} aria-pressed={fuelType === f}
                className={`px-3.5 py-2.5 rounded-xl border text-xs font-tech uppercase tracking-wider transition-colors ${
                  fuelType === f
                    ? 'bg-[#ff5500] border-[#ff5500] text-white font-bold'
                    : 'bg-[#171719] border-white/10 text-neutral-400 hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Registration Number Field */}
      <div>
        <label htmlFor="wizard-5-vehicle-registration-number-" className="block text-xs font-tech uppercase tracking-wider text-neutral-300 mb-2">
          5. Vehicle Registration Number (Optional / Can add later)
        </label>
        <input id="wizard-5-vehicle-registration-number-"
          type="text"
          placeholder="e.g. MH 12 AB 1234"
          value={regNumber}
          onChange={(e) => setRegNumber(e.target.value.toUpperCase())}
          className="w-full max-w-sm bg-[#171719] border border-white/10 rounded-xl px-4 py-3 text-sm text-white tracking-widest font-mono focus:border-[#ff5500] focus:outline-none"
        />
      </div>
    </motion.div>
  );
};
