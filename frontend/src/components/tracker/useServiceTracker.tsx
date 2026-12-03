import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Booking, ServiceStatus, InspectionReport, Quotation, Technician, Invoice, ServiceLifecycleStatus } from '../../types';
import { BookingService } from '../../services/bookingService';
import { AuthService } from '../../services/authService';
import { reportError } from '../../services/apiClient';
import { BRAND_INFO } from '../../data/automotiveData';
import { ServiceStateMachine, LIFECYCLE_STAGES } from '../../services/serviceStateMachine';
import { InvoiceService } from '../../services/invoiceService';
import { JobCardService } from '../../services/jobCardService';
import { useDialogA11y } from '../a11y';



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
  const isStaff = currentUser?.role === 'admin' || currentUser?.role === 'technician';
  const [activeTab, setActiveTab] = useState<'timeline' | 'inspection' | 'quotation' | 'invoice'>('timeline');

  // Quotation approval state
  const [quoteSuccessMsg, setQuoteSuccessMsg] = useState<string | null>(null);

  // Mock Payment Modal State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Card' | 'Net Banking' | 'Cash at Counter'>('UPI');
  const [paymentMode, setPaymentMode] = useState<'full' | 'partial'>('full');
  const [customPayAmount, setCustomPayAmount] = useState<number>(0);
  const [cardNumber, setCardNumber] = useState('4532 •••• •••• 8842');
  const [cardExpiry, setCardExpiry] = useState('08/29');
  const [cardCvv, setCardCvv] = useState('742');
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [paymentTxnId, setPaymentTxnId] = useState<string>('');
  const [upiCopied, setUpiCopied] = useState(false);

  // Request change modal
  const [showChangeModal, setShowChangeModal] = useState(false);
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
      if (t.invoice) {
        setCustomPayAmount(t.invoice.remainingAmount ?? t.invoice.total);
      }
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
      // Dispatch/handover also deducts stock, frees the bay and settles the invoice, so it goes through the job card.
      if (currentUser?.role !== 'admin' || !booking.jobCardId) {
        throw new Error('Only the workshop admin can dispatch or complete a delivery.');
      }
      const doorstep = target === 'OUT_FOR_DELIVERY' || normalizedStatus === 'OUT_FOR_DELIVERY';
      await JobCardService.deliverVehicle(booking.jobCardId, doorstep ? 'doorstep_delivery' : 'workshop_pickup');
    } else {
      await BookingService.updateBookingStatus(booking.id, target);
    }
    await loadData();
  };

  const handleAdvanceStatus = async () => {
    const allowed = ServiceStateMachine.getAllowedTransitions(normalizedStatus);
    const nextStatus = allowed.length > 0 ? allowed[0] : 'COMPLETED';
    try {
      await moveToStage(nextStatus);
    } catch (err) {
      reportError(err);
    }
  };

  const handleSetStatus = async (status: ServiceStatus) => {
    try {
      await moveToStage(ServiceStateMachine.normalizeStatus(status));
    } catch (err) {
      reportError(err);
    }
  };

  // Customer Quotation Approval Workflow (server moves the job to WORK_IN_PROGRESS and notifies the team)
  const handleApproveQuotation = async () => {
    if (!booking) return;
    try {
      await BookingService.updateQuotationStatus(booking.id, 'approved');
      setQuoteSuccessMsg('Quotation approved! Genuine parts reserved and workshop team has commenced work.');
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

  // Payment (simulated by the server; no real gateway). The ref stops a double click from sending two
  // payments before the button re-renders as disabled; the server also locks the invoice while paying.
  const payingRef = useRef(false);
  const handleExecutePayment = async () => {
    if (!invoice || !booking || payingRef.current || paymentSuccess) return;
    payingRef.current = true;
    setIsProcessingPayment(true);

    const amountToPay = paymentMode === 'full' ? (invoice.remainingAmount ?? invoice.total) : customPayAmount;
    const generatedTxn = `TXN-TORQX-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;

    try {
      const result = await InvoiceService.payInvoice(invoice.id, paymentMethod, amountToPay, generatedTxn);
      if (result.success) {
        setPaymentTxnId(generatedTxn);
        setPaymentSuccess(true);
        await loadData();
        setTimeout(() => {
          setPaymentSuccess(false);
          setShowPaymentModal(false);
        }, 3000);
      }
    } catch (err) {
      reportError(err);
    } finally {
      payingRef.current = false;
      setIsProcessingPayment(false);
    }
  };

  const copyUpiId = () => {
    navigator.clipboard?.writeText(BRAND_INFO.upiId);
    setUpiCopied(true);
    setTimeout(() => setUpiCopied(false), 2000);
  };

  const invoicePaid = invoice?.paymentStatus === 'paid';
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
    paymentMethod,
    setPaymentMethod,
    paymentMode,
    setPaymentMode,
    customPayAmount,
    setCustomPayAmount,
    cardNumber,
    setCardNumber,
    cardExpiry,
    setCardExpiry,
    cardCvv,
    setCardCvv,
    selectedBank,
    setSelectedBank,
    isProcessingPayment,
    setIsProcessingPayment,
    paymentSuccess,
    setPaymentSuccess,
    paymentTxnId,
    setPaymentTxnId,
    upiCopied,
    setUpiCopied,
    showChangeModal,
    setShowChangeModal,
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
    handleExecutePayment,
    copyUpiId,
    invoicePaid,
    remainingBalance,
  };
}

export type ServiceTrackerModel = ReturnType<typeof useServiceTracker>;
