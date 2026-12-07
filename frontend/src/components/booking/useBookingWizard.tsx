import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { VehicleBrand, FuelType } from '../../types';
import { useCatalog } from '../../services/catalogStore';
import { Analytics } from '../../services/analytics';
import { PricingService } from '../../services/pricingService';
import { BookingService } from '../../services/bookingService';
import { AuthService } from '../../services/authService';
import { BRAND_INFO } from '../../data/automotiveData';

export interface BookingWizardProps {
  initialServiceId?: string;
  onClose?: () => void;
}

export const TIME_SLOTS = [
  '09:00 AM - 11:00 AM',
  '11:30 AM - 01:30 PM',
  '02:30 PM - 04:30 PM',
  '05:00 PM - 07:00 PM'
];

/** State, data loading and handlers for BookingWizard. Panels receive the returned model. */
export function useBookingWizard({ initialServiceId }: BookingWizardProps) {
  const navigate = useNavigate();
  const currentUser = AuthService.getCurrentUser();

  // Wizard Step (1 to 6, then 7 for confirmation)
  const [step, setStep] = useState<number>(1);

  // Form State
  const [selectedBrand, setSelectedBrand] = useState<string>('BMW');
  const [selectedModel, setSelectedModel] = useState<string>('3 Series');
  const [selectedVariant, setSelectedVariant] = useState<string>('330i Gran Limousine M Sport (258hp)');
  const [fuelType, setFuelType] = useState<FuelType>('Petrol');
  const [regNumber, setRegNumber] = useState<string>('');

  const [selectedServiceId, setSelectedServiceId] = useState<string>(initialServiceId || 'periodic-service');
  const [serviceCategoryFilter, setServiceCategoryFilter] = useState<'all' | 'mechanical' | 'diagnostics' | 'detailing'>('all');

  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>(['oil-upgrade', 'ac-disinfecting']);

  // Next 14 dates for appointment
  const availableDates = useMemo(() => {
    const dates = [];
    const today = new Date();
    for (let i = 1; i <= 14; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      dates.push({
        iso: d.toISOString().split('T')[0],
        dayName: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dateNum: d.getDate(),
        month: d.toLocaleDateString('en-US', { month: 'short' })
      });
    }
    return dates;
  }, []);

  const [selectedDate, setSelectedDate] = useState<string>(availableDates[0]?.iso || '');
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>(TIME_SLOTS[0]);
  const [pickupDrop, setPickupDrop] = useState<'garage_drop' | 'pickup_only' | 'pickup_and_drop'>('garage_drop');
  const [pickupAddress, setPickupAddress] = useState<string>(currentUser?.address || '');

  // Customer Details
  const [customerName, setCustomerName] = useState<string>(currentUser?.name || '');
  const [customerPhone, setCustomerPhone] = useState<string>(currentUser?.phone || '');
  const [customerEmail, setCustomerEmail] = useState<string>(currentUser?.email || '');
  const [additionalNotes, setAdditionalNotes] = useState<string>('');

  // Inline validation message for the current step
  const [stepError, setStepError] = useState<string | null>(null);

  const validateStep = (current: number): string | null => {
    if (current === 4) {
      if (!selectedDate || !selectedTimeSlot) return 'Please choose a date and a time slot.';
      if (slotAvailability[selectedTimeSlot]?.isFull) return 'That time slot is full. Please pick another one.';
      if (pickupDrop !== 'garage_drop' && pickupAddress.trim().length < 10) {
        return 'Please enter your full pickup address (flat/house, society, street and landmark).';
      }
    }
    if (current === 5) {
      if (customerName.trim().length < 2) return 'Please enter your full name.';
      if (customerPhone.replace(/\D/g, '').length < 10) return 'Please enter a valid 10-digit phone number.';
      if (customerEmail.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(customerEmail.trim())) {
        return 'That email address does not look right.';
      }
    }
    return null;
  };

  // Coupon state
  const [couponInput, setCouponInput] = useState<string>('');
  const [appliedCoupon, setAppliedCoupon] = useState<string>('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);

  // Live bay capacity per slot for selected date
  const [slotAvailability, setSlotAvailability] = useState<Record<string, { availableCount: number; isFull: boolean }>>({});
  useEffect(() => {
    let cancelled = false;
    BookingService.getSlotAvailabilityForDate(selectedDate, TIME_SLOTS)
      .then((res) => {
        if (!cancelled) setSlotAvailability(res);
      })
      .catch(() => {
        if (!cancelled) setSlotAvailability({});
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDate, step]);

  // Confirmed booking state
  const [createdBookingId, setCreatedBookingId] = useState<string | null>(null);

  // Derived lists for Vehicle step (live catalogue, hidden brands/models/variants left out)
  const catalog = useCatalog();
  const brands = catalog.brands;
  const currentBrandObj: VehicleBrand | undefined = useMemo(() => {
    return brands.find((b) => b.name === selectedBrand) || brands[0];
  }, [selectedBrand, brands]);

  const currentModels = useMemo(() => {
    return currentBrandObj?.models || [];
  }, [currentBrandObj]);

  const currentModelObj = useMemo(() => {
    return currentModels.find((m) => m.name === selectedModel) || currentModels[0];
  }, [currentModels, selectedModel]);

  const currentVariants = useMemo(() => {
    return currentModelObj?.variants || [];
  }, [currentModelObj]);

  // Handle Brand selection
  const handleBrandChange = (brandName: string) => {
    setSelectedBrand(brandName);
    const b = brands.find((brand) => brand.name === brandName);
    if (b && b.models.length > 0) {
      const firstModel = b.models[0];
      setSelectedModel(firstModel.name);
      if (firstModel.variants.length > 0) {
        setSelectedVariant(firstModel.variants[0].name);
        if (firstModel.variants[0].fuelTypes.length > 0) {
          setFuelType(firstModel.variants[0].fuelTypes[0]);
        }
      }
    }
  };

  // Handle Model selection
  const handleModelChange = (modelName: string) => {
    setSelectedModel(modelName);
    const m = currentModels.find((model) => model.name === modelName);
    if (m && m.variants.length > 0) {
      setSelectedVariant(m.variants[0].name);
      if (m.variants[0].fuelTypes.length > 0) {
        setFuelType(m.variants[0].fuelTypes[0]);
      }
    }
  };

  // Toggle Addon
  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Live prices from the backend (bundled ones until they load); recompute when they arrive.

  // Live Price Calculation
  const priceBreakdown = useMemo(() => {
    return PricingService.calculatePricing({
      brandName: selectedBrand,
      modelName: selectedModel,
      variantName: selectedVariant,
      serviceId: selectedServiceId,
      addonIds: selectedAddonIds,
      pickupDrop,
      couponCode: appliedCoupon
    });
  }, [selectedBrand, selectedModel, selectedVariant, selectedServiceId, selectedAddonIds, pickupDrop, appliedCoupon, catalog]);

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError(null);
    if (!couponInput.trim()) {
      setAppliedCoupon('');
      return;
    }
    const testCalc = PricingService.calculatePricing({
      brandName: selectedBrand,
      modelName: selectedModel,
      variantName: selectedVariant,
      serviceId: selectedServiceId,
      addonIds: selectedAddonIds,
      pickupDrop,
      couponCode: couponInput.trim().toUpperCase()
    });

    if (testCalc.couponCode) {
      setAppliedCoupon(testCalc.couponCode);
      setCouponError(null);
    } else {
      // Drop any previously applied coupon so the price never shows a discount the user just replaced.
      setAppliedCoupon('');
      setCouponError('Invalid coupon or minimum order value not reached.');
    }
  };

  // Submit Booking. The ref blocks a second click in the same tick (before React re-renders the
  // disabled button); without it a double-click or impatient re-click created duplicate bookings.
  const submittingRef = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const handleConfirmBooking = async () => {
    if (submittingRef.current || createdBookingId) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      setBookingError(null);
      const booking = await BookingService.createBooking({
        customerName,
        customerPhone,
        customerEmail,
        customerAddress: pickupAddress,
        vehicleBrand: selectedBrand,
        vehicleModel: selectedModel,
        vehicleVariant: selectedVariant,
        vehicleRegNumber: regNumber,
        fuelType,
        serviceId: selectedServiceId,
        addonIds: selectedAddonIds,
        serviceDate: selectedDate,
        serviceTime: selectedTimeSlot,
        pickupDrop,
        pickupAddress: pickupDrop !== 'garage_drop' ? pickupAddress : undefined,
        additionalNotes,
        couponCode: appliedCoupon
      });

      setCreatedBookingId(booking.id);
      Analytics.lead('booking_wizard', { service_id: selectedServiceId, pickup: pickupDrop });
      setStep(7); // Success screen
    } catch (err: any) {
      setBookingError(err?.message || 'Failed to confirm booking due to workshop capacity.');
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleDownloadICS = () => {
    const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//${BRAND_INFO.name}//Service Booking//EN
BEGIN:VEVENT
SUMMARY:Car Service: ${selectedBrand} ${selectedModel} at ${BRAND_INFO.name}
DESCRIPTION:Service: ${selectedServiceId}. Booking ID: ${createdBookingId}. Workshop: ${BRAND_INFO.addressShort}.
LOCATION:${BRAND_INFO.addressShort}
STATUS:CONFIRMED
END:VEVENT
END:VCALENDAR`;

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${createdBookingId}-Booking.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredServices = useMemo(() => {
    if (serviceCategoryFilter === 'all') return catalog.services;
    return catalog.services.filter((s) => s.category === serviceCategoryFilter);
  }, [serviceCategoryFilter]);


  return {
    catalog,
    navigate,
    currentUser,
    step,
    setStep,
    selectedBrand,
    setSelectedBrand,
    selectedModel,
    setSelectedModel,
    selectedVariant,
    setSelectedVariant,
    fuelType,
    setFuelType,
    regNumber,
    setRegNumber,
    selectedServiceId,
    setSelectedServiceId,
    serviceCategoryFilter,
    setServiceCategoryFilter,
    selectedAddonIds,
    setSelectedAddonIds,
    availableDates,
    selectedDate,
    setSelectedDate,
    selectedTimeSlot,
    setSelectedTimeSlot,
    pickupDrop,
    setPickupDrop,
    pickupAddress,
    setPickupAddress,
    customerName,
    setCustomerName,
    customerPhone,
    setCustomerPhone,
    customerEmail,
    setCustomerEmail,
    additionalNotes,
    setAdditionalNotes,
    stepError,
    setStepError,
    validateStep,
    couponInput,
    setCouponInput,
    appliedCoupon,
    setAppliedCoupon,
    couponError,
    setCouponError,
    bookingError,
    setBookingError,
    slotAvailability,
    setSlotAvailability,
    createdBookingId,
    setCreatedBookingId,
    currentBrandObj,
    currentModels,
    currentModelObj,
    currentVariants,
    handleBrandChange,
    handleModelChange,
    toggleAddon,
    priceBreakdown,
    handleApplyCoupon,
    handleConfirmBooking,
    isSubmitting,
    handleDownloadICS,
    filteredServices,
  };
}

export type BookingWizardModel = ReturnType<typeof useBookingWizard>;
