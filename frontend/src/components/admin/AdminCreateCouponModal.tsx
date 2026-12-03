import { type AdminDashboardModel } from './useAdminDashboard';

export const AdminCreateCouponModal = ({ m }: { m: AdminDashboardModel }) => {
  const { setShowCouponModal, couponDialogRef, newCouponCode, setNewCouponCode, newCouponDiscount, setNewCouponDiscount, newCouponType, setNewCouponType, newCouponMin, setNewCouponMin, handleCreateCoupon, showCouponModal } = m;
  if (!showCouponModal) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div ref={couponDialogRef} role="dialog" aria-modal="true" aria-labelledby="coupon-dialog-title" tabIndex={-1} className="bg-[#141416] border border-white/10 rounded-xl max-w-md w-full p-6 space-y-5 shadow-2xl">
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <h3 id="coupon-dialog-title" className="font-bold text-lg text-white">Create New Workshop Coupon</h3>
          <button aria-label="Close"
            onClick={() => setShowCouponModal(false)}
            className="text-neutral-400 hover:text-white"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleCreateCoupon} className="space-y-4 text-xs">
          <div>
            <label htmlFor="admin-coupon-code" className="block font-tech text-neutral-400 mb-1">Coupon Code</label>
            <input id="admin-coupon-code"
              type="text"
              required
              placeholder="e.g. FESTIVE20"
              value={newCouponCode}
              onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
              className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="admin-discount-type" className="block font-tech text-neutral-400 mb-1">Discount Type</label>
              <select id="admin-discount-type"
                value={newCouponType}
                onChange={(e) => setNewCouponType(e.target.value as any)}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="flat">Flat INR (₹)</option>
              </select>
            </div>
            <div>
              <label htmlFor="admin-discount-value" className="block font-tech text-neutral-400 mb-1">Discount Value</label>
              <input id="admin-discount-value"
                type="number"
                required
                value={newCouponDiscount}
                onChange={(e) => setNewCouponDiscount(Number(e.target.value))}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-min-order-value-inr" className="block font-tech text-neutral-400 mb-1">Min Order Value (INR)</label>
            <input id="admin-min-order-value-inr"
              type="number"
              value={newCouponMin}
              onChange={(e) => setNewCouponMin(Number(e.target.value))}
              className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#ff5500]/60"
            />
          </div>

          <div className="pt-3 border-t border-white/10 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCouponModal(false)}
              className="px-4 py-2 rounded-xl bg-white/5 text-neutral-300 font-tech"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold transition-colors"
            >
              Publish Coupon
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
