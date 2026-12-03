import React from 'react';
import { AnimatePresence } from 'motion/react';
import { Car, FileText, MessageSquare, ArrowRight, Activity, Layers, FileCheck } from 'lucide-react';
import { ServiceStatus } from '../types';
import { BRAND_INFO } from '../data/automotiveData';
import { LIFECYCLE_STAGES } from '../services/serviceStateMachine';
import { useServiceTracker } from './tracker/useServiceTracker';
import { TrackerTimelineTab } from './tracker/TrackerTimelineTab';
import { TrackerInspectionTab } from './tracker/TrackerInspectionTab';
import { TrackerQuotationTab } from './tracker/TrackerQuotationTab';
import { TrackerInvoiceTab } from './tracker/TrackerInvoiceTab';
import { TrackerPaymentModal } from './tracker/TrackerPaymentModal';
import { TrackerChangeRequestModal } from './tracker/TrackerChangeRequestModal';

export const ServiceTracker: React.FC = () => {
  const m = useServiceTracker();
  const { navigate, booking, invoice, inspection, quotation, technician, isLoading, isStaff, activeTab, setActiveTab, showPaymentModal, showChangeModal, currentId, normalizedStatus, handleAdvanceStatus, handleSetStatus, invoicePaid } = m;

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-neutral-400 text-sm font-tech">
        Loading booking...
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center text-neutral-400">
        <Car className="w-10 h-10 text-neutral-600 mb-5" />
        <h2 className="text-3xl text-white mb-3">Booking not found</h2>
        <p className="text-sm max-w-md mb-8">
          We could not find a booking with reference "{currentId}". Check the ID and try again.
        </p>
        <button
          onClick={() => navigate('/track')}
          className="px-7 py-3 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold text-sm transition-colors"
        >
          Track another booking
        </button>
      </div>
    );
  }


  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-24 space-y-8">
      {/* Top Banner Card: Vehicle & Bay Info */}
      <div className="bg-[#141416] border border-white/[0.06] rounded-2xl p-7 sm:p-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          {/* Vehicle & Customer Info */}
          <div>
            <div className="flex items-center gap-3 mb-4">
              <span className="w-7 h-px bg-[#ff5500]" />
              <span className="eyebrow">Live service tracker</span>
            </div>
            <h1 className="text-4xl sm:text-5xl text-white leading-[1.05]">
              {booking.vehicleBrand} {booking.vehicleModel}
            </h1>
            <div className="flex flex-wrap items-center gap-2 mt-4">
              <span className="px-3 py-1 rounded-full border border-white/15 text-xs font-mono text-neutral-200">
                {booking.id}
              </span>
              {booking.bayNumber && (
                <span className="px-3 py-1 rounded-full border border-white/15 text-xs text-neutral-300">
                  {booking.bayNumber}
                </span>
              )}
              {booking.jobCardNumber && (
                <span className="px-3 py-1 rounded-full border border-white/15 text-xs font-mono text-neutral-300">
                  Job card {booking.jobCardNumber}
                </span>
              )}
            </div>
            <p className="text-sm text-neutral-400 mt-3">
              {booking.vehicleVariant} • Reg: <strong className="text-neutral-200 font-mono">{booking.vehicleRegNumber}</strong> • Owner: <strong className="text-white">{booking.customerName}</strong>
            </p>
          </div>

          {/* Master Tech Card & Estimated Completion */}
          <div className="flex flex-wrap items-center gap-5 p-5 rounded-2xl border border-white/10">
            {technician && (
              <div className="flex items-center gap-3">
                <img
                  src={technician.avatar}
                  alt={technician.name}
                  className="w-12 h-12 rounded-full object-cover border-2 border-[#ff5500]/40 shadow"
                />
                <div>
                  <span className="text-[11px] text-neutral-400 font-tech block">
                    Assigned Master Technician
                  </span>
                  <h4 className="font-bold text-sm text-white">{technician.name}</h4>
                  <span className="text-xs text-amber-400 font-tech">★ {technician.rating} Rating</span>
                </div>
              </div>
            )}

            <div className="h-10 w-px bg-white/10 hidden sm:block" />

            <div>
              <span className="text-[11px] text-neutral-400 font-tech block">
                Estimated Delivery
              </span>
              <span className="text-sm font-semibold text-white font-tech">
                {booking.deliveryTimestamp || 'To be confirmed'}
              </span>
              {booking.deliveryTimestamp && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-400 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>On Schedule</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Live Simulator & Communication Actions */}
        <div className="mt-6 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
          {isStaff ? (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-tech text-neutral-400 text-[11px]">
              Workflow Controls (staff):
            </span>
            <button
              onClick={handleAdvanceStatus}
              className="px-3 py-1.5 rounded bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-tech text-[11px] font-bold transition-colors shadow flex items-center gap-1"
            >
              <span>Advance Stage</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <select
              value={normalizedStatus}
              onChange={(e) => handleSetStatus(e.target.value as ServiceStatus)}
              className="bg-black/60 border border-white/15 rounded px-2.5 py-1.5 text-white font-tech text-xs"
            >
              {LIFECYCLE_STAGES.filter((s) => s.status !== 'CANCELLED').map((s) => (
                <option key={s.status} value={s.status}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <a
              href={`https://wa.me/${BRAND_INFO.whatsappNumber}?text=Inquiry%20regarding%20booking%20${booking.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 font-tech text-xs transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Service Advisor WhatsApp</span>
            </a>
          </div>
        </div>
      </div>

      {/* Tabs Header */}
      <div className="flex border-b border-white/10 gap-2 overflow-x-auto pb-1">
        {[
          { id: 'timeline', label: '11-Step Lifecycle Pipeline', icon: Layers },
          { id: 'inspection', label: 'Digital Vehicle Inspection Report', icon: Activity },
          { id: 'quotation', label: 'Quotation & Scope Approval', icon: FileCheck },
          { id: 'invoice', label: 'Official GST Invoice & Payment', icon: FileText }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-3 font-tech text-xs border-b-2 transition-all shrink-0 ${
                isActive
                  ? 'border-[#ff5500] text-white font-bold bg-white/5'
                  : 'border-transparent text-neutral-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-[#ff5500]' : 'text-neutral-500'}`} />
              <span>{tab.label}</span>
              {tab.id === 'quotation' && quotation?.status === 'pending' && (
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              )}
              {tab.id === 'invoice' && !invoicePaid && (
                <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-400 text-[11px] font-bold">
                  DUE
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB CONTENT 1: TIMELINE */}
      {activeTab === 'timeline' && <TrackerTimelineTab m={m} />}

      {/* TAB CONTENT 2: DIGITAL INSPECTION REPORT */}
      {activeTab === 'inspection' && inspection && <TrackerInspectionTab m={m} />}

      {/* TAB CONTENT 3: QUOTATION & APPROVAL */}
      {activeTab === 'quotation' && <TrackerQuotationTab m={m} />}

      {/* TAB CONTENT 4: INVOICE & PAYMENT */}
      {activeTab === 'invoice' && invoice && <TrackerInvoiceTab m={m} />}

      {/* MOCK PAYMENT MODAL */}
      <AnimatePresence>
        {showPaymentModal && invoice && <TrackerPaymentModal m={m} />}
      </AnimatePresence>

      {/* REQUEST REVISION MODAL */}
      <AnimatePresence>
        {showChangeModal && <TrackerChangeRequestModal m={m} />}
      </AnimatePresence>
    </div>
  );
};
