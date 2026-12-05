import { m as motion } from 'motion/react';
import { Car, User, CheckCircle2, Phone, CalendarPlus } from 'lucide-react';
import { BRAND_INFO } from '../../data/automotiveData';
import { whatsappLinkFor } from '../../config/brand';
import { type BookingWizardModel } from './useBookingWizard';

export const WizardConfirmation = ({ m }: { m: BookingWizardModel }) => {
  const { navigate, step, selectedBrand, selectedModel, selectedDate, selectedTimeSlot, customerName, customerPhone, createdBookingId, handleDownloadICS } = m;
  if (!(step === 7 && createdBookingId)) return null;
  return (
    <motion.div
      key="step-7"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="text-center py-8 px-4 max-w-2xl mx-auto space-y-6"
    >
      <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto shadow-xl shadow-emerald-500/20">
        <CheckCircle2 className="w-9 h-9" />
      </div>

      <div>
        <span className="text-xs font-tech font-bold uppercase tracking-widest text-emerald-400 px-3 py-1 rounded bg-emerald-500/10 border border-emerald-500/20">
          Service Slot Confirmed
        </span>
        <h3 className="text-3xl font-display font-extrabold text-white mt-3">
          Booking Reference ID
        </h3>
        <div className="inline-block mt-2 px-4 py-2 rounded-xl bg-black/60 border border-white/15 text-xl font-mono font-extrabold tracking-widest text-[#ff5500]">
          {createdBookingId}
        </div>
      </div>

      <p className="text-sm text-neutral-300 leading-relaxed">
        Thank you, <strong>{customerName}</strong>! Your service slot for your{' '}
        <strong>{selectedBrand} {selectedModel}</strong> has been scheduled for{' '}
        <strong>{selectedDate}</strong> ({selectedTimeSlot}). Our Master Service Advisor will
        contact you on <strong>{customerPhone}</strong>.
      </p>

      {/* Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4">
        <button
          onClick={() => navigate(`/service/${createdBookingId}`)}
          className="py-3 px-4 rounded-xl bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-tech font-bold text-xs uppercase tracking-wider shadow-lg shadow-[#ff5500]/30 transition-all flex items-center justify-center gap-2"
        >
          <Car className="w-4 h-4" />
          <span>Track Live Service Status</span>
        </button>

        <a
          href={whatsappLinkFor(`Hello ${BRAND_INFO.name}, I have booked service ${createdBookingId} for my ${selectedBrand} ${selectedModel}.`)}
          target="_blank"
          rel="noopener noreferrer"
          className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-tech font-bold text-xs uppercase tracking-wider shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center gap-2"
        >
          <Phone className="w-4 h-4" />
          <span>WhatsApp Confirmation</span>
        </a>

        <button
          onClick={handleDownloadICS}
          className="py-3 px-4 rounded-xl bg-[#171719] hover:bg-white/10 text-neutral-200 border border-white/10 font-tech font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2"
        >
          <CalendarPlus className="w-4 h-4 text-neutral-400" />
          <span>Add to Calendar (.ics)</span>
        </button>

        <button
          onClick={() => navigate('/dashboard/bookings')}
          className="py-3 px-4 rounded-xl bg-[#171719] hover:bg-white/10 text-neutral-200 border border-white/10 font-tech font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2"
        >
          <User className="w-4 h-4 text-neutral-400" />
          <span>View in Customer Garage</span>
        </button>
      </div>
    </motion.div>
  );
};
