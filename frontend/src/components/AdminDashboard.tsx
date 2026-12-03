import React from 'react';
import { Calendar, Layers, IndianRupee, Users, Tag, Star, Car, FileText, Package, History, Truck, FileCheck, BarChart3, Inbox } from 'lucide-react';
import { AuthService } from '../services/authService';
import { PortalShell } from './portal/PortalShell';
import type { PortalNavGroup } from './portal/PortalShell';
import { useAdminDashboard } from './admin/useAdminDashboard';
import { AdminKpiStrip } from './admin/AdminKpiStrip';
import { AdminBookingsTab } from './admin/AdminBookingsTab';
import { AdminJobCardsTab } from './admin/AdminJobCardsTab';
import { AdminInventoryTab } from './admin/AdminInventoryTab';
import { AdminPickupDropTab } from './admin/AdminPickupDropTab';
import { AdminBaysTab } from './admin/AdminBaysTab';
import { AdminPricingTab } from './admin/AdminPricingTab';
import { AdminTechniciansTab } from './admin/AdminTechniciansTab';
import { AdminInvoicesTab } from './admin/AdminInvoicesTab';
import { AdminCouponsTab } from './admin/AdminCouponsTab';
import { AdminReviewsTab } from './admin/AdminReviewsTab';
import { AdminEnquiriesTab } from './admin/AdminEnquiriesTab';
import { AdminAuditTab } from './admin/AdminAuditTab';
import { AdminReportsTab } from './admin/AdminReportsTab';
import { AdminJobCardModal } from './admin/AdminJobCardModal';
import { AdminHistoryRecordModal } from './admin/AdminHistoryRecordModal';
import { AdminAddPartModal } from './admin/AdminAddPartModal';
import { AdminAssignDriverModal } from './admin/AdminAssignDriverModal';
import { AdminCreateCouponModal } from './admin/AdminCreateCouponModal';

export const AdminDashboard: React.FC = () => {
  const m = useAdminDashboard();
  const { navigate, activeTab, setActiveTab, bookings, bays, technicians, invoices, coupons, reviews, contactMessages, jobCards, inventoryParts, pickupRequests, auditLogs, serviceHistory, selectedJobCard, selectedHistoryRecord, showCouponModal, showAddPartModal, driverModalRequest } = m;
  const admin = AuthService.getCurrentUser();
  const lowStock = inventoryParts.filter((p) => p.stockQuantity <= p.minStock).length;
  const newEnquiries = contactMessages.filter((c) => c.status === 'new').length;

  const groups: PortalNavGroup[] = [
    {
      label: 'Workshop',
      items: [
        { id: 'bookings', label: 'Bookings', icon: Calendar, count: bookings.length, description: 'Every customer booking: assign bays and technicians, move status along.' },
        { id: 'job-cards', label: 'Job cards', icon: FileText, count: jobCards.length, description: 'Work orders on the floor, with tasks, parts and approvals.' },
        { id: 'bays', label: 'Workshop bays', icon: Layers, count: bays.length, description: 'Which lifts are free, occupied or under maintenance.' },
        { id: 'technicians', label: 'Technicians', icon: Users, count: technicians.length, description: 'Roster, skills and current workload.' },
        { id: 'enquiries', label: 'Enquiries', icon: Inbox, count: newEnquiries || contactMessages.length, alert: newEnquiries > 0, description: 'Messages from the website contact form: call back and mark them done.' },
        { id: 'pickup-drop', label: 'Pickup & drop', icon: Truck, count: pickupRequests.length, description: 'Doorstep pickups and deliveries, and driver assignment.' },
      ],
    },
    {
      label: 'Stock & billing',
      items: [
        { id: 'inventory', label: 'Parts & stock', icon: Package, count: lowStock || inventoryParts.length, alert: lowStock > 0, description: 'Parts catalogue, stock levels and restock alerts.' },
        { id: 'invoices', label: 'Invoices', icon: FileCheck, count: invoices.length, description: 'GST invoices and payment status.' },
        { id: 'pricing', label: 'Pricing', icon: IndianRupee, description: 'Service package prices by car segment.' },
        { id: 'coupons', label: 'Coupons', icon: Tag, count: coupons.length, description: 'Discount codes and their usage.' },
      ],
    },
    {
      label: 'Insights',
      items: [
        { id: 'reports', label: 'Reports & history', icon: BarChart3, count: serviceHistory.length, description: 'Completed service records and workshop reports.' },
        { id: 'reviews', label: 'Reviews', icon: Star, count: reviews.length, description: 'Approve or hide customer reviews.' },
        { id: 'audit', label: 'Audit trail', icon: History, count: auditLogs.length, description: 'Who changed what, and when.' },
      ],
    },
  ];

  return (
    <PortalShell
      area="Admin console"
      groups={groups}
      activeId={activeTab}
      onSelect={setActiveTab}
      user={{ name: admin?.name ?? 'Admin', email: admin?.email }}
      onSignOut={() => {
        AuthService.logout();
        navigate('/login');
      }}
      actions={
        <button
          onClick={() => navigate(`/service/${bookings[0]?.id ?? ''}`)}
          disabled={bookings.length === 0}
          className="px-3.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/10 disabled:opacity-40 text-white text-sm flex items-center gap-2 transition-colors"
        >
          <Car aria-hidden="true" className="w-4 h-4 text-[#ff5500]" />
          <span className="hidden sm:inline">Customer tracker</span>
        </button>
      }
    >
      <div className="space-y-6">
        {activeTab === 'bookings' && <AdminKpiStrip m={m} />}

        {activeTab === 'bookings' && <AdminBookingsTab m={m} />}
        {activeTab === 'job-cards' && <AdminJobCardsTab m={m} />}
        {activeTab === 'inventory' && <AdminInventoryTab m={m} />}
        {activeTab === 'pickup-drop' && <AdminPickupDropTab m={m} />}
        {activeTab === 'bays' && <AdminBaysTab m={m} />}
        {activeTab === 'pricing' && <AdminPricingTab m={m} />}
        {activeTab === 'technicians' && <AdminTechniciansTab m={m} />}
        {activeTab === 'invoices' && <AdminInvoicesTab m={m} />}
        {activeTab === 'coupons' && <AdminCouponsTab m={m} />}
        {activeTab === 'reviews' && <AdminReviewsTab m={m} />}
        {activeTab === 'enquiries' && <AdminEnquiriesTab m={m} />}
        {activeTab === 'audit' && <AdminAuditTab m={m} />}
        {activeTab === 'reports' && <AdminReportsTab m={m} />}
      </div>

      {selectedJobCard && <AdminJobCardModal m={m} />}
      {selectedHistoryRecord && <AdminHistoryRecordModal m={m} />}
      {showAddPartModal && <AdminAddPartModal m={m} />}
      {driverModalRequest && <AdminAssignDriverModal m={m} />}
      {showCouponModal && <AdminCreateCouponModal m={m} />}
    </PortalShell>
  );
};
