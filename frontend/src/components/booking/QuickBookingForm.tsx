import React, { useEffect, useState } from 'react';
import { m as motion } from 'motion/react';
import { User, Phone, Car, Wrench, Calendar, Clock, FileText, ArrowRight } from 'lucide-react';
import { SERVICES_DATA } from '../../data/automotiveData';
import { VEHICLE_DATABASE } from '../../data/vehicleData';
import { BookingService } from '../../services/bookingService';
import { reportError } from '../../services/apiClient';
import { Analytics } from '../../services/analytics';
import { useCatalog } from '../../services/catalogStore';
import { catalogIdFor, formatRupees, INSPECTION_SERVICE_ID } from '../../config/serviceCatalog';
import { BookingFormData } from '../../types';
import { QuickField, inputCls } from './QuickField';

export const TIME_SLOTS = [
  '09:00 AM - 11:00 AM (Morning)',
  '11:30 AM - 01:30 PM (Midday)',
  '02:30 PM - 04:30 PM (Afternoon)',
  '05:00 PM - 07:00 PM (Evening)',
];

// The price catalogue's brands first, then other common brands it has no model list for yet.
const EXTRA_BRANDS = ['Mahindra', 'Kia', 'MG', 'Renault', 'Nissan', 'Jeep', 'Land Rover'];
const brandOptions = (catalogBrands: string[]) => [...new Set([...catalogBrands, ...EXTRA_BRANDS]), 'Other'];
const BRANDS = brandOptions(VEHICLE_DATABASE.map((b) => b.name));

export const emptyQuickBooking = (): BookingFormData => ({
  fullName: '',
  phone: '',
  vehicleBrand: BRANDS[0],
  vehicleModel: '',
  serviceRequired: '',
  preferredDate: '',
  preferredTime: TIME_SLOTS[0],
  additionalNotes: '',
});

/** Catalogue service for a marketing card title; `requested` is set when it is booked as an inspection. */
function resolvePreselected(title?: string): { serviceId: string; requested: string | null } {
  const card = SERVICES_DATA.find((s) => s.title === title);
  if (!card) return { serviceId: 'periodic-service', requested: null };
  const id = catalogIdFor(card.id);
  return id ? { serviceId: id, requested: null } : { serviceId: INSPECTION_SERVICE_ID, requested: card.title };
}

type Errors = Partial<Record<keyof BookingFormData, string>>;

interface Props {
  preselectedService?: string;
  onBooked: (id: string, data: BookingFormData) => void;
}

/** The short booking form on the home page (name, phone, car, service, date). */
export const QuickBookingForm: React.FC<Props> = ({ preselectedService, onBooked }) => {
  const { services, brands } = useCatalog();
  const brandNames = brandOptions(brands.map((b) => b.name));
  const [formData, setFormData] = useState<BookingFormData>(emptyQuickBooking);
  const [serviceId, setServiceId] = useState(() => resolvePreselected(preselectedService).serviceId);
  const [requested, setRequested] = useState<string | null>(() => resolvePreselected(preselectedService).requested);
  const [errors, setErrors] = useState<Errors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!preselectedService) return;
    const r = resolvePreselected(preselectedService);
    setServiceId(r.serviceId);
    setRequested(r.requested);
  }, [preselectedService]);

  // Set after mount: the home page is prerendered at build time, so a render-time date would be the build date.
  const [tomorrowStr, setTomorrowStr] = useState<string | undefined>(undefined);
  useEffect(() => setTomorrowStr(new Date(Date.now() + 86400000).toISOString().split('T')[0]), []);

  const set = (field: keyof BookingFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validate = () => {
    const errs: Errors = {};
    if (formData.fullName.trim().length < 3) errs.fullName = 'Please enter your full name (at least 3 letters).';
    if (formData.phone.replace(/[^0-9+]/g, '').length < 10) errs.phone = 'Please enter a valid 10-digit phone number.';
    if (!formData.vehicleModel.trim()) errs.vehicleModel = 'Please enter your car model (e.g. Swift, Creta, City).';
    if (!formData.preferredDate) errs.preferredDate = 'Please pick a date.';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    const service = services.find((s) => s.id === serviceId);
    const notes = [requested && `Customer asked about: ${requested}`, formData.additionalNotes].filter(Boolean).join('\n');

    setIsSubmitting(true);
    try {
      const created = await BookingService.createBooking({
        customerName: formData.fullName,
        customerPhone: formData.phone,
        vehicleBrand: formData.vehicleBrand,
        vehicleModel: formData.vehicleModel,
        serviceId,
        serviceDate: formData.preferredDate,
        serviceTime: formData.preferredTime,
        pickupDrop: 'garage_drop',
        additionalNotes: notes,
      });
      Analytics.lead('booking_quick', { vehicle_brand: formData.vehicleBrand });
      onBooked(created.id, { ...formData, serviceRequired: requested ?? service?.title ?? serviceId });
    } catch (err) {
      reportError(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <QuickField id="booking-full-name" label="Full name *" icon={User} error={errors.fullName}>
          <input id="booking-full-name" type="text" autoComplete="name" value={formData.fullName}
            onChange={(e) => set('fullName', e.target.value)} placeholder="e.g. Rahul Patil" className={inputCls(errors.fullName)} />
        </QuickField>
        <QuickField id="booking-phone-number" label="Phone number *" icon={Phone} error={errors.phone}>
          <input id="booking-phone-number" type="tel" autoComplete="tel" value={formData.phone}
            onChange={(e) => set('phone', e.target.value)} placeholder="+91 98765 43210" className={inputCls(errors.phone)} />
        </QuickField>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <QuickField id="booking-vehicle-brand" label="Car brand *" icon={Car}>
          <select id="booking-vehicle-brand" value={formData.vehicleBrand}
            onChange={(e) => set('vehicleBrand', e.target.value)} className={inputCls()}>
            {brandNames.map((b) => <option key={b} value={b} className="bg-[#1c1c1f]">{b}</option>)}
          </select>
        </QuickField>
        <QuickField id="booking-vehicle-model-year" label="Car model & year *" icon={Car} error={errors.vehicleModel}>
          <input id="booking-vehicle-model-year" type="text" value={formData.vehicleModel}
            onChange={(e) => set('vehicleModel', e.target.value)} placeholder="e.g. Swift VXi (2021)" className={inputCls(errors.vehicleModel)} />
        </QuickField>
      </div>

      <QuickField id="booking-service-required" label="Service *" icon={Wrench}>
        <select id="booking-service-required" value={serviceId}
          onChange={(e) => { setServiceId(e.target.value); setRequested(null); }} className={inputCls()}>
          {services.map((s) => (
            <option key={s.id} value={s.id} className="bg-[#1c1c1f]">
              {s.title}{s.basePriceEconomy ? ` (from ${formatRupees(s.basePriceEconomy)})` : ''}
            </option>
          ))}
        </select>
        {requested && (
          <p className="text-xs text-neutral-400 mt-1">We will check your car first for: {requested}</p>
        )}
      </QuickField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <QuickField id="booking-preferred-date" label="Date *" icon={Calendar} error={errors.preferredDate}>
          <input id="booking-preferred-date" type="date" min={tomorrowStr} value={formData.preferredDate}
            onChange={(e) => set('preferredDate', e.target.value)} className={inputCls(errors.preferredDate)} />
        </QuickField>
        <QuickField id="booking-preferred-time" label="Time *" icon={Clock}>
          <select id="booking-preferred-time" value={formData.preferredTime}
            onChange={(e) => set('preferredTime', e.target.value)} className={inputCls()}>
            {TIME_SLOTS.map((slot) => <option key={slot} value={slot} className="bg-[#1c1c1f]">{slot}</option>)}
          </select>
        </QuickField>
      </div>

      <QuickField id="booking-additional-notes" label="Anything we should know? (optional)" icon={FileText}>
        <textarea id="booking-additional-notes" rows={3} value={formData.additionalNotes}
          onChange={(e) => set('additionalNotes', e.target.value)}
          placeholder="Warning lights, noises, or your pickup address..." className={`${inputCls()} resize-none`} />
      </QuickField>

      <motion.button
        whileTap={{ scale: 0.99 }}
        disabled={isSubmitting}
        type="submit"
        id="submit-booking-btn"
        className="w-full py-4 rounded-xl bg-[#ff5500] hover:bg-[#ff6a1a] disabled:opacity-70 text-white font-tech font-bold text-sm uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
      >
        {isSubmitting ? (
          <>
            <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            <span>Sending...</span>
          </>
        ) : (
          <>
            <span>Book my service</span>
            <ArrowRight className="w-4 h-4" />
          </>
        )}
      </motion.button>

      <p className="text-xs text-center text-neutral-400">
        You get a booking ID straight away, and we call you to confirm the slot.
      </p>
    </form>
  );
};
