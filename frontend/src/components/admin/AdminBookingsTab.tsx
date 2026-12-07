import { useState } from 'react';
import { Search, Filter, ArrowUpRight } from 'lucide-react';
import { AdminAdvanceModal } from './AdminAdvanceModal';
import { Booking, ServiceStatus } from '../../types';
import { ServiceStateMachine, LIFECYCLE_STAGES } from '../../services/serviceStateMachine';
import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminBookingsTab = ({ m }: { m: AdminDashboardModel }) => {
  const { allowed, navigate, technicians, jobCards, searchQuery, setSearchQuery, statusFilter, setStatusFilter, handleConvertToJobCard, handleStatusChange, handleAssignTechnician, handleAssignBay, filteredBookings, invoices, bays } = m;
  const activeBays = bays.filter((bay) => bay.active !== false);
  const [advanceFor, setAdvanceFor] = useState<Booking | null>(null);
  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-6">
      {/* Controls: Search & Status Filter */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between items-stretch sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by booking ID, customer, car or reg. number"
            aria-label="Search bookings"
            className="w-full bg-black/40 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-white/40"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter aria-hidden="true" className="w-4 h-4 text-neutral-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-tech"
          >
            <option value="all">All statuses</option>
            <option value="booking_confirmed">Booking Confirmed</option>
            <option value="inspection">Inspection</option>
            <option value="quote_sent">Quote Sent</option>
            <option value="work_in_progress">Work In Progress</option>
            <option value="quality_check">Quality Check</option>
            <option value="ready_for_pickup">Ready for Pickup</option>
            <option value="completed">Completed</option>
          </select>
        </div>
      </div>

      {/* Bookings Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-neutral-500 font-medium whitespace-nowrap">
              <th scope="col" className="py-2.5 px-3 font-medium">Booking</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Customer</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Vehicle & service</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Bay</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Technician</th>
              <th scope="col" className="py-2.5 px-3 font-medium">Status</th>
              <th scope="col" className="py-2.5 px-3 font-medium text-right">Total</th>
              <th scope="col" className="py-2.5 px-3 font-medium text-right"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filteredBookings.map((b) => (
              <tr key={b.id} className="hover:bg-white/5 transition-colors">
                <td className="py-3.5 px-3">
                  <span className="font-mono font-semibold text-[#ff5500] block whitespace-nowrap">{b.id}</span>
                  <span className="text-[11px] text-neutral-500 font-tech">{b.serviceDate}</span>
                </td>
                <td className="py-3.5 px-3">
                  <strong className="text-white block">{b.customerName}</strong>
                  <span className="text-neutral-400 text-[11px] font-mono">{b.customerPhone}</span>
                  {(b.customerDue ?? 0) > 0 && (
                    <span className="mt-1 inline-block px-1.5 py-0.5 rounded bg-red-500/15 text-red-300 text-[10px] font-bold" title="Still owed on earlier bills">₹{b.customerDue!.toLocaleString('en-IN')} due</span>
                  )}
                  {(b.customerWaived ?? 0) > 0 && (
                    <span className="mt-1 ml-1 inline-block px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-bold" title="The owner waived money for this customer before">₹{b.customerWaived!.toLocaleString('en-IN')} waived before</span>
                  )}
                  {(b.advanceMissing ?? 0) > 0 && (
                    <span className="mt-1 ml-1 inline-block px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-bold" title="Collect this before work starts">Advance ₹{b.advanceMissing!.toLocaleString('en-IN')} needed</span>
                  )}
                </td>
                <td className="py-3.5 px-3">
                  <span className="text-white block font-medium">
                    {b.vehicleBrand} {b.vehicleModel}
                  </span>
                  <span className="text-neutral-400 text-[11px] block">
                    <span className="font-mono">{b.vehicleRegNumber || 'Reg pending'}</span> · {b.serviceName}
                  </span>
                </td>

                {/* Bay Select */}
                <td className="py-3.5 px-3">
                  <select
                    value={b.bayNumber || activeBays[0]?.name || ''}
                    onChange={(e) => handleAssignBay(b.id, e.target.value)}
                    disabled={!allowed.bookings}
                    aria-label={`Bay for booking ${b.id}`}
                    className="bg-black/60 border border-white/10 rounded px-2 py-1 text-white font-tech text-[11px]"
                  >
                    {b.bayNumber && !activeBays.some((bay) => bay.name === b.bayNumber) && (
                      <option value={b.bayNumber}>{b.bayNumber}</option>
                    )}
                    {activeBays.map((bay) => (
                      <option key={bay.id} value={bay.name}>{bay.name} ({bay.type})</option>
                    ))}
                  </select>
                </td>

                {/* Tech Select */}
                <td className="py-3.5 px-3">
                  <select
                    value={b.technicianId || 'tech-1'}
                    onChange={(e) => handleAssignTechnician(b.id, e.target.value)}
                    disabled={!allowed.bookings}
                    aria-label={`Technician for booking ${b.id}`}
                    className="bg-black/60 border border-white/10 rounded px-2 py-1 text-white font-tech text-[11px]"
                  >
                    {technicians.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </td>

                {/* Status Select */}
                <td className="py-3.5 px-3">
                  <select
                    value={ServiceStateMachine.normalizeStatus(b.status)}
                    onChange={(e) => handleStatusChange(b.id, e.target.value as ServiceStatus)}
                    disabled={!allowed.bookings && !allowed.jobCards}
                    aria-label={`Status of booking ${b.id}`}
                    className={`max-w-[170px] border rounded px-2 py-1 text-[11px] font-tech font-semibold ${
                      ServiceStateMachine.normalizeStatus(b.status) === 'COMPLETED'
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                        : ServiceStateMachine.normalizeStatus(b.status) === 'WORK_IN_PROGRESS'
                        ? 'bg-[#ff5500]/20 text-[#ff5500] border-[#ff5500]/40'
                        : 'bg-black/60 text-white border-white/15'
                    }`}
                  >
                    {LIFECYCLE_STAGES.map((stage) => {
                      const current = ServiceStateMachine.normalizeStatus(b.status);
                      return (
                        <option
                          key={stage.status}
                          value={stage.status}
                          disabled={!ServiceStateMachine.canTransition(current, stage.status)}
                        >
                          {String(stage.step).padStart(2, '0')}. {stage.label}
                        </option>
                      );
                    })}
                  </select>
                </td>

                <td className="py-3.5 px-3 text-right font-mono font-semibold text-white whitespace-nowrap">
                  ₹{b.priceBreakdown.grandTotal.toLocaleString('en-IN')}
                  {(b.advancePaid ?? 0) > 0 && <span className="block text-[10px] text-emerald-400 font-normal">₹{b.advancePaid!.toLocaleString('en-IN')} advance</span>}
                </td>

                <td className="py-3.5 px-3">
                  <div className="flex items-center justify-end gap-1.5">
                    {(allowed.bookings || jobCards.some((j) => j.bookingId === b.id)) && <button
                      onClick={() => handleConvertToJobCard(b)}
                      className="px-2.5 py-1 rounded-lg bg-[#ff5500]/15 hover:bg-[#ff5500]/25 text-[#ff5500] hover:text-white border border-[#ff5500]/30 font-tech text-[11px] font-bold transition-colors whitespace-nowrap"
                      title="Generate workshop job card"
                    >
                      {jobCards.some((j) => j.bookingId === b.id) ? 'Job Card ✓' : '+ Job Card'}
                    </button>}
                    {allowed.invoices && !invoices.some((i) => i.bookingId === b.id && i.paymentStatus !== 'void') && <button
                      type="button"
                      onClick={() => setAdvanceFor(b)}
                      className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-300 hover:text-white font-tech text-[11px] font-bold whitespace-nowrap"
                      title="Money taken before the bill is made"
                    >
                      + Advance
                    </button>}
                    <button
                      onClick={() => navigate(`/service/${b.id}`)}
                      className="p-1.5 rounded bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white"
                      title="View live tracker"
                      aria-label={`Open live tracker for ${b.id}`}
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {advanceFor && <AdminAdvanceModal booking={advanceFor} onClose={() => setAdvanceFor(null)} />}
    </div>
  );
};
