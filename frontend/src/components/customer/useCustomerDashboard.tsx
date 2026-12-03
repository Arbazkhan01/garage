import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { CustomerVehicle, Booking, Invoice, NotificationItem, UserProfile, JobCard, ServiceHistoryRecord } from '../../types';
import { AuthService } from '../../services/authService';
import { DataStore } from '../../services/dataStore';
import { reportError } from '../../services/apiClient';
import { ServiceStateMachine } from '../../services/serviceStateMachine';
import { VehicleService } from '../../services/vehicleService';
import { BookingService } from '../../services/bookingService';
import { InvoiceService } from '../../services/invoiceService';
import { NotificationService } from '../../services/notificationService';
import { JobCardService } from '../../services/jobCardService';
import { ServiceHistoryService } from '../../services/serviceHistoryService';
import { useDialogA11y } from '../a11y';



/** State, data loading and handlers for CustomerDashboard. Panels receive the returned model. */
export function useCustomerDashboard() {
  const navigate = useNavigate();
  const location = useLocation();

  // Determine active tab from URL path or state
  const getTabFromPath = () => {
    const p = location.pathname;
    if (p.includes('/vehicles')) return 'vehicles';
    if (p.includes('/bookings')) return 'bookings';
    if (p.includes('/inspections')) return 'inspections';
    if (p.includes('/quotations')) return 'quotations';
    if (p.includes('/reminders')) return 'reminders';
    if (p.includes('/offers')) return 'offers';
    if (p.includes('/history')) return 'history';
    if (p.includes('/invoices')) return 'invoices';
    if (p.includes('/notifications')) return 'notifications';
    if (p.includes('/profile')) return 'profile';
    return 'overview';
  };

  const [activeTab, setActiveTab] = useState<string>(getTabFromPath());
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(AuthService.getCurrentUser());
  const [vehicles, setVehicles] = useState<CustomerVehicle[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [jobCards, setJobCards] = useState<JobCard[]>([]);
  const [serviceHistory, setServiceHistory] = useState<ServiceHistoryRecord[]>([]);
  const [couponCopied, setCouponCopied] = useState<string | null>(null);

  // Vehicle service reminders
  const computedReminders = useMemo(() => {
    if (vehicles.length === 0) return [];

    return vehicles.flatMap((v) => {
      const rem = ServiceHistoryService.getVehicleReminders(v.regNumber);
      return [
        {
          vehicle: `${v.brand} ${v.model} (${v.regNumber})`,
          title: 'Periodic Scheduled Maintenance',
          due: rem.isServiceOverdue
            ? 'Overdue for Service'
            : `Due in ${rem.serviceDueDays} Days or ${rem.serviceDueKm.toLocaleString('en-IN')} km`,
          badge: rem.isServiceOverdue ? 'Action Required' : rem.serviceDueDays <= 15 ? 'Upcoming' : 'On Schedule',
          badgeColor: rem.isServiceOverdue ? 'red' : rem.serviceDueDays <= 15 ? 'amber' : 'emerald',
          desc: rem.recommendedAction,
          action: 'Book Service Bay'
        },
        {
          vehicle: `${v.brand} ${v.model} (${v.regNumber})`,
          title: 'Insurance Policy Renewal',
          due: `Expires in ${rem.insuranceDueDays} Days`,
          badge: 'Active',
          badgeColor: 'emerald',
          desc: 'Comprehensive coverage active. Zero-depreciation cover locked.',
          action: 'Assistance via WhatsApp'
        },
        {
          vehicle: `${v.brand} ${v.model} (${v.regNumber})`,
          title: 'Pollution Under Control (PUC)',
          due: `Valid for next ${rem.pucDueDays} Days`,
          badge: rem.pucDueDays <= 30 ? 'Action Required' : 'Valid',
          badgeColor: rem.pucDueDays <= 30 ? 'amber' : 'emerald',
          desc: 'Mandatory emissions compliance certificate for road legality.',
          action: 'Renew with Service'
        }
      ];
    });
  }, [vehicles]);

  // Add Vehicle Modal State
  const [showAddVehicleModal, setShowAddVehicleModal] = useState(false);
  const addVehicleDialogRef = useDialogA11y<HTMLDivElement>(showAddVehicleModal, () => setShowAddVehicleModal(false));
  const [newBrand, setNewBrand] = useState('BMW');
  const [newModel, setNewModel] = useState('3 Series');
  const [newVariant, setNewVariant] = useState('330i M Sport');
  const [newReg, setNewReg] = useState('');
  const [newYear, setNewYear] = useState(2024);
  const [newKm, setNewKm] = useState(15000);
  const [newFuel, setNewFuel] = useState<any>('Petrol');

  // Pay Invoice Modal State
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const payInvoiceDialogRef = useDialogA11y<HTMLDivElement>(payingInvoice !== null, () => setPayingInvoice(null));
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Card'>('UPI');
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  const loadAll = () => {
    const user = AuthService.getCurrentUser();
    setCurrentUser(user);
    if (user) {
      // The cache only holds this customer's data (the server scopes every list).
      setVehicles(VehicleService.getUserVehicles(user.id));
      setBookings(BookingService.getAllBookings());
      setInvoices(InvoiceService.getAllInvoices());
      setNotifications(NotificationService.getUserNotifications(user.id));
    }
    setServiceHistory(ServiceHistoryService.getAllHistory());
    setJobCards(JobCardService.getAllJobCards());
  };

  useEffect(() => {
    loadAll();
    DataStore.refresh();
    return DataStore.subscribe(loadAll);
  }, [location.pathname]);

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    if (tab === 'overview') navigate('/dashboard');
    else navigate(`/dashboard/${tab}`);
  };

  const handleRespondAdditionalWork = async (jobCardId: string, workId: string, decision: 'approved' | 'rejected') => {
    try {
      await JobCardService.respondToAdditionalWork(jobCardId, workId, decision);
      loadAll();
    } catch (err) {
      reportError(err);
    }
  };

  // Add vehicle submit
  const handleAddVehicleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReg.trim() || !currentUser) return;

    try {
      await VehicleService.addVehicle({
        brand: newBrand,
        model: newModel,
        variant: newVariant,
        regNumber: newReg.toUpperCase(),
        year: Number(newYear),
        currentKm: Number(newKm),
        fuelType: newFuel,
        lastServiceDate: new Date().toISOString().split('T')[0],
        nextServiceDueDate: '2027-03-01',
        nextServiceDueKm: Number(newKm) + 10000
      });

      setShowAddVehicleModal(false);
      setNewReg('');
      loadAll();
    } catch (err) {
      reportError(err);
    }
  };

  // Delete vehicle
  const handleDeleteVehicle = async (id: string) => {
    if (window.confirm('Remove this vehicle from your garage profile?')) {
      try {
        await VehicleService.deleteVehicle(id);
        loadAll();
      } catch (err) {
        reportError(err);
      }
    }
  };

  // Pay invoice submit
  const payingRef = useRef(false); // blocks a double click before the button re-renders as disabled
  const handleExecutePayment = async () => {
    if (!payingInvoice || payingRef.current || paymentSuccess) return;
    payingRef.current = true;
    setPaymentProcessing(true);
    try {
      await InvoiceService.payInvoice(payingInvoice.id, paymentMethod);
      setPaymentSuccess(true);
      setTimeout(() => {
        setPaymentSuccess(false);
        setPayingInvoice(null);
        loadAll();
      }, 1500);
    } catch (err) {
      reportError(err);
    } finally {
      payingRef.current = false;
      setPaymentProcessing(false);
    }
  };

  const activeBooking = bookings.find((b) => {
    const st = ServiceStateMachine.normalizeStatus(b.status);
    return st !== 'COMPLETED' && st !== 'CANCELLED';
  });


  return {
    navigate,
    location,
    getTabFromPath,
    activeTab,
    setActiveTab,
    currentUser,
    setCurrentUser,
    vehicles,
    setVehicles,
    bookings,
    setBookings,
    invoices,
    setInvoices,
    notifications,
    setNotifications,
    jobCards,
    setJobCards,
    serviceHistory,
    setServiceHistory,
    couponCopied,
    setCouponCopied,
    computedReminders,
    showAddVehicleModal,
    setShowAddVehicleModal,
    addVehicleDialogRef,
    newBrand,
    setNewBrand,
    newModel,
    setNewModel,
    newVariant,
    setNewVariant,
    newReg,
    setNewReg,
    newYear,
    setNewYear,
    newKm,
    setNewKm,
    newFuel,
    setNewFuel,
    payingInvoice,
    setPayingInvoice,
    payInvoiceDialogRef,
    paymentMethod,
    setPaymentMethod,
    paymentProcessing,
    setPaymentProcessing,
    paymentSuccess,
    setPaymentSuccess,
    loadAll,
    handleTabChange,
    handleRespondAdditionalWork,
    handleAddVehicleSubmit,
    handleDeleteVehicle,
    handleExecutePayment,
    activeBooking,
  };
}

export type CustomerDashboardModel = ReturnType<typeof useCustomerDashboard>;
