import React from 'react';
import { useNavigate } from 'react-router-dom';
import { m as motion } from 'motion/react';
import { CheckCircle2, Car, ExternalLink } from 'lucide-react';
import { BRAND_INFO } from '../../data/automotiveData';
import { whatsappLinkFor } from '../../config/brand';
import { BookingFormData } from '../../types';

interface Props {
  booking: { id: string; data: BookingFormData };
  onBookAnother: () => void;
}

/** Shown after a quick booking is sent. */
export const QuickBookingSuccess: React.FC<Props> = ({ booking, onBookAnother }) => {
  const navigate = useNavigate();
  const { id, data } = booking;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      className="text-center py-8"
    >
      <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto mb-5 shadow-xl">
        <CheckCircle2 className="w-9 h-9" />
      </div>

      <span className="inline-block px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-tech text-[#ff5500] font-bold uppercase mb-2">
        Booking received • ID {id}
      </span>

      <h3 className="text-2xl sm:text-3xl font-display font-extrabold text-white mb-3">Thank you! Your booking is in.</h3>

      <p className="text-sm text-neutral-300 max-w-md mx-auto leading-relaxed mb-8">
        <strong className="text-white">{data.fullName}</strong>, we have your{' '}
        <strong className="text-white">{data.vehicleBrand} {data.vehicleModel}</strong> down for{' '}
        <strong className="text-[#ff5500]">{data.serviceRequired}</strong> on{' '}
        <strong className="text-white">{data.preferredDate}</strong> ({data.preferredTime}). We will call you to confirm.
      </p>

      <div className="p-5 rounded-2xl bg-white/3 border border-white/8 text-left max-w-lg mx-auto mb-8 space-y-2 text-xs font-tech">
        <div className="flex justify-between gap-4 py-1 border-b border-white/5">
          <span className="text-neutral-400">Your phone:</span>
          <span className="text-white font-semibold">{data.phone}</span>
        </div>
        <div className="flex justify-between gap-4 py-1 border-b border-white/5">
          <span className="text-neutral-400">Workshop:</span>
          <span className="text-white font-semibold text-right">{BRAND_INFO.name}, {BRAND_INFO.locality}</span>
        </div>
        <div className="flex justify-between gap-4 py-1 border-b border-white/5">
          <span className="text-neutral-400">Free with your service:</span>
          <span className="text-emerald-400 font-semibold">40-point check</span>
        </div>
        {data.additionalNotes && (
          <div className="py-1">
            <span className="text-neutral-400 block mb-0.5">Notes:</span>
            <span className="text-neutral-300 italic">{data.additionalNotes}</span>
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
        <button
          onClick={() => navigate(`/service/${id}`)}
          className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-tech font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
        >
          <Car className="w-4 h-4" />
          <span>Track your service</span>
        </button>

        <a
          href={whatsappLinkFor(`Hello ${BRAND_INFO.name}, I just booked a service (booking ID ${id}) for my ${data.vehicleBrand} ${data.vehicleModel}.`)}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-tech font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 transition-all"
        >
          <span>Message us on WhatsApp</span>
          <ExternalLink className="w-4 h-4" />
        </a>

        <button
          onClick={onBookAnother}
          className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-neutral-300 hover:text-white font-tech text-xs uppercase tracking-wider border border-white/10 transition-colors"
        >
          Book another car
        </button>
      </div>
    </motion.div>
  );
};
