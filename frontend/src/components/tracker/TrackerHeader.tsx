import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clock, MessageSquare, User } from 'lucide-react';
import { ServiceStatus } from '../../types';
import { BRAND_INFO } from '../../data/automotiveData';
import { LIFECYCLE_STAGES } from '../../services/serviceStateMachine';
import { JobCardShareButtons } from '../payment/JobCardShareButtons';
import { type ServiceTrackerModel } from './useServiceTracker';

const STAGES = LIFECYCLE_STAGES.filter((s) => s.status !== 'CANCELLED');

/** Car, reference, current stage and contact actions at the top of the tracker. */
export const TrackerHeader = ({ m }: { m: ServiceTrackerModel }) => {
  const { booking, technician, isStaff, restricted, normalizedStatus, handleAdvanceStatus, handleSetStatus } = m;
  if (!booking) return null;

  const cancelled = normalizedStatus === 'CANCELLED';
  const stageIdx = Math.max(0, STAGES.findIndex((s) => s.status === normalizedStatus));
  const stage = STAGES[stageIdx];
  const pct = cancelled ? 0 : Math.round(((stageIdx + 1) / STAGES.length) * 100);
  const done = normalizedStatus === 'COMPLETED';

  return (
    <header className="space-y-4">
      <Link to="/track" className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors">
        <ArrowLeft aria-hidden="true" className="w-3.5 h-3.5" />
        Track another booking
      </Link>

      <div className="bg-[#121214] border border-white/[0.06] rounded-xl overflow-hidden">
        {/* Car and reference */}
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="eyebrow">Service tracker</p>
            <h1 className="text-3xl sm:text-4xl text-white leading-tight mt-1">
              {booking.vehicleBrand} {booking.vehicleModel}
            </h1>
            <p className="text-sm text-neutral-400 mt-2 flex flex-wrap gap-x-2 gap-y-1">
              {booking.vehicleVariant && <span>{booking.vehicleVariant}</span>}
              {booking.vehicleRegNumber && <span className="font-mono text-neutral-300">{booking.vehicleRegNumber}</span>}
              <span aria-hidden="true">·</span>
              <span>
                Booking <span className="font-mono text-neutral-300">{booking.id}</span>
              </span>
              {booking.jobCardNumber && (
                <span>
                  · Job card <span className="font-mono text-neutral-300">{booking.jobCardNumber}</span>
                </span>
              )}
            </p>
            {booking.jobCardId && booking.jobCardNumber && (
              <div className="mt-3">
                <JobCardShareButtons jobCardId={booking.jobCardId} jobCardNumber={booking.jobCardNumber}
                  customerName={booking.customerName} customerPhone={booking.customerPhone} />
              </div>
            )}
          </div>
          <a
            href={`https://wa.me/${BRAND_INFO.whatsappNumber}?text=${encodeURIComponent(`Hi, I have a question about booking ${booking.id}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-300 border border-emerald-500/30 text-sm transition-colors"
          >
            <MessageSquare aria-hidden="true" className="w-4 h-4" />
            Ask on WhatsApp
          </a>
        </div>

        {/* Where is my car */}
        <div className="px-5 sm:px-6 py-5 border-t border-white/[0.06] grid gap-5 md:grid-cols-[1.6fr_1fr_1fr]">
          <div>
            <p className="text-xs text-neutral-500">Current stage</p>
            <p className={`mt-1 text-lg font-semibold font-tech ${cancelled ? 'text-red-400' : done ? 'text-emerald-400' : 'text-white'}`}>
              {cancelled ? 'Cancelled' : stage.label}
            </p>
            {!cancelled && (
              <>
                <div
                  className="mt-3 h-1.5 rounded-full bg-white/[0.08] overflow-hidden"
                  role="progressbar"
                  aria-label="Service progress"
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className={`h-full rounded-full ${done ? 'bg-emerald-500' : 'bg-[#ff5500]'}`} style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-1.5 text-[11px] text-neutral-500 tabular-nums">
                  Step {stageIdx + 1} of {STAGES.length}
                  {booking.bayNumber && ` · ${booking.bayNumber}`}
                </p>
              </>
            )}
          </div>

          <div className="flex items-start gap-3">
            {technician?.avatar ? (
              <img src={technician.avatar} alt="" className="w-9 h-9 rounded-full object-cover border border-white/10" />
            ) : (
              <span className="w-9 h-9 rounded-full bg-white/[0.06] flex items-center justify-center">
                <User aria-hidden="true" className="w-4 h-4 text-neutral-500" />
              </span>
            )}
            <div>
              <p className="text-xs text-neutral-500">Technician</p>
              <p className="mt-0.5 text-sm text-white">{technician?.name ?? 'Not assigned yet'}</p>
              {technician && <p className="text-[11px] text-amber-400">★ {technician.rating}</p>}
            </div>
          </div>

          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-full bg-white/[0.06] flex items-center justify-center">
              <Clock aria-hidden="true" className="w-4 h-4 text-neutral-500" />
            </span>
            <div>
              <p className="text-xs text-neutral-500">Estimated delivery</p>
              <p className="mt-0.5 text-sm text-white">{booking.deliveryTimestamp || 'To be confirmed'}</p>
            </div>
          </div>
        </div>

        {/* Part 3: the customer sees what to pay before work starts */}
        {!isStaff && booking.advanceRequirement && !booking.advanceRequirement.workStarted && !booking.advanceRequirement.canStart && (
          <p role="status" className="px-5 sm:px-6 py-3 border-t border-amber-500/20 bg-amber-500/[0.06] text-sm text-amber-300">
            ₹{(booking.advanceRequirement.missing + booking.advanceRequirement.oldDuesTotal).toLocaleString('en-IN')} advance needed to start work
            {booking.advanceRequirement.paid > 0 && ` (₹${booking.advanceRequirement.paid.toLocaleString('en-IN')} paid)`}. Please pay at the workshop or to our driver.
          </p>
        )}

        {/* Staff controls */}
        {isStaff && !restricted && (
          <div className="px-5 sm:px-6 py-3 border-t border-white/[0.06] bg-white/[0.02] flex flex-wrap items-center gap-2 text-xs">
            <span className="text-neutral-500 mr-1">Staff controls</span>
            <button
              onClick={handleAdvanceStatus}
              className="px-3 py-1.5 rounded-lg bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold transition-colors flex items-center gap-1"
            >
              Next stage
              <ArrowRight aria-hidden="true" className="w-3.5 h-3.5" />
            </button>
            <select
              value={normalizedStatus}
              onChange={(e) => handleSetStatus(e.target.value as ServiceStatus)}
              aria-label="Set stage"
              className="bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-white"
            >
              {STAGES.map((s) => (
                <option key={s.status} value={s.status}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </header>
  );
};
