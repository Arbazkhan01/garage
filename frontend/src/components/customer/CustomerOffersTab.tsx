import { type CustomerDashboardModel } from './useCustomerDashboard';

export const CustomerOffersTab = ({ m }: { m: CustomerDashboardModel }) => {
  const { couponCopied, setCouponCopied } = m;
  return (
    <div className="space-y-6">
      <div className="bg-[#141416] border border-white/10 rounded-2xl p-6">
        <div className="border-b border-white/10 pb-5">
          <span className="text-xs font-tech font-bold text-[#ff5500]">
            Exclusive Member Benefits
          </span>
          <h3 className="text-xl font-bold text-white mt-1">Owner Privileges & Workshop Vouchers</h3>
          <p className="text-xs text-neutral-400">
            Apply these codes during booking or show them at reception to redeem discounts.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
          {[
            {
              code: 'TORQX10',
              title: '10% Off Periodic Service',
              min: 'Min booking ₹4,500',
              valid: 'Valid until 31 Dec 2026',
              desc: 'Applies to Motul synthetic oil service packages on German, British, and Japanese sedans.'
            },
            {
              code: 'APEXCERAMIC',
              title: '₹2,000 Off Ceramic Shield',
              min: '9H Triple Layer Coating',
              valid: 'Valid until 31 Dec 2026',
              desc: 'Complimentary interior leather conditioning included with exterior ceramic package.'
            },
            {
              code: 'FREEPUC',
              title: 'Free PUC Certificate',
              min: 'With Any Major Service',
              valid: 'Ongoing Member Benefit',
              desc: 'Government registered emissions test and certificate included with periodic maintenance.'
            }
          ].map((offer, idx) => (
            <div key={idx} className="bg-[#141416] border border-white/[0.06] rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-tech text-neutral-400">{offer.valid}</span>
                  <span className="px-2 py-0.5 rounded bg-[#ff5500]/15 text-[#ff5500] font-tech text-[11px] font-bold">
                    Active
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-black/60 border border-dashed border-white/20 font-mono font-bold text-base text-center text-amber-400 mb-3">
                  {offer.code}
                </div>
                <h4 className="font-bold text-white text-sm mb-1">{offer.title}</h4>
                <p className="text-xs text-neutral-400 mb-2">{offer.desc}</p>
                <span className="text-[11px] text-neutral-500 font-mono block mb-4">{offer.min}</span>
              </div>

              <button
                onClick={() => {
                  navigator.clipboard.writeText(offer.code);
                  setCouponCopied(offer.code);
                  setTimeout(() => setCouponCopied(null), 2500);
                }}
                className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white font-tech text-xs border border-white/10"
              >
                {couponCopied === offer.code ? '✓ Code Copied!' : 'Copy Promo Code'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
