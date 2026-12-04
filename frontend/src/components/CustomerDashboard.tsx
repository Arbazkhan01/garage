import React from 'react';
import { Car, Calendar, LayoutDashboard, FileText, Bell, User, Plus, Clock, ClipboardCheck, FileSignature, Tag, AlertTriangle } from 'lucide-react';
import { AuthService } from '../services/authService';
import { isClosed } from '../services/paymentService';
import { PortalShell } from './portal/PortalShell';
import type { PortalNavGroup } from './portal/PortalShell';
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
        <h1 className="text-3xl text-white">Sign in required</h1>
        <p className="text-sm text-neutral-400">Please sign in to see your cars, bookings and invoices.</p>
        <button
          onClick={() => navigate('/login')}
          className="px-7 py-3 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold text-sm transition-colors"
        >
          Go to sign in
        </button>
      </div>
    );
  }

  const unpaid = invoices.filter((i) => !isClosed(i) && i.paymentStatus !== 'refunded').length;
  const unread = notifications.filter((n) => !n.read).length;

  const groups: PortalNavGroup[] = [
    {
      items: [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard, description: `Welcome back, ${currentUser.name.split(' ')[0]}.` },
      ],
    },
    {
      label: 'My cars',
      items: [
        { id: 'vehicles', label: 'My garage', icon: Car, count: vehicles.length, description: 'Cars saved to your account.' },
        { id: 'bookings', label: 'Bookings', icon: Calendar, count: bookings.length, description: 'Upcoming and in-progress services.' },
        { id: 'history', label: 'Service history', icon: Clock, description: 'Everything done on your cars so far.' },
        { id: 'reminders', label: 'Reminders', icon: AlertTriangle, description: 'When each car is next due for service.' },
      ],
    },
    {
      label: 'Approvals',
      items: [
        { id: 'inspections', label: 'Inspection reports', icon: ClipboardCheck, description: 'Photos and findings from the technician check-up.' },
        { id: 'quotations', label: 'Quotes to approve', icon: FileSignature, description: 'Extra work the workshop needs your OK for.' },
      ],
    },
    {
      label: 'Account',
      items: [
        { id: 'invoices', label: 'Invoices', icon: FileText, count: unpaid, alert: unpaid > 0, description: 'Bills and payments.' },
        { id: 'offers', label: 'Offers', icon: Tag, description: 'Coupons you can use on your next booking.' },
        { id: 'notifications', label: 'Notifications', icon: Bell, count: unread, alert: unread > 0, description: 'Updates from the workshop.' },
        { id: 'profile', label: 'Profile', icon: User, description: 'Your contact details.' },
      ],
    },
  ];

  return (
    <PortalShell
      area="My account"
      groups={groups}
      activeId={activeTab}
      onSelect={handleTabChange}
      user={{ name: currentUser.name, email: currentUser.email, avatar: currentUser.avatar }}
      onSignOut={() => {
        AuthService.logout();
        navigate('/login');
      }}
      actions={
        <button
          onClick={() => navigate('/book-service')}
          className="px-3.5 py-2 rounded-lg bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold text-sm transition-colors flex items-center gap-1.5"
        >
          <Plus aria-hidden="true" className="w-4 h-4" />
          <span>
            Book<span className="hidden sm:inline"> a service</span>
          </span>
        </button>
      }
    >
      {activeTab === 'overview' && <CustomerOverviewTab m={m} />}
      {activeTab === 'vehicles' && <CustomerVehiclesTab m={m} />}
      {activeTab === 'bookings' && <CustomerBookingsTab m={m} />}
      {activeTab === 'history' && <CustomerHistoryTab m={m} />}
      {activeTab === 'invoices' && <CustomerInvoicesTab m={m} />}
      {activeTab === 'notifications' && <CustomerNotificationsTab m={m} />}
      {activeTab === 'profile' && <CustomerProfileTab m={m} />}
      {activeTab === 'inspections' && <CustomerInspectionsTab m={m} />}
      {activeTab === 'quotations' && <CustomerQuotationsTab m={m} />}
      {activeTab === 'reminders' && <CustomerRemindersTab m={m} />}
      {activeTab === 'offers' && <CustomerOffersTab m={m} />}

      {showAddVehicleModal && <CustomerAddVehicleModal m={m} />}
      {payingInvoice && <CustomerPayInvoiceModal m={m} />}
    </PortalShell>
  );
};
