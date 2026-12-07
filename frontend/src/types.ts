export type VehicleCategory = 'economy' | 'premium' | 'luxury';
export type FuelType = 'Petrol' | 'Diesel' | 'Hybrid' | 'Electric' | 'CNG';

export interface VehicleVariant {
  name: string;
  fuelTypes: FuelType[];
  engineSize?: string;
  multiplier: number; // e.g. 1.0 for base, 1.15 for higher trim/performance
  /** Hidden by the owner: no longer offered, but old cars with it still price. */
  hidden?: boolean;
}

export interface VehicleModel {
  name: string;
  category: VehicleCategory;
  image?: string;
  variants: VehicleVariant[];
  hidden?: boolean;
}

export interface VehicleBrand {
  name: string;
  country: string;
  category: VehicleCategory;
  logo?: string;
  models: VehicleModel[];
  /** False when the owner hid the whole brand. Missing means shown. */
  active?: boolean;
}

export interface CustomerVehicle {
  id: string;
  userId: string;
  regNumber: string;
  brand: string;
  model: string;
  variant: string;
  year: number;
  fuelType: FuelType;
  currentKm: number;
  vin?: string;
  lastServiceDate?: string;
  nextServiceDueKm?: number;
  nextServiceDueDate?: string;
  insuranceExpiry?: string;
  pucExpiry?: string;
  createdAt: string;
}

export interface ServiceItem {
  id: string;
  title: string;
  category: 'all' | 'mechanical' | 'diagnostics' | 'detailing';
  shortDesc: string;
  detailedDesc: string;
  duration: string;
  priceEstimate: string;
  iconName: string;
  image: string;
  features: string[];
  basePriceEconomy?: number;
  basePricePremium?: number;
  basePriceLuxury?: number;
  isInspectionDependent?: boolean;
  /** False when hidden (only the catalogue manager's list includes hidden services). */
  active?: boolean;
}

export interface AddonOption {
  id: string;
  title: string;
  description: string;
  category: 'engine' | 'climate' | 'wheels' | 'cleaning' | 'safety' | 'convenience';
  priceEconomy: number;
  pricePremium: number;
  priceLuxury: number;
  duration?: string;
  active?: boolean;
}

export type ServiceLifecycleStatus =
  | 'BOOKING_CONFIRMED'
  | 'VEHICLE_RECEIVED'
  | 'INSPECTION'
  | 'DIAGNOSIS'
  | 'QUOTE_PENDING'
  | 'APPROVAL_PENDING'
  | 'PARTS_RESERVED'
  | 'WORK_IN_PROGRESS'
  | 'QUALITY_CHECK'
  | 'READY_FOR_DELIVERY'
  | 'OUT_FOR_DELIVERY'
  | 'COMPLETED'
  | 'CANCELLED';

export type ServiceStatus =
  | ServiceLifecycleStatus
  | 'booking_confirmed'
  | 'vehicle_received'
  | 'inspection'
  | 'diagnosis'
  | 'quote_sent'
  | 'quote_approved'
  | 'quote_pending'
  | 'approval_pending'
  | 'parts_reserved'
  | 'work_in_progress'
  | 'quality_check'
  | 'ready_for_pickup'
  | 'ready_for_delivery'
  | 'out_for_delivery'
  | 'completed'
  | 'cancelled';

export interface PriceBreakdown {
  serviceBasePrice: number;
  partsEstimate: number;
  labourCharges: number;
  addonsTotal: number;
  pickupDropFee: number;
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  gstAmount: number; // 18%
  grandTotal: number;
  isInspectionSubject?: boolean;
}

export interface Booking {
  id: string;
  /** Money taken before the bill was made (pending + confirmed). */
  advancePaid?: number;
  /** Part 3: what must be paid before work starts (customers get amounts only). */
  advanceRequirement?: AdvanceRequirement;
  /** Staff list only: advance still missing before work can start (0 once started). */
  advanceMissing?: number;
  /** Part 4: insurance claim on this booking, if any. */
  insuranceClaim?: InsuranceClaim;
  /** Staff only: open credit this customer already owes on other bills. */
  customerDue?: number;
  /** Staff only: money the owner waived for this customer before (active waivers). */
  customerWaived?: number;
  userId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerAddress?: string;
  vehicleBrand: string;
  vehicleModel: string;
  vehicleVariant: string;
  vehicleRegNumber?: string;
  fuelType: FuelType;
  serviceId: string;
  serviceName: string;
  addonIds: string[];
  serviceDate: string;
  serviceTime: string;
  pickupDrop: 'garage_drop' | 'pickup_only' | 'pickup_and_drop';
  pickupAddress?: string;
  additionalNotes?: string;
  status: ServiceStatus;
  jobCardId?: string;
  jobCardNumber?: string;
  technicianId?: string;
  bayNumber?: string;
  deliveryType?: 'workshop_pickup' | 'doorstep_delivery';
  deliveryTimestamp?: string;
  driverName?: string;
  priceBreakdown: PriceBreakdown;
  createdAt: string;
  updatedAt: string;
  estimatedCompletion?: string;
}

export type HealthStatus = 'GOOD' | 'ATTENTION' | 'URGENT' | 'CRITICAL';

export interface InspectionItem {
  id: string;
  name: string;
  status: HealthStatus;
  notes?: string;
  measurement?: string; // e.g. "6.5 mm", "12.6V"
}

export interface InspectionCategory {
  title: string;
  icon: string;
  items: InspectionItem[];
}

export interface InspectionReport {
  id: string;
  bookingId: string;
  technicianId: string;
  technicianName: string;
  vehicleReg: string;
  vehicleName: string;
  odometer: number;
  date: string;
  categories: {
    engine: InspectionCategory;
    brakes: InspectionCategory;
    tyres: InspectionCategory;
    battery: InspectionCategory;
    suspension: InspectionCategory;
    ac: InspectionCategory;
  };
  overallHealthScore: number; // 0-100
  technicianNotes: string;
  recommendations: string[];
}

export interface QuotationItem {
  id: string;
  name: string;
  type: 'parts' | 'labour' | 'addon';
  cost: number;
}

export interface Quotation {
  id: string;
  bookingId: string;
  quotationNumber: string;
  date: string;
  items: QuotationItem[];
  subtotal: number;
  gst: number;
  total: number;
  status: 'pending' | 'approved' | 'rejected' | 'changes_requested';
  customerNotes?: string;
  /** Returned by approval when work must wait for an advance (Part 3). */
  advanceNeeded?: AdvanceRequirement;
}

export interface InvoiceItem {
  description: string;
  quantity: number;
  rate: number;
  amount: number;
}

export interface Invoice {
  id: string;
  /** Set while an approved credit on this bill is still open. */
  duePromiseDate?: string;
  invoiceNumber: string;
  bookingId: string;
  jobCardId?: string;
  jobCardNumber?: string;
  date: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerAddress?: string;
  vehicleDetails: string;
  vehicleReg?: string;
  items: InvoiceItem[];
  subtotal: number;
  discount: number;
  couponCode?: string;
  gst: number;
  cgst?: number;
  sgst?: number;
  gstin?: string;
  sacCode?: string;
  total: number;
  paidAmount?: number;
  remainingAmount?: number;
  /** settled = closed with part of the balance waived by the owner. */
  paymentStatus: 'pending' | 'paid' | 'settled' | 'failed' | 'refunded' | 'partially_paid' | 'PARTIALLY_PAID' | 'PAID' | 'PENDING' | 'void';
  /** Money the owner waived (a settlement): never part of paidAmount. */
  waivedAmount?: number;
  waivers?: InvoiceWaiver[];
  /** Part 4: what a cashless insurer pays (not the customer's debt), and the claim. */
  insurerShare?: number;
  insuranceClaim?: InsuranceClaim;
  paymentMethod?: 'UPI' | 'Card' | 'Net Banking' | 'Razorpay' | 'Cash at Counter';
  transactionId?: string;
  paidAt?: string;
  /** Counter discount (part of `discount`, the rest is the booking coupon) and why it was given. */
  extraDiscount?: number;
  discountReason?: string;
  /** Money owed back to the customer (an advance above the bill, or a part an insurer later covered). */
  refundDue?: number;
  extraReceived?: number;
  refunds?: InvoiceRefund[];
  /** A voided bill stays on record; replacedBy is the fresh bill made in its place. */
  voidedAt?: string;
  voidedBy?: string;
  voidReason?: string;
  replacedBy?: string;
}

export interface InvoiceRefund {
  id: string;
  amount: number;
  method: 'Cash at Counter' | 'UPI' | 'Bank transfer' | 'Card';
  reference?: string;
  note?: string;
  recordedBy: string;
  createdAt: string;
}

/** Part 3: advance before work starts (GET /api/bookings/{id} advanceRequirement, or a 409 ADVANCE_NEEDED body). */
export interface AdvanceRequirement {
  required: number;
  paid: number;
  missing: number;
  oldDuesTotal: number;
  canStart: boolean;
  workStarted: boolean;
  /** Staff only from here. */
  base?: number;
  reasons?: ('big_quote' | 'owes_money' | 'waived_before')[];
  oldDues?: PastDue[];
  override?: { reason: string; by: string; at: string } | null;
}

export interface AdvanceRules {
  enabled: boolean;
  quoteThreshold: number;
  percent: number;
}

/** Part 4: insurance claim. Cashless: the insurer pays `approvedAmount` to the garage; the customer pays the rest. */
export interface InsuranceClaim {
  id: string;
  bookingId: string;
  invoiceId?: string;
  mode: 'cashless' | 'reimbursement';
  insurerName: string;
  policyNumber: string;
  claimNumber: string;
  surveyorName?: string;
  approvedAmount?: number;
  insurerPaid: number;
  status: 'open' | 'approved' | 'settled' | 'closed_short';
  notes?: string;
  receivable: number;
  customerRefundDue: number;
  createdAt: string;
}

/** A row of GET /api/insurance-claims (insurer receivables). */
export interface InsuranceReceivable extends InsuranceClaim {
  invoiceNumber?: string;
  share: number;
  customerName: string;
  customerPhone: string;
  vehicle: string;
  daysOpen: number;
}

/** A bill of the same customer whose car already left and still owes money. */
export interface PastDue {
  invoiceId: string;
  invoiceNumber: string;
  remaining: number;
  promiseDate: string | null;
  daysLate: number;
}

/** GET /api/invoices/{id}/handover-status: what must be paid or approved before the car goes. */
export interface HandoverStatus {
  uncovered: number;
  totalOwed: number;
  pastDues: PastDue[];
  latestApproval: DueApproval | null;
}

/** Part of a bill's balance the owner let go (POST /api/invoices/{id}/waive). */
export interface InvoiceWaiver {
  id: string;
  invoiceId: string;
  amount: number;
  reason: string;
  createdByName: string;
  createdAt: string;
  undoneAt?: string;
  undoneByName?: string;
}

/** The latest reminder about a bill. */
export interface ReminderInfo {
  channel: 'whatsapp' | 'email' | 'inapp';
  stage: ReminderStage;
  at: string;
  by: string;
}

export type ReminderStage = 'due_tomorrow' | 'due_today' | 'overdue' | 'final';

/** One customer to remind today (GET /api/dues/reminders/today) or to call (GET /api/dues/call-list). */
export interface ReminderRow {
  customerKey: string;
  customerName: string;
  customerPhone: string;
  stage?: ReminderStage;
  totalDue: number;
  daysLate: number;
  invoices: DueInvoice[];
  lastReminder: ReminderInfo | null;
  message?: string;
}

export interface Technician {
  id: string;
  name: string;
  role: string;
  specialization: string;
  experienceYears: number;
  activeJobs: number;
  completedJobs: number;
  rating: number;
  phone: string;
  avatar: string;
  status: 'available' | 'busy' | 'off_duty';
  /** Shift times, "HH:MM" (garage local time). Always set by the API; the bundled seed data leaves them to the DB defaults. */
  shiftStart?: string;
  shiftEnd?: string;
}

export type PaymentStatus = 'pending' | 'success' | 'rejected' | 'failed';

/** One payment attempt on an invoice (GET /api/invoices/{id}/payments, GET /api/payments). */
export interface PaymentRecord {
  id: string;
  /** Absent for an advance taken before the bill existed. */
  invoiceId?: string;
  amount: number;
  method: string;
  transactionId: string;
  status: PaymentStatus;
  createdAt: string;
  /** upi = customer's UPI claim (staff verify it), razorpay = online checkout, counter = recorded by staff,
   *  driver = collected by a driver at the drop (staff verify it once the money reaches the garage) */
  gateway?: 'upi' | 'razorpay' | 'counter' | 'driver';
  utr?: string;
  payerName?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  note?: string;
  /** Only in the staff queue (GET /api/payments). Driver who holds the money, for driver collections. */
  collectedBy?: string;
  invoiceNumber?: string;
  customerName?: string;
  customerPhone?: string;
  bookingId?: string;
  invoiceTotal?: number;
}

/** GET /api/payments/config: which ways to pay are switched on. */
export interface PaymentConfig {
  /** false = customers pay at handover (driver or counter); the website shows no way to pay online. */
  online: boolean;
  upi: boolean;
  razorpay: boolean;
  razorpayKeyId?: string;
}

/** Performance numbers computed by the backend from job cards and quality checks. */
export interface TechnicianPerformance {
  technicianId?: string;
  thisWeek: number;
  thisMonth: number;
  allTime: number;
  /** Average hours from check-in to work finished. */
  avgHours: number | null;
  qcChecks: number;
  /** Percent of quality checks passed, null when there are none yet. */
  qcPassRate: number | null;
  reworks: number;
  rating: number;
}

export interface TechnicianCurrentJob {
  jobCardId: string;
  jobCardNumber: string;
  bookingId: string;
  vehicle: string;
  regNumber: string;
  status: string;
  bay: string;
  bayType: string | null;
  checkedInAt: string | null;
}

export interface TechnicianRecentJob {
  jobCardId: string;
  jobCardNumber: string;
  vehicle: string;
  service: string;
  finishedAt: string | null;
  hours: number | null;
  qc: 'PASS' | 'FAIL' | null;
  reworks: number;
}

export interface TechnicianSummary {
  technician: Pick<Technician, 'id' | 'name' | 'role' | 'specialization' | 'status' | 'rating'>;
  shift: { start: string; end: string };
  current: TechnicianCurrentJob[];
  performance: TechnicianPerformance;
  recent: TechnicianRecentJob[];
}

export interface ServiceBay {
  id: string;
  name: string;
  type: 'Mechanical' | 'Diagnostics' | 'Detailing' | 'Wheel Bay' | 'Inspection Lift';
  status: 'empty' | 'occupied' | 'maintenance';
  currentBookingId?: string;
  vehicleModel?: string;
  technicianName?: string;
  /** False once the owner retired the bay (kept for history, not used for new work). */
  active?: boolean;
}

export interface Coupon {
  code: string;
  description: string;
  discountType: 'percentage' | 'flat';
  value: number; // percentage (e.g. 10 for 10%) or flat INR (e.g. 500)
  minOrder: number;
  maxDiscount?: number;
  validUntil: string;
  applicableServices?: string[];
  active: boolean;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'reminder';
  read: boolean;
  createdAt: string;
  link?: string;
}

/** admin = owner (everything); staff = office account limited by `permissions`; driver = own pickups/drops only. */
export type UserRole = 'customer' | 'admin' | 'staff' | 'technician' | 'driver';

/** Keep in sync with PERMISSIONS in backend/app/permissions.py. */
export type Permission =
  | 'bookings.manage'
  | 'jobcards.manage'
  | 'pickup.manage'
  | 'enquiries.manage'
  | 'inventory.view'
  | 'inventory.manage'
  | 'invoices.view'
  | 'invoices.manage'
  | 'pricing.manage'
  | 'catalog.manage'
  | 'content.manage'
  | 'workshop.setup'
  | 'coupons.manage'
  | 'reviews.manage'
  | 'workshop.manage'
  | 'reports.view'
  | 'audit.view'
  /** Owner only by default: let a car go with money still owed (credit). */
  | 'credit.approve'
  | 'invoices.void'
  | 'discounts.approve'
  | 'bills.setup';

/** The bill's letterhead, footer and GSTIN (GET/PUT /api/bill-settings). Empty letterhead fields show the garage details. */
export interface BillSettings {
  businessName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  /** Empty = the garage has no GSTIN; bills then say "Bill" instead of "Tax Invoice". */
  gstin: string;
  footerLines: string[];
  signatureText: string;
  /** Which parts each PDF shows (all on by default). */
  show: BillShow;
  /** Uploaded company signature and stamp as PNG data URLs ('' = none). Saved through their own endpoint. */
  signatureImage: string;
  stampImage: string;
}

export interface BillShow {
  bill: { qtyRate: boolean; payments: boolean; upi: boolean; warranty: boolean; signature: boolean };
  jobCard: { complaint: boolean; findings: boolean; estimate: boolean; signatures: boolean };
  quotation: { typeColumn: boolean; notes: boolean; howToApprove: boolean; estimateNote: boolean; signature: boolean };
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  address?: string;
  avatar?: string;
  memberSince: string;
  /** Effective permissions (owners: all of them). Empty for customers and technicians. */
  permissions?: Permission[];
  /** True until the user replaces the temporary password the owner gave them. */
  mustChangePassword?: boolean;
}

/** A row of the owner's "Staff & access" screen (GET /api/admin/staff). */
export interface StaffAccount extends UserProfile {
  isActive: boolean;
  /** The keys the owner ticked (staff role only); `permissions` adds the implied ones. */
  grantedPermissions: Permission[];
  lastLoginAt?: string;
  createdAt?: string;
  technicianId?: string | null;
}

export interface PermissionInfo {
  key: Permission;
  label: string;
  description: string;
}

export interface PermissionPreset {
  id: string;
  label: string;
  description: string;
  permissions: Permission[];
}

export interface ReviewItem {
  id: string;
  name: string;
  location: string;
  carModel: string;
  rating: number;
  quote: string;
  serviceType: string;
  avatar: string;
  approved: boolean;
  date: string;
}

export interface ActiveOffer {
  id: string;
  title: string;
  description: string;
  discountText: string;
  code: string;
  validUntil: string;
  applicableBrands: string[];
}

// Preserve existing UI types
export interface StatItem {
  value: number;
  suffix: string;
  label: string;
  sublabel: string;
}

export interface GalleryProject {
  id: string;
  title: string;
  carModel: string;
  category: string;
  image: string;
  aspect: 'square' | 'wide' | 'tall';
  description: string;
  workDone: string[];
}

export interface BeforeAfterItem {
  id: string;
  title: string;
  carModel: string;
  description: string;
  beforeImg: string;
  afterImg: string;
  beforeLabel: string;
  afterLabel: string;
}

export interface TestimonialItem {
  id: string;
  name: string;
  location: string;
  carModel: string;
  rating: number;
  quote: string;
  serviceType: string;
  avatar: string;
}

/** A person shown in the home page "Meet the team" section (TEAM_MEMBERS in automotiveData.ts). */
export interface TeamMember {
  name: string;
  role: string;
  /** e.g. 12 → "12 years experience". */
  yearsExperience?: number;
  /** One short line, e.g. "Maruti & Hyundai specialist". */
  note?: string;
  /** A photo in public/images, e.g. '/images/team-ravi.webp' (run `npm run images` first). Initials are shown without one. */
  photo?: string;
}

export interface ProcessStep {
  number: string;
  title: string;
  description: string;
  details: string;
  iconName: string;
}

export interface BookingFormData {
  fullName: string;
  phone: string;
  vehicleBrand: string;
  vehicleModel: string;
  serviceRequired: string;
  preferredDate: string;
  preferredTime: string;
  additionalNotes: string;
}

export type JobStatus =
  | 'OPEN'
  | 'BOOKING_CONFIRMED'
  | 'VEHICLE_RECEIVED'
  | 'INSPECTION'
  | 'DIAGNOSIS'
  | 'QUOTE_PENDING'
  | 'APPROVAL_PENDING'
  | 'PARTS_RESERVED'
  | 'WORK_IN_PROGRESS'
  | 'QUALITY_CHECK'
  | 'READY_FOR_DELIVERY'
  | 'OUT_FOR_DELIVERY'
  | 'COMPLETED'
  | 'CANCELLED';

export type QCItemStatus = 'PASS' | 'FAIL' | 'NOT_CHECKED';

export interface QualityCheckAudit {
  id: string;
  jobCardId: string;
  inspectorName: string;
  items: {
    engine: QCItemStatus;
    brakes: QCItemStatus;
    tyres: QCItemStatus;
    lights: QCItemStatus;
    ac: QCItemStatus;
    fluidLevels: QCItemStatus;
    electrical: QCItemStatus;
    exterior: QCItemStatus;
    interior: QCItemStatus;
    roadTest: QCItemStatus;
  };
  overallStatus: 'PASS' | 'FAIL';
  failureReasons?: string[];
  notes?: string;
  timestamp: string;
}

export type PartRequestStatus = 'REQUESTED' | 'APPROVED' | 'RESERVED' | 'ISSUED' | 'REJECTED';

export interface PartRequest {
  id: string;
  jobCardId: string;
  technicianId: string;
  technicianName: string;
  partId: string;
  partName: string;
  partNumber: string;
  quantity: number;
  status: PartRequestStatus;
  requestedAt: string;
  resolvedAt?: string;
  notes?: string;
}

export interface ServiceHistoryRecord {
  id: string;
  vehicleId?: string;
  vehicleReg: string;
  vehicleName: string;
  customerName: string;
  customerEmail: string;
  date: string;
  odometer: number;
  serviceType: string;
  partsUsed: string[];
  partsCost: number;
  labourCost: number;
  totalCost: number;
  technicianName: string;
  jobCardNumber: string;
  invoiceNumber: string;
  notes?: string;
}

export interface JobCardPartItem {
  id: string;
  inventoryPartId?: string;
  name: string;
  partNumber?: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface JobCardLabourItem {
  id: string;
  description: string;
  hours: number;
  ratePerHour: number;
  total: number;
}

export interface JobCardAdditionalWorkItem {
  id: string;
  description: string;
  partsCost: number;
  labourCost: number;
  gst: number;
  total: number;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
  respondedAt?: string;
}

export interface JobCard {
  id: string;
  jobCardNumber: string;
  bookingId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerAddress?: string;
  vehicleBrand: string;
  vehicleModel: string;
  vehicleVariant: string;
  vehicleRegNumber: string;
  serviceAdvisor: string;
  assignedTechnicianId: string;
  assignedTechnicianName: string;
  serviceBay: string;
  checkInDate: string;
  expectedDeliveryDate: string;
  currentKm: number;
  customerComplaint: string;
  technicianDiagnosis: string;
  workRequired: string[];
  partsRequired: JobCardPartItem[];
  labour: JobCardLabourItem[];
  additionalWork: JobCardAdditionalWorkItem[];
  inspectionId?: string;
  quotationId?: string;
  invoiceId?: string;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NOT_REQUIRED';
  paymentStatus: 'PENDING' | 'PAID' | 'PARTIAL';
  jobStatus: JobStatus;
  notes: string[];
  photos: string[];
  createdAt: string;
  updatedAt: string;
}

export interface InventoryPart {
  id: string;
  name: string;
  partNumber: string;
  brand: string;
  category: string;
  compatibleVehicles: string[];
  supplier: string;
  purchasePrice: number;
  sellingPrice: number;
  gst: number;
  stockQuantity: number;
  reservedQuantity: number;
  minStock: number;
  warehouseLocation: string;
  createdAt: string;
}

export type PickupDropStatus =
  | 'REQUESTED'
  | 'DRIVER_ASSIGNED'
  | 'DRIVER_EN_ROUTE'
  | 'VEHICLE_PICKED_UP'
  | 'AT_WORKSHOP'
  | 'READY_FOR_DROP'
  | 'DELIVERED';

export interface PickupDropRequest {
  id: string;
  bookingId: string;
  customerName: string;
  customerPhone: string;
  vehicleInfo: string;
  pickupAddress: string;
  dropAddress: string;
  /** Set when the driver was picked from the team (a driver login); empty for an outside driver. */
  driverUserId?: string;
  driverName?: string;
  driverPhone?: string;
  date: string;
  time: string;
  status: PickupDropStatus;
  notes?: string;
}

/** A driver account offered in the assign dropdown (GET /api/drivers). */
export interface TeamDriver {
  id: string;
  name: string;
  phone: string;
  openTrips: number;
}

/** A trip as the driver portal sees it (GET /api/driver/tasks): no prices, no customer email. */
export interface DriverTask {
  id: string;
  bookingId: string;
  customerName: string;
  customerPhone: string;
  vehicleInfo: string;
  pickupAddress: string;
  dropAddress: string;
  date: string;
  time: string;
  status: PickupDropStatus;
  notes?: string | null;
  /** The step the driver records next, or null when it's the workshop's turn / the trip is done. */
  nextStatus: PickupDropStatus | null;
  waitingFor: 'workshop' | null;
  /** On the drop leg: balance to collect (0 = already paid). null = nothing to show (not dropping yet, or no invoice). */
  amountDue: number | null;
  invoiceNumber: string | null;
  /** The driver already recorded a collection that the office hasn't confirmed yet. */
  collectionPending: boolean;
  /** 'advance' = no bill yet, money can be taken at pickup; 'bill' = drop leg with a bill; null = nothing to collect. */
  collectMode: 'advance' | 'bill' | null;
  advancePaid: number;
  /** Drop leg: still owed after money already in a driver's hand. */
  uncovered: number | null;
  dueApproval: DriverDueApproval | null;
  /** Whom to call when a credit request waits too long. */
  ownerPhone: string;
  /** Drop leg: the customer's old bills (car already left) still owing; paid first from what the driver collects. */
  pastDues: PastDue[];
  /** Drop leg: this bill's uncovered amount plus old dues (null when there is no bill). */
  totalOwed: number | null;
  /** Drop leg: what the insurer pays on this bill (the customer doesn't). */
  insurerShare: number;
}

export interface DriverDueApproval {
  id: string;
  status: DueApprovalStatus;
  requestedAt: string;
  decisionNote?: string | null;
  promiseDate: string;
}

export type DueApprovalStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

/** A credit request and the owner's decision (GET /api/due-approvals). */
export interface DueApproval {
  id: string;
  invoiceId: string;
  bookingId: string;
  amount: number;
  reason: string;
  promiseDate: string;
  /** driver_rejected: added automatically when driver money was rejected after the car left. */
  source: 'counter' | 'driver' | 'driver_rejected' | 'waiver_undone';
  pickupRequestId?: string;
  requestedByName: string;
  requestedByRole: string;
  status: DueApprovalStatus;
  decidedByName?: string;
  decidedAt?: string;
  decisionNote?: string;
  createdAt: string;
  invoiceNumber?: string;
  customerName?: string;
  customerPhone?: string;
  invoiceTotal?: number;
  /** Pending requests: what this customer already owes on bills whose car has left. */
  customerOpenDues?: { total: number; oldestPromiseDate: string | null; daysLate: number } | null;
}

/** One customer in the Dues list (GET /api/dues). */
export interface DueCustomer {
  customerKey: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  totalDue: number;
  oldestPromiseDate: string;
  overdue: boolean;
  invoices: DueInvoice[];
}

export interface DueInvoice {
  invoiceId: string;
  invoiceNumber: string;
  bookingId: string;
  vehicle: string;
  total: number;
  paid: number;
  remaining: number;
  promiseDate: string;
  approvedBy?: string;
  approvedAt: string;
  daysSinceApproval: number;
  reason: string;
  lastReminder?: ReminderInfo | null;
}

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  action: string;
  entity: string;
  entityId: string;
  timestamp: string;
  previousValue?: string;
  newValue?: string;
  details?: string;
}

export interface ServicePackage {
  id: string;
  name: string;
  category: VehicleCategory | 'all';
  description: string;
  services: string[];
  partsIncluded: string[];
  originalPrice: number;
  packagePrice: number;
  savings: number;
  popular?: boolean;
}

export interface PricingRule {
  id: string;
  brand: string;
  model: string;
  variant: string;
  fuelType: string;
  serviceId: string;
  basePrice: number;
  labourPrice: number;
  partsEstimate: number;
  multiplier: number;
  gst: number;
  inspectionRequired: boolean;
  active: boolean;
}


// Website contact form (backend: /api/contact)
export type ContactMessageStatus = 'new' | 'contacted' | 'closed';

export interface ContactMessage {
  id: string;
  name: string;
  phone: string;
  email: string;
  message: string;
  status: ContactMessageStatus;
  userId?: string;
  createdAt: string;
}
