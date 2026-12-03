import React from 'react';
import { Car, Calendar, Wrench, FileText, Bell, User, Plus, Clock, LogOut, ClipboardCheck, FileSignature, Tag, AlertTriangle } from 'lucide-react';
import { AuthService } from '../services/authService';
import { useCustomerDashboard } from './customer/useCustomerDashboard';
import { CustomerOverviewTab } from './customer/CustomerOverviewTab';
import { CustomerVehiclesTab } from './customer/CustomerVehiclesTab';
import { CustomerBookingsTab } from './customer/CustomerBookingsTab';
import { CustomerHistoryTab } from './customer/CustomerHistoryTab';
import { CustomerInvoicesTab } from './customer/CustomerInvoicesTab';
import { CustomerNotificationsTab } from './customer/CustomerNotificationsTab';
import { CustomerProfileTab } from './customer/CustomerProfileTab';
import { CustomerInspectionsTab } from './customer/CustomerInspectionsTab';
import { CustomerQuotationsTab } from './customer/CustomerQuotationsTab';
import { CustomerRemindersTab } from './customer/CustomerRemindersTab';
import { CustomerOffersTab } from './customer/CustomerOffersTab';
import { CustomerAddVehicleModal } from './customer/CustomerAddVehicleModal';
import { CustomerPayInvoiceModal } from './customer/CustomerPayInvoiceModal';

export const CustomerDashboard: React.FC = () => {
  const m = useCustomerDashboard();
  const { navigate, activeTab, currentUser, vehicles, bookings, invoices, notifications, showAddVehicleModal, payingInvoice, handleTabChange } = m;

  if (!currentUser) {
    return (
      <div className="max-w-md mx-auto py-28 px-4 text-center space-y-5">
        <h2 className="text-3xl text-white">Sign in required</h2>
        <p className="text-sm text-neutral-400">Please sign in to access your digital vehicle garage.</p>
        <button
          onClick={() => navigate('/login')}
          className="px-7 py-3 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold text-sm transition-colors"
        >
          Go to sign in
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-24">
      {/* Header */}
      <header className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-8">
        <div className="flex items-center gap-5">
          {currentUser.avatar ? (
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-16 h-16 rounded-full object-cover border border-white/15"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-[#1e1e1e] border border-white/15 flex items-center justify-center text-xl font-display text-white shrink-0">
              {currentUser.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
            </div>
          )}
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="w-7 h-px bg-[#ff5500]" />
              <span className="eyebrow">My garage</span>
            </div>
            <h1 className="text-3xl sm:text-5xl text-white leading-[1.05]">{currentUser.name}</h1>
            <p className="text-sm text-neutral-400 mt-2">
              {[currentUser.email, currentUser.phone, currentUser.address].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => navigate('/book-service')}
            className="px-6 py-3 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold text-sm transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Book a service</span>
          </button>
          <button
            onClick={() => {
              AuthService.logout();
              navigate('/login');
            }}
            className="px-5 py-3 rounded-full text-neutral-300 hover:text-white font-medium text-sm border border-white/15 hover:border-white/30 transition-colors flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="flex border-b border-white/10 gap-1 overflow-x-auto mb-10">
        {[
          { id: 'overview', label: 'Overview', icon: Wrench },
          { id: 'vehicles', label: `My Garage (${vehicles.length})`, icon: Car },
          { id: 'bookings', label: `Service Bookings (${bookings.length})`, icon: Calendar },
          { id: 'inspections', label: 'Inspections & DVI', icon: ClipboardCheck },
          { id: 'quotations', label: 'Quotations & Approvals', icon: FileSignature },
          { id: 'reminders', label: 'Service Reminders', icon: AlertTriangle },
          { id: 'offers', label: 'Exclusive Offers', icon: Tag },
          { id: 'history', label: 'Service History', icon: Clock },
          { id: 'invoices', label: `Invoices & Payments (${invoices.length})`, icon: FileText },
          { id: 'notifications', label: `Notifications (${notifications.length})`, icon: Bell },
          { id: 'profile', label: 'Profile Settings', icon: User }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm border-b-2 -mb-px transition-colors shrink-0 ${
                isActive
                  ? 'border-[#ff5500] text-white font-medium'
                  : 'border-transparent text-neutral-400 hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-[#ff5500]' : 'text-neutral-500'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB: OVERVIEW */}
      {activeTab === 'overview' && <CustomerOverviewTab m={m} />}

      {/* TAB: MY GARAGE (VEHICLES) */}
      {activeTab === 'vehicles' && <CustomerVehiclesTab m={m} />}

      {/* TAB: BOOKINGS */}
      {activeTab === 'bookings' && <CustomerBookingsTab m={m} />}

      {/* TAB: SERVICE HISTORY */}
      {activeTab === 'history' && <CustomerHistoryTab m={m} />}

      {/* TAB: INVOICES & PAYMENTS */}
      {activeTab === 'invoices' && <CustomerInvoicesTab m={m} />}

      {/* TAB: NOTIFICATIONS */}
      {activeTab === 'notifications' && <CustomerNotificationsTab m={m} />}

      {/* TAB: PROFILE */}
      {activeTab === 'profile' && <CustomerProfileTab m={m} />}

      {/* TAB: INSPECTIONS & DVI */}
      {activeTab === 'inspections' && <CustomerInspectionsTab m={m} />}

      {/* TAB: QUOTATIONS & APPROVALS */}
      {activeTab === 'quotations' && <CustomerQuotationsTab m={m} />}

      {/* TAB: SERVICE REMINDERS */}
      {activeTab === 'reminders' && <CustomerRemindersTab m={m} />}

      {/* TAB: OFFERS & COUPONS */}
      {activeTab === 'offers' && <CustomerOffersTab m={m} />}

      {/* ADD VEHICLE MODAL */}
      {showAddVehicleModal && <CustomerAddVehicleModal m={m} />}

      {/* PAY INVOICE MODAL */}
      {payingInvoice && <CustomerPayInvoiceModal m={m} />}
    </div>
  );
};
