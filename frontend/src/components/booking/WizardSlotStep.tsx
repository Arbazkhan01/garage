import { motion } from 'motion/react';
import { Calendar, MapPin } from 'lucide-react';
import { BRAND_INFO } from '../../data/automotiveData';
import { clickableProps } from '../a11y';
import { type BookingWizardModel, TIME_SLOTS } from './useBookingWizard';

export const WizardSlotStep = ({ m }: { m: BookingWizardModel }) => {
  const { availableDates, selectedDate, setSelectedDate, selectedTimeSlot, setSelectedTimeSlot, pickupDrop, setPickupDrop, pickupAddress, setPickupAddress, slotAvailability } = m;
  return (
    <motion.div
      key="step-4"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div>
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
          <Calendar className="w-5 h-5 text-[#ff5500]" />
          Step 4: Appointment Date & Logistics
        </h3>
        <p className="text-xs text-neutral-400 mt-0.5">
          Pick your preferred date slot and convenient vehicle delivery method.
        </p>
      </div>

      {/* Available Dates Horizontal Scroll */}
      <div>
        <span id="wizard-date-label" className="block text-xs font-tech uppercase tracking-wider text-neutral-300 mb-2">
          Select Date (Next 14 Days)
        </span>
        <div role="group" aria-labelledby="wizard-date-label" className="flex gap-2.5 overflow-x-auto pb-2">
          {availableDates.map((d) => (
            <button
              key={d.iso}
              type="button"
              onClick={() => setSelectedDate(d.iso)} aria-pressed={selectedDate === d.iso}
              className={`min-w-[76px] p-3 rounded-xl border text-center transition-all flex flex-col items-center justify-center shrink-0 ${
                selectedDate === d.iso
                  ? 'bg-[#ff5500] border-[#ff5500] text-white shadow-lg shadow-[#ff5500]/25'
                  : 'bg-[#171719] border-white/10 text-neutral-400 hover:text-white'
              }`}
            >
              <span className="text-[11px] font-tech uppercase">{d.dayName}</span>
              <span className="text-xl font-extrabold font-display my-0.5">{d.dateNum}</span>
              <span className="text-[10px] font-tech uppercase">{d.month}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Time Slots */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span id="wizard-time-label" className="text-xs font-tech uppercase tracking-wider text-neutral-300">
            Preferred Workshop Arrival Time
          </span>
          <span className="text-[10px] font-mono text-neutral-400">
            Max 6 Service Bays / Slot
          </span>
        </div>
        <div role="group" aria-labelledby="wizard-time-label" className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
          {TIME_SLOTS.map((slot) => {
            const avail = slotAvailability[slot] || { availableCount: 6, isFull: false };
            const isSelected = selectedTimeSlot === slot;
            return (
              <button
                key={slot}
                type="button"
                disabled={avail.isFull}
                onClick={() => setSelectedTimeSlot(slot)} aria-pressed={isSelected}
                className={`p-3 rounded-xl border text-xs font-tech tracking-wider transition-all text-center flex flex-col items-center justify-center gap-1 ${
                  avail.isFull
                    ? 'bg-red-950/20 border-red-500/20 text-neutral-500 cursor-not-allowed opacity-60'
                    : isSelected
                    ? 'bg-[#ff5500]/15 border-[#ff5500] text-white font-bold shadow-lg shadow-[#ff5500]/20 ring-1 ring-[#ff5500]/50'
                    : 'bg-[#171719] border-white/5 text-neutral-400 hover:text-white hover:border-white/20'
                }`}
              >
                <span className="font-semibold text-xs tracking-wider uppercase">{slot}</span>
                <span
                  className={`text-[9px] uppercase tracking-wider font-mono px-1.5 py-0.5 rounded ${
                    avail.isFull
                      ? 'bg-red-500/20 text-red-400 font-bold'
                      : isSelected
                      ? 'bg-[#ff5500]/20 text-[#ff5500]'
                      : 'bg-white/5 text-neutral-400'
                  }`}
                >
                  {avail.isFull ? 'Bay Full' : `${avail.availableCount} Bay${avail.availableCount === 1 ? '' : 's'} Open`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pickup & Drop options */}
      <div>
        <span id="wizard-transfer-label" className="block text-xs font-tech uppercase tracking-wider text-neutral-300 mb-2">
          Vehicle Transfer Method
        </span>
        <div role="group" aria-labelledby="wizard-transfer-label" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              id: 'garage_drop',
              title: 'Self Drop & Pickup',
              price: 'FREE',
              desc: `Bring vehicle to our ${BRAND_INFO.area} workshop.`
            },
            {
              id: 'pickup_only',
              title: 'Doorstep Pickup Only',
              price: `+₹${m.catalog.pickupDropPrices.pickup_only.toLocaleString('en-IN')}`,
              desc: 'Chauffeur picks up your car from home or office.'
            },
            {
              id: 'pickup_and_drop',
              title: 'Round-Trip Pickup & Drop',
              price: `+₹${m.catalog.pickupDropPrices.pickup_and_drop.toLocaleString('en-IN')}`,
              desc: 'Full valet service. We pick up and return your vehicle.'
            }
          ].map((opt) => (
            <div
              key={opt.id}
              onClick={() => setPickupDrop(opt.id as any)}
              {...clickableProps(() => setPickupDrop(opt.id as any), pickupDrop === opt.id)}
              className={`p-4 rounded-xl border cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff5500] ${
                pickupDrop === opt.id
                  ? 'bg-[#ff5500]/10 border-[#ff5500]'
                  : 'bg-[#171719] border-white/5 hover:border-white/15'
              }`}
            >
              <div className="flex justify-between items-center mb-1">
                <span className="font-bold text-sm text-white">{opt.title}</span>
                <span className="text-xs font-tech font-bold text-[#ff5500]">
                  {opt.price}
                </span>
              </div>
              <p className="text-xs text-neutral-400">{opt.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Pickup Address (if pickup requested) */}
      {pickupDrop !== 'garage_drop' && (
        <div>
          <label htmlFor="wizard-pune-pickup-return-address" className="block text-xs font-tech uppercase tracking-wider text-neutral-300 mb-2 flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-[#ff5500]" />
            Pune Pickup & Return Address
          </label>
          <textarea id="wizard-pune-pickup-return-address"
            rows={2}
            value={pickupAddress}
            onChange={(e) => setPickupAddress(e.target.value)}
            placeholder="Enter full flat/villa number, society, street and landmark in Pune..."
            className="w-full bg-[#171719] border border-white/10 rounded-xl p-3 text-sm text-white focus:border-[#ff5500] focus:outline-none"
          />
        </div>
      )}
    </motion.div>
  );
};
