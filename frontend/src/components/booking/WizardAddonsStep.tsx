import { motion } from 'motion/react';
import { PlusCircle } from 'lucide-react';
import { ADDON_OPTIONS } from '../../data/pricingData';
import { clickableProps } from '../a11y';
import { type BookingWizardModel } from './useBookingWizard';

export const WizardAddonsStep = ({ m }: { m: BookingWizardModel }) => {
  const { selectedBrand, selectedModel, selectedAddonIds, currentModelObj, toggleAddon } = m;
  return (
    <motion.div
      key="step-3"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div>
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
          <PlusCircle className="w-5 h-5 text-[#ff5500]" />
          Step 3: Recommended Add-on Enhancements
        </h3>
        <p className="text-xs text-neutral-400 mt-0.5">
          Select optional maintenance enhancements for your {selectedBrand} {selectedModel}.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 max-h-[450px] overflow-y-auto pr-1">
        {ADDON_OPTIONS.map((addon) => {
          const isChecked = selectedAddonIds.includes(addon.id);
          const price =
            currentModelObj.category === 'luxury'
              ? addon.priceLuxury
              : currentModelObj.category === 'premium'
              ? addon.pricePremium
              : addon.priceEconomy;

          return (
            <div
              key={addon.id}
              onClick={() => toggleAddon(addon.id)}
              {...clickableProps(() => toggleAddon(addon.id), isChecked)}
              className={`p-4 rounded-xl border cursor-pointer transition-all flex items-start justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff5500] ${
                isChecked
                  ? 'bg-[#ff5500]/10 border-[#ff5500]'
                  : 'bg-[#171719] border-white/5 hover:border-white/15'
              }`}
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => {}}
                  className="mt-1 accent-[#ff5500] w-4 h-4 rounded cursor-pointer"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-white">{addon.title}</span>
                  </div>
                  <p className="text-xs text-neutral-400 mt-1">{addon.description}</p>
                  <span className="text-[10px] text-neutral-500 font-tech mt-1 block">
                    Duration: {addon.duration}
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="text-sm font-extrabold text-white font-tech">
                  +₹{price.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
};
