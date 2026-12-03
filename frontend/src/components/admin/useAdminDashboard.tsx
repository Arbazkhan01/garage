import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Booking, ServiceStatus, ServiceBay, Technician, Invoice, Coupon, ReviewItem, JobCard, InventoryPart, PickupDropRequest, AuditLog, ServiceHistoryRecord, ContactMessage, ContactMessageStatus } from '../../types';
import { BookingService } from '../../services/bookingService';
import { AdminService } from '../../services/adminService';
import { DataStore } from '../../services/dataStore';
import { reportError } from '../../services/apiClient';
import { PricingService } from '../../services/pricingService';
import { JobCardService } from '../../services/jobCardService';
import { InventoryService } from '../../services/inventoryService';
import { PickupDropService } from '../../services/pickupDropService';
import { AuditService } from '../../services/auditService';
import { InvoiceService } from '../../services/invoiceService';
import { ServiceHistoryService } from '../../services/serviceHistoryService';
import { ContactService } from '../../services/contactService';
import { BRAND_INFO } from '../../data/automotiveData';
import { useDialogA11y } from '../a11y';
import { AuthService } from '../../services/authService';
import { can } from '../../services/permissions';

export const OUTSIDE_DRIVER = '__outside__';

export type HistoryRow = ServiceHistoryRecord & {
  vehicleRegNumber: string;
  vehicleDetails: string;
  customerPhone: string;
  partsReplaced: string[];
  warrantyPeriod?: string;
};

export const toHistoryRow = (r: ServiceHistoryRecord): HistoryRow => ({
  ...r,
  vehicleRegNumber: r.vehicleReg || '',
  vehicleDetails: r.vehicleName || '',
  customerPhone: r.customerEmail || '',
  partsReplaced: r.partsUsed || [],
  warrantyPeriod: '6 Months / 10,000 km'
});

/** State, data loading and handlers for AdminDashboard. Panels receive the returned model. */
export function useAdminDashboard() {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<string>('bookings');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bays, setBays] = useState<ServiceBay[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);
  const [jobCards, setJobCards] = useState<JobCard[]>([]);
  const [inventoryParts, setInventoryParts] = useState<InventoryPart[]>([]);
  const [pickupRequests, setPickupRequests] = useState<PickupDropRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [serviceHistory, setServiceHistory] = useState<HistoryRow[]>([]);
  const [selectedJobCard, setSelectedJobCard] = useState<JobCard | null>(null);
  const jobCardDialogRef = useDialogA11y<HTMLDivElement>(selectedJobCard !== null, () => setSelectedJobCard(null));
  const [selectedHistoryRecord, setSelectedHistoryRecord] = useState<HistoryRow | null>(null);
  const historyDialogRef = useDialogA11y<HTMLDivElement>(selectedHistoryRecord !== null, () => setSelectedHistoryRecord(null));

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [historySearch, setHistorySearch] = useState('');
  const [historyBrandFilter, setHistoryBrandFilter] = useState('all');

  // Pricing Matrix test calculator state
  const [calcBrand, setCalcBrand] = useState('BMW');
  const [calcModel, setCalcModel] = useState('3 Series');
  const [calcService, setCalcService] = useState('periodic-service');

  // Create Coupon Modal
  const [showCouponModal, setShowCouponModal] = useState(false);
  const couponDialogRef = useDialogA11y<HTMLDivElement>(showCouponModal, () => setShowCouponModal(false));
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponDiscount, setNewCouponDiscount] = useState(10);
  const [newCouponType, setNewCouponType] = useState<'percentage' | 'flat'>('percentage');
  const [newCouponMin, setNewCouponMin] = useState(2500);

  // Add Part Modal
  const [showAddPartModal, setShowAddPartModal] = useState(false);
  const addPartDialogRef = useDialogA11y<HTMLDivElement>(showAddPartModal, () => setShowAddPartModal(false));
  const [newPartSku, setNewPartSku] = useState('');
  const [newPartName, setNewPartName] = useState('');
  const [newPartCategory, setNewPartCategory] = useState<'brakes' | 'filters' | 'fluids' | 'suspension' | 'electrical' | 'engine' | 'tyres'>('fluids');
  const [newPartStock, setNewPartStock] = useState(12);
  const [newPartMin, setNewPartMin] = useState(4);
  const [newPartCost, setNewPartCost] = useState(1200);
  const [newPartPrice, setNewPartPrice] = useState(1800);
  const [newPartLocation, setNewPartLocation] = useState('Bay Shelf A-02');
  const [newPartBrand, setNewPartBrand] = useState('Motul OEM');

  // Assign Driver Modal
  const [driverModalRequest, setDriverModalRequest] = useState<PickupDropRequest | null>(null);
  const driverDialogRef = useDialogA11y<HTMLDivElement>(driverModalRequest !== null, () => setDriverModalRequest(null));
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  /** A driver account id, or OUTSIDE_DRIVER to type in someone who isn't on the team. */
  const [driverUserId, setDriverUserId] = useState('');
  const teamDrivers = PickupDropService.getTeamDrivers();
  useEffect(() => {
    if (!driverModalRequest) return;
    setDriverUserId(driverModalRequest.driverUserId || teamDrivers[0]?.id || OUTSIDE_DRIVER);
    setDriverName('');
    setDriverPhone('');
  }, [driverModalRequest]);

  const loadAll = () => {
    setBookings(BookingService.getAllBookings());
    setBays(AdminService.getBays());
    setTechnicians(AdminService.getTechnicians());
    setInvoices(InvoiceService.getAllInvoices());
    setCoupons(AdminService.getCoupons());
    setReviews(AdminService.getReviews());
    setContactMessages(ContactService.getAll());
    setJobCards(JobCardService.getAllJobCards());
    setInventoryParts(InventoryService.getAllParts());
    setPickupRequests(PickupDropService.getAllRequests());
    setAuditLogs(AuditService.getAllLogs());
    setServiceHistory(ServiceHistoryService.getAllHistory().map(toHistoryRow));
  };

  useEffect(() => {
    loadAll();
    DataStore.refresh();
    return DataStore.subscribe(loadAll);
  }, []);

  const handleConvertToJobCard = async (booking: Booking) => {
    const existing = jobCards.find(j => j.bookingId === booking.id);
    if (existing) {
      setSelectedJobCard(existing);
      setActiveTab('job-cards');
      return;
    }
    try {
      // Check-in: the server picks the least-loaded technician unless one is already assigned to the booking.
      const newJobCard = await JobCardService.createJobCardFromBooking(booking.id, booking.technicianId, booking.bayNumber);
      loadAll();
      setSelectedJobCard(newJobCard);
      setActiveTab('job-cards');
    } catch (err) {
      reportError(err);
    }
  };

  const handleUpdateJobCardStatus = async (jobCardId: string, status: any) => {
    try {
      await JobCardService.updateJobCardStatus(jobCardId, status);
      loadAll();
    } catch (err) {
      reportError(err);
    }
  };

  const handleAdjustPartStock = async (partId: string, delta: number) => {
    const part = inventoryParts.find((p) => p.id === partId);
    if (part) {
      try {
        await InventoryService.adjustStock(partId, Math.max(0, part.stockQuantity + delta), 'Manual Workshop Inventory Adjustment');
        loadAll();
      } catch (err) {
        reportError(err);
      }
    }
  };

  const handleCreatePart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPartSku.trim() || !newPartName.trim()) return;
    try {
    await InventoryService.addPart({
      partNumber: newPartSku.trim().toUpperCase(),
      name: newPartName.trim(),
      category: newPartCategory,
      brand: newPartBrand,
      compatibleVehicles: ['BMW', 'Audi', 'Mercedes-Benz', 'Skoda', 'Volkswagen', 'Porsche'],
      supplier: 'Apex Auto Wholesale Dist.',
      purchasePrice: Number(newPartCost),
      sellingPrice: Number(newPartPrice),
      gst: 18,
      stockQuantity: Number(newPartStock),
      minStock: Number(newPartMin),
      warehouseLocation: newPartLocation
    });
    setShowAddPartModal(false);
    setNewPartSku('');
    setNewPartName('');
    loadAll();
    } catch (err) {
      reportError(err);
    }
  };

  const handleAssignDriverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!driverModalRequest) return;
    try {
      await PickupDropService.assignDriver(
        driverModalRequest.id,
        driverUserId === OUTSIDE_DRIVER ? { driverName, driverPhone } : { driverUserId }
      );
      setDriverModalRequest(null);
      loadAll();
    } catch (err) {
      reportError(err);
    }
  };

  const handleAdvancePickupStatus = async (requestId: string, nextStatus: any) => {
    try {
      await PickupDropService.updateStatus(requestId, nextStatus);
      loadAll();
    } catch (err) {
      reportError(err);
    }
  };

  // Update booking status from admin (server enforces the allowed transitions)
  const handleStatusChange = async (bookingId: string, newStatus: ServiceStatus) => {
    try {
      await BookingService.updateBookingStatus(bookingId, newStatus);
      loadAll();
    } catch (err) {
      reportError(err);
    }
  };

  // Assign technician to booking
  const handleAssignTechnician = async (bookingId: string, techId: string) => {
    try {
      await BookingService.assignTechnician(bookingId, techId);
      loadAll();
    } catch (err) {
      reportError(err);
    }
  };

  // Assign bay to booking
  const handleAssignBay = async (bookingId: string, bayNumber: string) => {
    try {
      await BookingService.assignBay(bookingId, bayNumber);
      loadAll();
    } catch (err) {
      reportError(err);
    }
  };

  // Bay toggle status
  const handleToggleBayStatus = async (bayId: string) => {
    const bay = bays.find((b) => b.id === bayId);
    if (!bay) return;
    try {
      await AdminService.setBayStatus(bayId, bay.status === 'occupied' ? 'empty' : 'occupied');
      loadAll();
    } catch (err) {
      reportError(err);
    }
  };

  // Website enquiry follow-up
  const handleSetEnquiryStatus = async (id: string, status: ContactMessageStatus) => {
    try {
      await ContactService.setStatus(id, status);
      loadAll();
    } catch (err) {
      reportError(err);
    }
  };

  // Moderate review
  const handleToggleReview = async (id: string) => {
    const review = reviews.find((r) => r.id === id);
    if (!review) return;
    try {
      await AdminService.setReviewApproved(id, !review.approved);
      loadAll();
    } catch (err) {
      reportError(err);
    }
  };

  // Create coupon submit
  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCouponCode.trim()) return;
    const newCoupon: Coupon = {
      code: newCouponCode.trim().toUpperCase(),
      description: `${newCouponType === 'percentage' ? `${newCouponDiscount}%` : `₹${newCouponDiscount}`} workshop discount`,
      discountType: newCouponType,
      value: Number(newCouponDiscount),
      minOrder: Number(newCouponMin),
      validUntil: '2026-12-31',
      active: true
    };
    try {
      await AdminService.createCoupon(newCoupon);
      loadAll();
      setShowCouponModal(false);
      setNewCouponCode('');
    } catch (err) {
      reportError(err);
    }
  };

  // Filtered Bookings
  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      const matchSearch =
        b.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.vehicleBrand.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.vehicleModel.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (b.vehicleRegNumber && b.vehicleRegNumber.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchStatus = statusFilter === 'all' || b.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [bookings, searchQuery, statusFilter]);

  // Filtered Service History Records
  const filteredServiceHistory = useMemo(() => {
    return serviceHistory.filter((rec) => {
      const matchSearch =
        (rec.vehicleRegNumber || '').toLowerCase().includes(historySearch.toLowerCase()) ||
        (rec.vehicleDetails || '').toLowerCase().includes(historySearch.toLowerCase()) ||
        (rec.customerName || '').toLowerCase().includes(historySearch.toLowerCase()) ||
        (rec.customerPhone || '').toLowerCase().includes(historySearch.toLowerCase()) ||
        (rec.technicianName || '').toLowerCase().includes(historySearch.toLowerCase()) ||
        (rec.serviceType || '').toLowerCase().includes(historySearch.toLowerCase());

      const matchBrand = historyBrandFilter === 'all' || (rec.vehicleDetails || '').toLowerCase().startsWith(historyBrandFilter.toLowerCase());
      return matchSearch && matchBrand;
    });
  }, [serviceHistory, historySearch, historyBrandFilter]);

  const handleExportHistoryCSV = () => {
    const headers = ['Record ID', 'Date', 'Vehicle', 'Reg Number', 'Customer', 'Phone', 'Service Type', 'Odometer KM', 'Total Cost INR', 'Technician', 'Warranty'];
    const rows = filteredServiceHistory.map((r) => [
      r.id,
      r.date,
      `"${r.vehicleDetails}"`,
      r.vehicleRegNumber,
      `"${r.customerName}"`,
      r.customerPhone,
      `"${r.serviceType}"`,
      r.odometer,
      r.totalCost,
      `"${r.technicianName}"`,
      `"${r.warrantyPeriod || '12 Months'}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${BRAND_INFO.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_service_history_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Pricing matrix test result
  const calculatedTestPrice = useMemo(() => {
    return PricingService.calculatePricing({
      brandName: calcBrand,
      modelName: calcModel,
      serviceId: calcService,
      pickupDrop: 'garage_drop'
    });
  }, [calcBrand, calcModel, calcService]);


  // What the signed-in owner/staff member may change (tabs hide or disable the other controls).
  const me = AuthService.getCurrentUser();
  const allowed = {
    bookings: can(me, 'bookings.manage'),
    jobCards: can(me, 'jobcards.manage'),
    pickup: can(me, 'pickup.manage'),
    inventory: can(me, 'inventory.manage'),
    workshop: can(me, 'workshop.manage'),
  };

  return {
    allowed,
    navigate,
    activeTab,
    setActiveTab,
    bookings,
    setBookings,
    bays,
    setBays,
    technicians,
    setTechnicians,
    invoices,
    setInvoices,
    coupons,
    setCoupons,
    reviews,
    setReviews,
    contactMessages,
    jobCards,
    setJobCards,
    inventoryParts,
    setInventoryParts,
    pickupRequests,
    setPickupRequests,
    auditLogs,
    setAuditLogs,
    serviceHistory,
    setServiceHistory,
    selectedJobCard,
    setSelectedJobCard,
    jobCardDialogRef,
    selectedHistoryRecord,
    setSelectedHistoryRecord,
    historyDialogRef,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    historySearch,
    setHistorySearch,
    historyBrandFilter,
    setHistoryBrandFilter,
    calcBrand,
    setCalcBrand,
    calcModel,
    setCalcModel,
    calcService,
    setCalcService,
    showCouponModal,
    setShowCouponModal,
    couponDialogRef,
    newCouponCode,
    setNewCouponCode,
    newCouponDiscount,
    setNewCouponDiscount,
    newCouponType,
    setNewCouponType,
    newCouponMin,
    setNewCouponMin,
    showAddPartModal,
    setShowAddPartModal,
    addPartDialogRef,
    newPartSku,
    setNewPartSku,
    newPartName,
    setNewPartName,
    newPartCategory,
    setNewPartCategory,
    newPartStock,
    setNewPartStock,
    newPartMin,
    setNewPartMin,
    newPartCost,
    setNewPartCost,
    newPartPrice,
    setNewPartPrice,
    newPartLocation,
    setNewPartLocation,
    newPartBrand,
    setNewPartBrand,
    driverModalRequest,
    setDriverModalRequest,
    driverDialogRef,
    driverName,
    setDriverName,
    driverPhone,
    setDriverPhone,
    loadAll,
    handleConvertToJobCard,
    handleUpdateJobCardStatus,
    handleAdjustPartStock,
    handleCreatePart,
    handleAssignDriverSubmit,
    driverUserId,
    setDriverUserId,
    teamDrivers,
    handleAdvancePickupStatus,
    handleStatusChange,
    handleAssignTechnician,
    handleAssignBay,
    handleToggleBayStatus,
    handleToggleReview,
    handleSetEnquiryStatus,
    handleCreateCoupon,
    filteredBookings,
    filteredServiceHistory,
    handleExportHistoryCSV,
    calculatedTestPrice,
  };
}

export type AdminDashboardModel = ReturnType<typeof useAdminDashboard>;
