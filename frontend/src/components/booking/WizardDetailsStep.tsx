import { m as motion } from 'motion/react';
import { User } from 'lucide-react';
import { type BookingWizardModel } from './useBookingWizard';

export const WizardDetailsStep = ({ m }: { m: BookingWizardModel }) => {
  const { regNumber, setRegNumber, customerName, setCustomerName, customerPhone, setCustomerPhone, customerEmail, setCustomerEmail, additionalNotes, setAdditionalNotes } = m;
  return (
    <motion.div
      key="step-5"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div>
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
          <User className="w-5 h-5 text-[#ff5500]" />
          Step 5: Customer & Vehicle Notes
        </h3>
        <p className="text-xs text-neutral-400 mt-0.5">
          Who should our service advisors reach out to for updates and approvals?
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="wizard-full-name" className="block text-xs font-tech uppercase tracking-wider text-neutral-300 mb-2">
            Full Name
          </label>
          <input id="wizard-full-name"
            type="text"
            required
            value={customerName}
            placeholder="e.g. Rahul Sharma"
            autoComplete="name"
            onChange={(e) => setCustomerName(e.target.value)}
            className="w-full bg-[#171719] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-[#ff5500] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="wizard-phone-number-whatsapp-updates" className="block text-xs font-tech uppercase tracking-wider text-neutral-300 mb-2">
            Phone Number (WhatsApp updates)
          </label>
          <input id="wizard-phone-number-whatsapp-updates"
            type="tel"
            required
            value={customerPhone}
            placeholder="+91 98XXX XXXXX"
            autoComplete="tel"
            onChange={(e) => setCustomerPhone(e.target.value)}
            className="w-full bg-[#171719] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-[#ff5500] focus:outline-none font-mono"
          />
        </div>

        <div>
          <label htmlFor="wizard-email-address-for-invoices-rep" className="block text-xs font-tech uppercase tracking-wider text-neutral-300 mb-2">
            Email Address (For Invoices & Reports)
          </label>
          <input id="wizard-email-address-for-invoices-rep"
            type="email"
            required
            value={customerEmail}
            placeholder="you@example.com"
            autoComplete="email"
            onChange={(e) => setCustomerEmail(e.target.value)}
            className="w-full bg-[#171719] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-[#ff5500] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="wizard-vehicle-reg-number" className="block text-xs font-tech uppercase tracking-wider text-neutral-300 mb-2">
            Vehicle Reg Number
          </label>
          <input id="wizard-vehicle-reg-number"
            type="text"
            value={regNumber}
            onChange={(e) => setRegNumber(e.target.value.toUpperCase())}
            className="w-full bg-[#171719] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-[#ff5500] focus:outline-none font-mono"
          />
        </div>
      </div>

      <div>
        <label htmlFor="wizard-special-concerns-diagnostics-r" className="block text-xs font-tech uppercase tracking-wider text-neutral-300 mb-2">
          Special Concerns / Diagnostics Requests
        </label>
        <textarea id="wizard-special-concerns-diagnostics-r"
          rows={3}
          value={additionalNotes}
          onChange={(e) => setAdditionalNotes(e.target.value)}
          placeholder="e.g. Squeaking sound during cold morning starts, slight vibration at 100 km/h, check AC cooling performance..."
          className="w-full bg-[#171719] border border-white/10 rounded-xl p-3 text-sm text-white focus:border-[#ff5500] focus:outline-none"
        />
      </div>
    </motion.div>
  );
};
