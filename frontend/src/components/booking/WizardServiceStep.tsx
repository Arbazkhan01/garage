import { motion } from 'motion/react';
import { Wrench, CheckCircle2, Clock } from 'lucide-react';
import { PricingService } from '../../services/pricingService';
import { clickableProps } from '../a11y';
import { type BookingWizardModel } from './useBookingWizard';

export const WizardServiceStep = ({ m }: { m: BookingWizardModel }) => {
  const { selectedBrand, selectedModel, selectedServiceId, setSelectedServiceId, serviceCategoryFilter, setServiceCategoryFilter, currentModelObj, filteredServices } = m;
  return (
    <motion.div
      key="step-2"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Wrench className="w-5 h-5 text-[#ff5500]" />
            Step 2: Choose Service Package
          </h3>
          <p className="text-xs text-neutral-400 mt-0.5">
            Pricing tailored for <strong className="text-white">{selectedBrand} {selectedModel}</strong> ({currentModelObj?.category.toUpperCase()}).
          </p>
        </div>

        {/* Category filters */}
        <div className="flex items-center gap-1 bg-[#171719] p-1 rounded-xl border border-white/5">
          {(['all', 'mechanical', 'diagnostics', 'detailing'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setServiceCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-tech uppercase tracking-wider transition-colors ${
                serviceCategoryFilter === cat
                  ? 'bg-[#ff5500] text-white font-bold'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Services Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[460px] overflow-y-auto pr-1">
        {filteredServices.map((service) => {
          const isSelected = selectedServiceId === service.id;
          const priceDisplay = PricingService.getServicePriceDisplay(
            service.id,
            selectedBrand,
            selectedModel
          );

          return (
            <div
              key={service.id}
              onClick={() => setSelectedServiceId(service.id)}
              {...clickableProps(() => setSelectedServiceId(service.id), isSelected)}
              className={`p-4 rounded-xl border cursor-pointer transition-all flex flex-col justify-between relative overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff5500] ${
                isSelected
                  ? 'bg-[#ff5500]/10 border-[#ff5500] ring-1 ring-[#ff5500]'
                  : 'bg-[#171719] border-white/5 hover:border-white/20'
              }`}
            >
              {isSelected && (
                <span className="absolute top-3 right-3 text-[#ff5500]">
                  <CheckCircle2 className="w-5 h-5" />
                </span>
              )}

              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-tech uppercase tracking-widest text-[#ff5500] px-2 py-0.5 rounded bg-white/5">
                    {service.category}
                  </span>
                  <span className="text-xs text-neutral-400 flex items-center gap-1 font-tech">
                    <Clock className="w-3 h-3 text-neutral-500" />
                    {service.duration}
                  </span>
                </div>

                <h4 className="font-bold text-base text-white">{service.title}</h4>
                <p className="text-xs text-neutral-300 mt-1 line-clamp-2">
                  {service.shortDesc}
                </p>

                <div className="mt-3 space-y-1">
                  {service.features.slice(0, 2).map((feat, i) => (
                    <div key={i} className="flex items-center gap-1.5 text-[11px] text-neutral-400">
                      <span className="w-1 h-1 rounded-full bg-[#ff5500]" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-white/5 flex items-end justify-between">
                <div>
                  <span className="text-[10px] text-neutral-400 block font-tech uppercase tracking-wider">
                    Estimated Starting Price
                  </span>
                  <span className="text-lg font-extrabold text-white font-tech">
                    {priceDisplay.display}
                  </span>
                </div>
                {service.isInspectionDependent && (
                  <span className="text-[10px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                    Inspection Subject
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
};
