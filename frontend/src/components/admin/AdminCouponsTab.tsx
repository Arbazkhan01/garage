import { Plus } from 'lucide-react';
import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminCouponsTab = ({ m }: { m: AdminDashboardModel }) => {
  const { coupons, setShowCouponModal } = m;
  return (
    <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex justify-between items-center border-b border-white/10 pb-4">
        <div>
          <h3 className="text-xl font-bold text-white">Coupons & Promotional Offers</h3>
          <p className="text-xs text-neutral-400">
            Manage discounts applied at booking checkout.
          </p>
        </div>
        <button
          onClick={() => setShowCouponModal(true)}
          className="px-4 py-2 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold text-xs flex items-center gap-1.5 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Create Coupon</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {coupons.map((c) => (
          <div
            key={c.code}
            className="p-5 rounded-xl bg-black/40 border border-white/10 flex flex-col justify-between space-y-3"
          >
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="font-mono text-base font-semibold text-white px-2 py-0.5 rounded bg-white/5 border border-white/10">
                  {c.code}
                </span>
                <span className="text-xs text-emerald-400 font-tech font-bold">
                  {c.discountType === 'percentage' ? `${c.value}% OFF` : `₹${c.value} OFF`}
                </span>
              </div>
              <p className="text-xs text-neutral-300 mt-2">{c.description}</p>
            </div>

            <div className="text-[11px] text-neutral-500 pt-3 border-t border-white/5 flex justify-between font-tech">
              <span>Min Order: ₹{c.minOrder.toLocaleString('en-IN')}</span>
              <span>Valid until: {c.validUntil}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
