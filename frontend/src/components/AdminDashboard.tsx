import React, { useEffect } from 'react';
import { Calendar, Layers, IndianRupee, Users, Tag, Star, Car, FileText, Package, History, Truck, FileCheck, BarChart3, Inbox, UserCog, ShieldOff, Wallet, BookOpen, Globe } from 'lucide-react';
import { AuthService } from '../services/authService';
import { can, isOwner, VIEW_JOB_CARDS, VIEW_PARTS, VIEW_PICKUPS, VIEW_SERVICE_HISTORY } from '../services/permissions';
import type { Permission } from '../types';

// Tabs follow what a person works on, which is narrower than what they may read: an accountant may read
// bookings and the roster (for invoices and reports) but doesn't need those screens in the menu.
const WORKS_BOOKINGS: Permission[] = ['bookings.manage', 'jobcards.manage', 'pickup.manage'];
const WORKS_FLOOR: Permission[] = ['bookings.manage', 'jobcards.manage', 'workshop.manage'];
import { PortalShell } from './portal/PortalShell';
import type { PortalNavGroup, PortalNavItem } from './portal/PortalShell';
import { useAdminDashboard } from './admin/useAdminDashboard';
import { AdminKpiStrip } from './admin/AdminKpiStrip';
import { AdminBookingsTab } from './admin/AdminBookingsTab';
import { AdminJobCardsTab } from './admin/AdminJobCardsTab';
import { AdminInventoryTab } from './admin/AdminInventoryTab';
import { AdminPickupDropTab } from './admin/AdminPickupDropTab';
import { AdminBaysTab } from './admin/AdminBaysTab';
import { AdminPricingTab } from './admin/AdminPricingTab';
import { AdminCatalogTab } from './admin/AdminCatalogTab';
import { AdminWebsiteTab } from './admin/AdminWebsiteTab';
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
import { AdminStaffTab } from './admin/AdminStaffTab';
import { AdminDuesTab } from './admin/AdminDuesTab';
import { AdminDueApprovals } from './admin/AdminDueApprovals';

export const AdminDashboard: React.FC = () => {
  const m = useAdminDashboard();
  const { navigate, activeTab, setActiveTab, bookings, bays, technicians, invoices, coupons, reviews, contactMessages, jobCards, inventoryParts, pickupRequests, auditLogs, serviceHistory, selectedJobCard, selectedHistoryRecord, showCouponModal, showAddPartModal, driverModalRequest } = m;
  const admin = AuthService.getCurrentUser();
  const allow = (...keys: Parameters<typeof can>[1][]) => can(admin, ...keys);
  const lowStock = inventoryParts.filter((p) => p.stockQuantity <= p.minStock).length;
  const newEnquiries = contactMessages.filter((c) => c.status === 'new').length;

  // Each tab is shown only to people allowed to see that area (the server enforces the same rules).
  const allGroups: { label: string; items: (PortalNavItem | false)[] }[] = [
    {
      label: 'Workshop',
      items: [
        allow(...WORKS_BOOKINGS) && { id: 'bookings', label: 'Bookings', icon: Calendar, count: bookings.length, description: 'Every customer booking: assign bays and technicians, move status along.' },
        allow(...VIEW_JOB_CARDS) && { id: 'job-cards', label: 'Job cards', icon: FileText, count: jobCards.length, description: 'Work orders on the floor, with tasks, parts and approvals.' },
        allow(...WORKS_FLOOR) && { id: 'bays', label: 'Workshop bays', icon: Layers, count: bays.filter((b) => b.active !== false).length, description: 'Which lifts are free, occupied or under maintenance.' },
        allow(...WORKS_FLOOR) && { id: 'technicians', label: 'Technicians', icon: Users, count: technicians.length, description: 'Roster, skills and current workload.' },
        allow('enquiries.manage') && { id: 'enquiries', label: 'Enquiries', icon: Inbox, count: newEnquiries || contactMessages.length, alert: newEnquiries > 0, description: 'Messages from the website contact form: call back and mark them done.' },
        allow(...VIEW_PICKUPS) && { id: 'pickup-drop', label: 'Pickup & drop', icon: Truck, count: pickupRequests.length, description: 'Doorstep pickups and deliveries, and driver assignment.' },
      ],
    },
    {
      label: 'Stock & billing',
      items: [
        allow(...VIEW_PARTS) && { id: 'inventory', label: 'Parts & stock', icon: Package, count: lowStock || inventoryParts.length, alert: lowStock > 0, description: 'Parts catalogue, stock levels and restock alerts.' },
        allow('invoices.view') && { id: 'invoices', label: 'Invoices', icon: FileCheck, count: invoices.length, description: 'GST invoices and payment status.' },
        allow('invoices.view') && { id: 'dues', label: 'Dues', icon: Wallet, description: 'Customers who took their car with money still owed (owner-approved credit).' },
        allow('catalog.manage') && { id: 'catalog', label: 'Catalogue', icon: BookOpen, description: 'Car brands, models and variants, services and add-ons: add, edit or hide.' },
        allow('pricing.manage') && { id: 'pricing', label: 'Pricing', icon: IndianRupee, description: 'Live service, add-on and pickup & drop prices.' },
        allow('coupons.manage') && { id: 'coupons', label: 'Coupons', icon: Tag, count: coupons.length, description: 'Discount codes and their usage.' },
      ],
    },
    {
      label: 'Insights',
      items: [
        allow(...VIEW_SERVICE_HISTORY) && { id: 'reports', label: 'Reports & history', icon: BarChart3, count: serviceHistory.length, description: 'Completed service records and workshop reports.' },
        allow('content.manage') && { id: 'website', label: 'Website', icon: Globe, description: 'Home page offer banner, numbers strip and team.' },
        allow('reviews.manage') && { id: 'reviews', label: 'Reviews', icon: Star, count: reviews.length, description: 'Approve or hide customer reviews.' },
        allow('audit.view') && { id: 'audit', label: 'Audit trail', icon: History, count: auditLogs.length, description: 'Who changed what, and when.' },
      ],
    },
    {
      label: 'Team',
      items: [
        isOwner(admin) && { id: 'staff', label: 'Staff & access', icon: UserCog, description: 'Logins for your team, and what each person may see and do.' },
      ],
    },
  ];
  const groups = allGroups
    .map((g): PortalNavGroup => ({ ...g, items: g.items.filter((i): i is PortalNavItem => i !== false) }))
    .filter((g) => g.items.length > 0);
  const visibleTabs = groups.flatMap((g) => g.items.map((i) => i.id));

  // Land on the first tab this person may open (e.g. an accountant starts on Invoices).
  useEffect(() => {
    if (visibleTabs.length > 0 && !visibleTabs.includes(activeTab)) setActiveTab(visibleTabs[0]);
  }, [visibleTabs.join(','), activeTab]);

  return (
    <PortalShell
      area={isOwner(admin) ? 'Admin console' : 'Staff console'}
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
        {visibleTabs.length === 0 && (
          <div role="status" className="bg-[#121214] border border-white/[0.06] rounded-xl p-8 text-center space-y-2">
            <ShieldOff aria-hidden="true" className="w-8 h-8 text-neutral-500 mx-auto" />
            <p className="text-white font-semibold">No areas assigned yet</p>
            <p className="text-sm text-neutral-400">Ask the owner to give your account access in Staff &amp; access.</p>
          </div>
        )}
        {m.allowed.credit && <AdminDueApprovals />}
        {activeTab === 'bookings' && visibleTabs.includes('bookings') && <AdminKpiStrip m={m} />}

        {activeTab === 'bookings' && <AdminBookingsTab m={m} />}
        {activeTab === 'job-cards' && <AdminJobCardsTab m={m} />}
        {activeTab === 'inventory' && <AdminInventoryTab m={m} />}
        {activeTab === 'pickup-drop' && <AdminPickupDropTab m={m} />}
        {activeTab === 'bays' && <AdminBaysTab m={m} />}
        {activeTab === 'pricing' && <AdminPricingTab />}
        {activeTab === 'catalog' && <AdminCatalogTab />}
        {activeTab === 'website' && <AdminWebsiteTab />}
        {activeTab === 'technicians' && <AdminTechniciansTab m={m} />}
        {activeTab === 'invoices' && <AdminInvoicesTab m={m} />}
        {activeTab === 'dues' && <AdminDuesTab m={m} />}
        {activeTab === 'coupons' && <AdminCouponsTab m={m} />}
        {activeTab === 'reviews' && <AdminReviewsTab m={m} />}
        {activeTab === 'enquiries' && <AdminEnquiriesTab m={m} />}
        {activeTab === 'audit' && <AdminAuditTab m={m} />}
        {activeTab === 'reports' && <AdminReportsTab m={m} />}
        {activeTab === 'staff' && isOwner(admin) && <AdminStaffTab />}
      </div>

      {selectedJobCard && <AdminJobCardModal m={m} />}
      {selectedHistoryRecord && <AdminHistoryRecordModal m={m} />}
      {showAddPartModal && <AdminAddPartModal m={m} />}
      {driverModalRequest && <AdminAssignDriverModal m={m} />}
      {showCouponModal && <AdminCreateCouponModal m={m} />}
    </PortalShell>
  );
};
