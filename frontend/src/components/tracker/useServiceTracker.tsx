import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AdvanceRequirement, Booking, ServiceStatus, InspectionReport, Quotation, Technician, Invoice, ServiceLifecycleStatus } from '../../types';
import { BookingService } from '../../services/bookingService';
import { AuthService } from '../../services/authService';
import { ApiError, reportError } from '../../services/apiClient';
import { ServiceStateMachine, LIFECYCLE_STAGES } from '../../services/serviceStateMachine';
import { JobCardService } from '../../services/jobCardService';
import { isClosed } from '../../services/paymentService';
import { useDialogA11y } from '../a11y';
import { can } from '../../services/permissions';



/** State, data loading and handlers for ServiceTracker. Panels receive the returned model. */
export function useServiceTracker() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const navigate = useNavigate();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [inspection, setInspection] = useState<InspectionReport | undefined>(undefined);
  const [quotation, setQuotation] = useState<Quotation | undefined>(undefined);
  const [technician, setTechnician] = useState<Technician | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);
  const [restricted, setRestricted] = useState(false);
  const currentUser = AuthService.getCurrentUser();
  const isStaff = currentUser?.role === 'technician' || can(currentUser, 'jobcards.manage');
  const [activeTab, setActiveTab] = useState<'timeline' | 'inspection' | 'quotation' | 'invoice'>('timeline');

  // Quotation approval state
  const [quoteSuccessMsg, setQuoteSuccessMsg] = useState<string | null>(null);

  // Payment modal (the paying itself lives in PayInvoicePanel)
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  // Request change modal
  const [showChangeModal, setShowChangeModal] = useState(false);

  // Counter handover pop-up (payment now + credit approval when money is still owed)
  // Part 3: work can't start until the advance is in (the server answered ADVANCE_NEEDED).
  const [advanceGate, setAdvanceGate] = useState<{ requirement: AdvanceRequirement; target: ServiceLifecycleStatus } | null>(null);
  const [handover, setHandover] = useState<{ deliveryType: 'workshop_pickup' | 'doorstep_delivery' } | null>(null);
  const paymentDialogRef = useDialogA11y<HTMLDivElement>(showPaymentModal && invoice !== null, () => setShowPaymentModal(false));
  const changeDialogRef = useDialogA11y<HTMLDivElement>(showChangeModal, () => setShowChangeModal(false));
  const [changeNotes, setChangeNotes] = useState('');
  const [changeSubmitted, setChangeSubmitted] = useState(false);

  const currentId = bookingId ?? '';

  const loadData = async () => {
    try {
      const t = await BookingService.fetchTracking(currentId);
      setBooking(t.booking);
      setRestricted(!!t.restricted);
      setInspection(t.inspection ?? undefined);
      setQuotation(t.quotation ?? undefined);
      setTechnician(t.technician ?? undefined);
      setInvoice(t.invoice ?? null);
    } catch {
      setBooking(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    setIsLoading(true);
    loadData();
  }, [currentId]);

  // Normalized Status and Stage index
  const normalizedStatus: ServiceLifecycleStatus = useMemo(() => {
    if (!booking) return 'BOOKING_CONFIRMED';
    return ServiceStateMachine.normalizeStatus(booking.status);
  }, [booking]);

  const currentStageIndex = useMemo(() => {
    const idx = LIFECYCLE_STAGES.findIndex((s) => s.status === normalizedStatus);
    return idx !== -1 ? idx : 0;
  }, [normalizedStatus]);

  // Moves the booking to another stage (staff only; the server enforces the allowed transitions).
  const moveToStage = async (target: ServiceLifecycleStatus) => {
    if (!booking) return;
    if (target === 'OUT_FOR_DELIVERY' || target === 'COMPLETED') {
      // Dispatch/handover also deducts stock and frees the bay, so it goes through the job card.
      if (!can(currentUser, 'jobcards.manage') || !booking.jobCardId) {
        throw new Error('Only the workshop office can dispatch or complete a delivery.');
      }
      if (target === 'COMPLETED') {
        // Handing the car over needs the bill settled, or the owner's credit approval: the pop-up handles both.
        setHandover({ deliveryType: normalizedStatus === 'OUT_FOR_DELIVERY' ? 'doorstep_delivery' : 'workshop_pickup' });
        return;
      }
      await JobCardService.deliverVehicle(booking.jobCardId, 'doorstep_delivery');
    } else {
      await BookingService.updateBookingStatus(booking.id, target);
    }
    await loadData();
  };

  /** Move, and when the server asks for an advance first, open the advance dialog instead of an error. */
  const tryMove = async (target: ServiceLifecycleStatus) => {
    try {
      await moveToStage(target);
      setAdvanceGate(null);
    } catch (err) {
      if (err instanceof ApiError && err.requirement) setAdvanceGate({ requirement: err.requirement, target });
      else reportError(err);
    }
  };

  const handleAdvanceStatus = async () => {
    const allowed = ServiceStateMachine.getAllowedTransitions(normalizedStatus);
    await tryMove(allowed.length > 0 ? allowed[0] : 'COMPLETED');
  };

  const handleSetStatus = async (status: ServiceStatus) => {
    await tryMove(ServiceStateMachine.normalizeStatus(status));
  };

  /** After recording the advance (or the owner's override): reload and try the stage move again. */
  const retryAfterAdvance = async () => {
    const target = advanceGate?.target;
    setAdvanceGate(null);
    await loadData();
    if (target) await tryMove(target);
  };

  // Customer Quotation Approval Workflow (server moves the job to WORK_IN_PROGRESS and notifies the team)
  const handleApproveQuotation = async () => {
    if (!booking) return;
    try {
      const quote = await BookingService.updateQuotationStatus(booking.id, 'approved');
      const need = quote.advanceNeeded;
      setQuoteSuccessMsg(
        need
          ? `Quotation approved. Please pay ₹${(need.missing + need.oldDuesTotal).toLocaleString('en-IN')} advance so we can start work.`
          : 'Quotation approved! Genuine parts reserved and workshop team has commenced work.',
      );
      setTimeout(() => setQuoteSuccessMsg(null), 5000);
      await loadData();
    } catch (err) {
      reportError(err);
    }
  };

  const handleSubmitScopeRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking || !changeNotes.trim()) return;

    try {
      await BookingService.updateQuotationStatus(booking.id, 'changes_requested', changeNotes);
      setChangeSubmitted(true);
      setTimeout(() => {
        setShowChangeModal(false);
        setChangeSubmitted(false);
        setChangeNotes('');
        loadData();
      }, 2000);
    } catch (err) {
      reportError(err);
    }
  };

  // Razorpay confirmed the payment: show the paid invoice.
  const handleInvoicePaid = async () => {
    await loadData();
    setShowPaymentModal(false);
  };

  const invoicePaid = !!invoice && isClosed(invoice);
  const remainingBalance = invoice?.remainingAmount ?? (invoice ? invoice.total - (invoice.paidAmount || 0) : 0);


  return {
    bookingId,
    navigate,
    booking,
    setBooking,
    invoice,
    setInvoice,
    inspection,
    setInspection,
    quotation,
    setQuotation,
    technician,
    setTechnician,
    isLoading,
    setIsLoading,
    restricted,
    currentUser,
    isStaff,
    activeTab,
    setActiveTab,
    quoteSuccessMsg,
    setQuoteSuccessMsg,
    showPaymentModal,
    setShowPaymentModal,
    showChangeModal,
    setShowChangeModal,
    handover,
    setHandover,
    advanceGate,
    setAdvanceGate,
    retryAfterAdvance,
    paymentDialogRef,
    changeDialogRef,
    changeNotes,
    setChangeNotes,
    changeSubmitted,
    setChangeSubmitted,
    currentId,
    loadData,
    normalizedStatus,
    currentStageIndex,
    moveToStage,
    handleAdvanceStatus,
    handleSetStatus,
    handleApproveQuotation,
    handleSubmitScopeRevision,
    handleInvoicePaid,
    invoicePaid,
    remainingBalance,
  };
}

export type ServiceTrackerModel = ReturnType<typeof useServiceTracker>;
