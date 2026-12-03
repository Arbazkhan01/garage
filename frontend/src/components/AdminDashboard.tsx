import React from 'react';
import { Shield, Calendar, Layers, DollarSign, Users, Tag, Star, Car, FileText, Package, History, Truck, LogOut, FileCheck, BarChart3 } from 'lucide-react';
import { AuthService } from '../services/authService';
import { BRAND_INFO } from '../data/automotiveData';
import { useAdminDashboard } from './admin/useAdminDashboard';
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
import { AdminAuditTab } from './admin/AdminAuditTab';
import { AdminReportsTab } from './admin/AdminReportsTab';
import { AdminJobCardModal } from './admin/AdminJobCardModal';
import { AdminHistoryRecordModal } from './admin/AdminHistoryRecordModal';
import { AdminAddPartModal } from './admin/AdminAddPartModal';
import { AdminAssignDriverModal } from './admin/AdminAssignDriverModal';
import { AdminCreateCouponModal } from './admin/AdminCreateCouponModal';

export const AdminDashboard: React.FC = () => {
  const m = useAdminDashboard();
  const { navigate, activeTab, setActiveTab, bookings, bays, technicians, invoices, coupons, reviews, jobCards, inventoryParts, pickupRequests, auditLogs, serviceHistory, selectedJobCard, selectedHistoryRecord, showCouponModal, showAddPartModal, driverModalRequest } = m;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-24 space-y-10">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-8">
        <div className="max-w-2xl">
          <div className="flex items-center gap-3 mb-5">
            <span className="w-7 h-px bg-[#ff5500]" />
            <span className="eyebrow flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              {BRAND_INFO.name} admin
            </span>
          </div>
          <h1 className="text-4xl sm:text-5xl text-white leading-[1.05] mb-4">Workshop operations</h1>
          <p className="text-base text-neutral-400 leading-relaxed">
            Live bay allocation, job cards, technician rosters, pricing management, and invoices.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => navigate(`/service/${bookings[0]?.id ?? ''}`)}
            disabled={bookings.length === 0}
            className="px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/15 disabled:opacity-40 text-white font-medium text-sm flex items-center gap-2 transition-colors"
          >
            <Car className="w-4 h-4 text-[#ff5500]" />
            <span>Customer tracker</span>
          </button>
          <button
            onClick={() => {
              AuthService.logout();
              navigate('/login');
            }}
            className="px-5 py-2.5 rounded-full text-neutral-300 hover:text-white font-medium text-sm border border-white/15 hover:border-white/30 transition-colors flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Bookings', val: bookings.length, sub: 'All client requests' },
          { label: 'Active Job Cards', val: jobCards.filter((j) => j.jobStatus !== 'COMPLETED' && j.jobStatus !== 'CANCELLED').length, sub: 'In workshop pipeline' },
          { label: 'Bays Occupied', val: `${bays.filter((b) => b.status === 'occupied').length} / ${bays.length}`, sub: 'Hydraulic lifts active' },
          { label: 'Low Stock Alerts', val: inventoryParts.filter((p) => p.stockQuantity <= p.minStock).length, sub: 'Restock required', alert: inventoryParts.some((p) => p.stockQuantity <= p.minStock) },
          { label: 'Gross Revenue', val: `₹${invoices.reduce((acc, i) => acc + i.total, 0).toLocaleString('en-IN')}`, sub: 'Billed & GST paid' },
          { label: 'Master Techs', val: technicians.length, sub: 'On shift roster' }
        ].map((kpi, i) => (
          <div key={i} className={`bg-[#141416] border rounded-2xl p-5 ${kpi.alert ? 'border-amber-500/40 bg-amber-500/5' : 'border-white/[0.06]'}`}>
            <span className="text-xs text-neutral-400 block truncate">
              {kpi.label}
            </span>
            <span className="text-2xl sm:text-3xl font-display text-white mt-2 mb-1 block">
              {kpi.val}
            </span>
            <span className={`text-[11px] truncate block ${kpi.alert ? 'text-amber-400 font-bold' : 'text-neutral-500'}`}>{kpi.sub}</span>
          </div>
        ))}
      </div>

      {/* Admin Tabs */}
      <div className="flex border-b border-white/10 gap-1 overflow-x-auto">
        {[
          { id: 'bookings', label: `Bookings (${bookings.length})`, icon: Calendar },
          { id: 'job-cards', label: `Job Cards (${jobCards.length})`, icon: FileText },
          { id: 'inventory', label: `Parts & Stock (${inventoryParts.length})`, icon: Package },
          { id: 'pickup-drop', label: `Valet Logistics (${pickupRequests.length})`, icon: Truck },
          { id: 'bays', label: `Workshop Bays (${bays.length})`, icon: Layers },
          { id: 'pricing', label: 'Dynamic Pricing', icon: DollarSign },
          { id: 'technicians', label: `Technicians (${technicians.length})`, icon: Users },
          { id: 'invoices', label: `Invoices (${invoices.length})`, icon: FileCheck },
          { id: 'reports', label: `Service History & Reports (${serviceHistory.length})`, icon: BarChart3 },
          { id: 'coupons', label: `Coupons (${coupons.length})`, icon: Tag },
          { id: 'reviews', label: `Reviews (${reviews.length})`, icon: Star },
          { id: 'audit', label: `Audit Trail (${auditLogs.length})`, icon: History }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3.5 py-3 text-sm border-b-2 -mb-px transition-colors shrink-0 ${
                isActive
                  ? 'border-[#ff5500] text-white font-medium'
                  : 'border-transparent text-neutral-400 hover:text-white'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#ff5500]' : 'text-neutral-500'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: BOOKINGS MANAGEMENT */}
      {activeTab === 'bookings' && <AdminBookingsTab m={m} />}

      {/* TAB: JOB CARDS & WORK ORDERS */}
      {activeTab === 'job-cards' && <AdminJobCardsTab m={m} />}

      {/* TAB: PARTS & INVENTORY MANAGEMENT */}
      {activeTab === 'inventory' && <AdminInventoryTab m={m} />}

      {/* TAB: VALET LOGISTICS (PICKUP & DROP) */}
      {activeTab === 'pickup-drop' && <AdminPickupDropTab m={m} />}

      {/* TAB 2: WORKSHOP BAYS FLOORPLAN */}
      {activeTab === 'bays' && <AdminBaysTab m={m} />}

      {/* Tab 3: pricing */}
      {activeTab === 'pricing' && <AdminPricingTab m={m} />}

      {/* TAB 4: TECHNICIANS ROSTER */}
      {activeTab === 'technicians' && <AdminTechniciansTab m={m} />}

      {/* TAB 5: INVOICES & BILLING */}
      {activeTab === 'invoices' && <AdminInvoicesTab m={m} />}

      {/* TAB 6: COUPONS & OFFERS */}
      {activeTab === 'coupons' && <AdminCouponsTab m={m} />}

      {/* TAB 7: REVIEWS MODERATION */}
      {activeTab === 'reviews' && <AdminReviewsTab m={m} />}

      {/* TAB 8: AUDIT TRAIL & SYSTEM LOGS */}
      {activeTab === 'audit' && <AdminAuditTab m={m} />}

      {/* TAB: SERVICE HISTORY & REPORTS */}
      {activeTab === 'reports' && <AdminReportsTab m={m} />}

      {/* JOB CARD DETAILS MODAL */}
      {selectedJobCard && <AdminJobCardModal m={m} />}

      {/* SERVICE HISTORY RECORD INSPECTION MODAL */}
      {selectedHistoryRecord && <AdminHistoryRecordModal m={m} />}

      {/* ADD OEM PART MODAL */}
      {showAddPartModal && <AdminAddPartModal m={m} />}

      {/* ASSIGN CHAUFFEUR / DRIVER MODAL */}
      {driverModalRequest && <AdminAssignDriverModal m={m} />}

      {/* CREATE COUPON MODAL */}
      {showCouponModal && <AdminCreateCouponModal m={m} />}
    </div>
  );
};
