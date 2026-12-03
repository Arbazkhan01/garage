import { BRAND_INFO } from '../../data/automotiveData';
import { type CustomerDashboardModel } from './useCustomerDashboard';

export const CustomerProfileTab = ({ m }: { m: CustomerDashboardModel }) => {
  const { currentUser } = m;
  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 max-w-2xl space-y-6">
      <h2 className="sr-only">Profile</h2>

      <div className="space-y-4">
        <div>
          <label htmlFor="customer-full-name" className="block text-xs font-tech text-neutral-400 mb-1">Full Name</label>
          <input id="customer-full-name"
            type="text"
            defaultValue={currentUser.name}
            className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white focus:border-[#ff5500]/60 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="customer-email-address" className="block text-xs font-tech text-neutral-400 mb-1">Email Address</label>
          <input id="customer-email-address"
            type="email"
            defaultValue={currentUser.email}
            className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white focus:border-[#ff5500]/60 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="customer-whatsapp-phone-number" className="block text-xs font-tech text-neutral-400 mb-1">WhatsApp Phone Number</label>
          <input id="customer-whatsapp-phone-number"
            type="tel"
            defaultValue={currentUser.phone}
            className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm text-white font-mono focus:border-white/40 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="customer-default-pickup-address" className="block text-xs font-tech text-neutral-400 mb-1">Default Pickup Address ({BRAND_INFO.city})</label>
          <textarea id="customer-default-pickup-address"
            rows={3}
            defaultValue={currentUser.address}
            className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white focus:border-[#ff5500]/60 focus:outline-none"
          />
        </div>
        <button
          onClick={() => alert('Profile details updated successfully!')}
          className="px-6 py-2.5 rounded-xl bg-[#ff5500] text-white font-tech font-bold text-xs"
        >
          Save Profile Changes
        </button>
      </div>
    </div>
  );
};
