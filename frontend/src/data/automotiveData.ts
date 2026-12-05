import { BRAND } from '../config/brand';
import { ServiceItem, StatItem, GalleryProject, BeforeAfterItem, TestimonialItem, ProcessStep, TeamMember } from '../types';

// Garage details come from site.config.ts (edit them there).
export const BRAND_INFO = BRAND;

export const STATS_DATA: StatItem[] = [
  {
    value: 10,
    suffix: '+',
    label: 'Years',
    sublabel: 'Automotive Experience'
  },
  {
    value: 5000,
    suffix: '+',
    label: 'Cars Serviced',
    sublabel: 'German & Luxury Specialists'
  },
  {
    value: 98,
    suffix: '%',
    label: 'Customer Satisfaction',
    sublabel: 'Verified Reviews & Repeat Clients'
  },
  {
    value: 24,
    suffix: '/7',
    label: 'Roadside Support',
    sublabel: 'Rapid Breakdown Assistance'
  }
];

export const SERVICES_DATA: ServiceItem[] = [
  {
    id: 'engine-transmission',
    title: 'Engine & Transmission',
    category: 'mechanical',
    shortDesc: 'Engine and gearbox checks, repairs and overhauls.',
    detailedDesc: 'We find and fix engine and gearbox problems: loss of power, noises, oil leaks, overheating, rough gear changes and more. We test the engine first and tell you the cost before any repair.',
    duration: '4 - 8 Hours',
    priceEstimate: 'From ₹4,499',
    iconName: 'Wrench',
    image: '/images/svc-engine.webp',
    features: [
      'Engine health and compression test',
      'Oil leak and overheating repairs',
      'Automatic and manual gearbox service',
      'Clutch repair and replacement'
    ]
  },
  {
    id: 'periodic-service',
    title: 'Periodic Service',
    category: 'mechanical',
    shortDesc: 'Oil change, filters, fluids and a full check-up.',
    detailedDesc: 'The regular service your car needs every 10,000 km or once a year: new engine oil of the grade your car maker asks for, new oil filter, air and AC filter cleaning or change, spark plug check and a full safety check.',
    duration: '2 - 3 Hours',
    priceEstimate: 'From ₹3,199',
    iconName: 'CalendarCheck',
    image: '/images/svc-periodic.webp',
    features: [
      'New engine oil and oil filter',
      'Air and AC filter clean or change',
      'Brakes, suspension and underbody check',
      'Coolant, brake and washer fluid top-up'
    ]
  },
  {
    id: 'brake-service',
    title: 'Brake Service',
    category: 'mechanical',
    shortDesc: 'Brake inspection, pad replacement and brake system repair.',
    detailedDesc: 'We check your brakes, change worn pads, skim or replace discs, change brake fluid and repair callipers, so your car stops safely and quietly.',
    duration: '1.5 - 3 Hours',
    priceEstimate: 'From ₹2,499',
    iconName: 'Disc',
    image: '/images/svc-brakes.webp',
    features: [
      'Brake pad check and change',
      'Disc skimming or replacement',
      'Brake fluid change',
      'Fix for brake noise and vibration'
    ]
  },
  {
    id: 'ac-climate',
    title: 'AC & Climate',
    category: 'mechanical',
    shortDesc: 'AC check, gas refill, cooling and bad-smell fixes.',
    detailedDesc: 'If your AC is not cooling well or smells bad, we find the cause: gas leak, compressor, condenser or filter. We refill the gas, clean the system and remove bad smells.',
    duration: '2 - 4 Hours',
    priceEstimate: 'From ₹2,199',
    iconName: 'Wind',
    image: '/images/svc-ac.webp',
    features: [
      'Gas leak test',
      'AC gas refill',
      'AC disinfection and bad-smell removal',
      'Condenser cleaning'
    ]
  },
  {
    id: 'wheel-alignment',
    title: 'Wheel Alignment',
    category: 'mechanical',
    shortDesc: 'Wheel alignment and balancing.',
    detailedDesc: 'Computerised wheel alignment and wheel balancing. Fixes a car that pulls to one side, a shaking steering wheel and tyres that wear out unevenly.',
    duration: '45 - 60 Mins',
    priceEstimate: 'From ₹999',
    iconName: 'Gauge',
    image: '/images/svc-wheel.webp',
    features: [
      'Computerised wheel alignment',
      'Wheel balancing',
      'Tyre wear check',
      'Steering centred and road-tested'
    ]
  },
  {
    id: 'computer-diagnostics',
    title: 'Computer Diagnostics',
    category: 'diagnostics',
    shortDesc: 'Computer scan to find faults and warning lights.',
    detailedDesc: 'We connect a computer scanner to your car to read fault codes, check the sensors and find out why a warning light (like the check-engine light) is on. You get a clear report of what is wrong.',
    duration: '1 - 2 Hours',
    priceEstimate: 'From ₹1,499',
    iconName: 'Cpu',
    image: '/images/svc-diagnostics.webp',
    features: [
      'Scan of engine, gearbox, airbag and other systems',
      'Sensor readings checked live',
      'Warning light cause found',
      'Report sent to your phone'
    ]
  },
  {
    id: 'battery-electrical',
    title: 'Battery & Electrical',
    category: 'diagnostics',
    shortDesc: 'Battery testing, replacement and electrical diagnostics.',
    detailedDesc: 'We test your battery, alternator and starter, and find why a battery keeps going flat. We also fix lights, wiring and other electrical faults.',
    duration: '45 - 90 Mins',
    priceEstimate: 'From ₹1,299',
    iconName: 'Zap',
    image: '/images/svc-battery.webp',
    features: [
      'Battery health test',
      'Alternator and starter check',
      'Fix for a battery that keeps going flat',
      'New battery fitted if needed'
    ]
  },
  {
    id: 'detailing',
    title: 'Detailing',
    category: 'detailing',
    shortDesc: 'Deep cleaning inside and out, polishing and coating.',
    detailedDesc: 'Deep cleaning of seats, carpets and dashboard, paint polishing to remove fine scratches, and ceramic coating to protect the paint and keep the shine longer.',
    duration: '1 - 2 Days',
    priceEstimate: 'From ₹4,999',
    iconName: 'Sparkles',
    image: '/images/svc-detailing.webp',
    features: [
      'Paint polishing for fine scratches',
      'Ceramic coating',
      'Interior deep cleaning with steam',
      'Engine bay cleaning'
    ]
  }
];

export const PROCESS_STEPS: ProcessStep[] = [
  {
    number: '01',
    title: 'Book Your Service',
    description: 'Schedule online or via WhatsApp with your vehicle details and preferred slot.',
    details: 'We confirm your slot and send you a booking ID.',
    iconName: 'Calendar'
  },
  {
    number: '02',
    title: 'Vehicle Inspection',
    description: 'We do a 40-point check of your car and take photos when it arrives.',
    details: 'Fluids, tyres, brakes and body condition are all checked.',
    iconName: 'ClipboardCheck'
  },
  {
    number: '03',
    title: 'Price for your OK',
    description: 'We scan the car, find what is wrong and work out the price.',
    details: 'You get a full price list with photos and approve it before we start.',
    iconName: 'Scan'
  },
  {
    number: '04',
    title: 'Repair & Service',
    description: 'Our mechanics do the work you approved, with genuine parts.',
    details: 'Follow the progress online with your booking ID.',
    iconName: 'Wrench'
  },
  {
    number: '05',
    title: 'Quality Check',
    description: 'A senior mechanic checks the work and road-tests the car.',
    details: 'Bolts re-checked, computer re-scan and a test drive.',
    iconName: 'ShieldCheck'
  },
  {
    number: '06',
    title: 'Car Handover',
    description: 'You get your car back with a clear bill, a warranty and a free wash.',
    details: 'Pay by UPI or cash. We show you the old parts we replaced.',
    iconName: 'KeyRound'
  }
];

export const WHY_CHOOSE_US_ITEMS = [
  {
    id: 'pricing',
    title: 'Transparent Pricing',
    description: 'No hidden charges. You get the price before work starts, and the price we give is the price you pay.',
    iconName: 'FileText',
    stat: '100% Itemized'
  },
  {
    id: 'technicians',
    title: 'Skilled Technicians',
    description: 'Experienced mechanics who work on Indian, Japanese, Korean and European cars every day.',
    iconName: 'Award',
    stat: 'All brands'
  },
  {
    id: 'diagnostics',
    title: 'Advanced Diagnostics',
    description: 'Computer scanners find the real fault quickly, so you do not pay for guesswork.',
    iconName: 'Cpu',
    stat: 'Computer scan'
  },
  {
    id: 'parts',
    title: 'Genuine Quality Parts',
    description: 'Genuine and good-quality branded parts, with the maker\'s warranty where there is one.',
    iconName: 'Shield',
    stat: 'Genuine'
  },
  {
    id: 'updates',
    title: 'Updates on Your Phone',
    description: 'Photos of the problem and progress updates, so you always know what is happening with your car.',
    iconName: 'Smartphone',
    stat: 'Photos'
  },
  {
    id: 'warranty',
    title: 'Service Warranty',
    description: `Our work comes with a ${BRAND.warranty} workshop warranty on labour and the parts we fit.`,
    iconName: 'CheckCircle2',
    stat: BRAND.warranty
  }
];

/**
 * Launch offer shown in the "Book today" banner on the home page. Edit the text here;
 * set it to null to show the regular "Ready for your next service?" banner instead.
 */
export const OPENING_OFFER: { badge: string; title: string; text: string } | null = {
  badge: 'Opening offer',
  title: '20% off labour on your first service',
  text: `New in ${BRAND.area}. Book online or call us and mention the offer. Valid on your first visit.`,
};

export const GALLERY_PROJECTS: GalleryProject[] = [
  {
    id: 'gal-1',
    title: 'Porsche 911 Carrera S — Flat-6 Engine Overhaul & Calibration',
    carModel: 'Porsche 911 (992) Carrera S',
    category: 'Engine Work',
    image: '/images/gallery-1.webp',
    aspect: 'wide',
    description: 'Complete powertrain de-carbonization, twin-turbo oil feed pipe replacements, and dyno-matched throttle synchronization.',
    workDone: ['Carbon cleaning on intake valves', 'Motul 300V Motorsport Synthetic oil service', 'Bosch direct fuel injector testing', 'Transmission dual-clutch fluid renewal']
  },
  {
    id: 'gal-2',
    title: 'BMW M4 Competition — Carbon Ceramic Brake Upgrade',
    carModel: 'BMW M4 Competition (G82)',
    category: 'Brake Service',
    image: '/images/service-wheel-alignment.webp',
    aspect: 'tall',
    description: 'Track-ready carbon-ceramic rotor installation, Endless high-temp pads, and stainless braided brake lines with race fluid flush.',
    workDone: ['Rotor runout tolerance dial calibration', 'Brembo 6-piston caliper rebuilding', 'Motul RBF 660 brake fluid flush', 'Bed-in heat cycle test drive']
  },
  {
    id: 'gal-3',
    title: 'Mercedes-AMG E63s — Advanced ECU Diagnostics & Fault Isolation',
    carModel: 'Mercedes-AMG E63s 4MATIC+',
    category: 'Diagnostics',
    image: '/images/gallery-3.webp',
    aspect: 'square',
    description: 'Intermittent boost pressure drop diagnosis using high-speed telemetry logger. Repaired wastegate actuator wiring harness.',
    workDone: ['CAN-bus optical signal verification', 'Turbine actuator PWM calibration', 'Wastegate solenoid replacement', 'Adaptive fuel trim reset']
  },
  {
    id: 'gal-4',
    title: 'Audi RS5 Sportback — 9H Ceramic Coating & Paint Correction',
    carModel: 'Audi RS5 Sportback',
    category: 'Detailing',
    image: '/images/gallery-4.webp',
    aspect: 'tall',
    description: '3-stage rotary paint restoration removing micro-scratches followed by dual-layer ceramic shield and hydrophobic glass protection.',
    workDone: ['Clay bar decontamination', 'Rupes Bigfoot 3-stage polishing', 'Gtechniq Crystal Serum Ultra 9H coat', 'Alloy wheel rim face ceramic heat seal']
  },
  {
    id: 'gal-5',
    title: 'Precision Climate Control Servicing on Range Rover Velar',
    carModel: 'Range Rover Velar D300',
    category: 'AC & Climate',
    image: '/images/gallery-5.webp',
    aspect: 'square',
    description: 'Dual evaporator vacuum leak repair, compressor clutch replacement, and medical-grade ultrasonic cabin deodorization.',
    workDone: ['Digital helium leak detection', 'HVAC expansion valve renewal', 'OEM cabin particulate HEPA filters', 'Ozone HVAC sterilization']
  },
  {
    id: 'gal-6',
    title: `Clean Room Workshop Bays — ${BRAND.shortName} ${BRAND.city} Facility`,
    carModel: 'Workshop Interior & Lift Bays',
    category: 'Workshop Facility',
    image: '/images/gallery-6.webp',
    aspect: 'wide',
    description: 'Our state-of-the-art facility featuring Italian hydraulic lifts, dust-free pneumatic air systems, and dedicated diagnostic stations.',
    workDone: ['Dual post electro-hydraulic hoists', 'Snap-on wireless diagnostic towers', 'Epoxy non-slip clean-room flooring', 'Eco-friendly closed oil collection']
  }
];

export const BEFORE_AFTER_ITEMS: BeforeAfterItem[] = [
  {
    id: 'ba-interior',
    title: 'Interior Ceramic Rejuvenation',
    carModel: 'Mercedes-Benz S-Class',
    description: 'From stained Nappa leather & neglected carpets to showroom-grade matte leather conditioning and sanitized fabrics.',
    beforeImg: '/images/service-ac-climate.webp',
    afterImg: '/images/interior-after.webp',
    beforeLabel: 'Before: Stained & Oxidized',
    afterLabel: `After: ${BRAND.shortName} Precision Detailed`
  },
  {
    id: 'ba-headlights',
    title: 'Optical Polycarbonate Headlight Restoration',
    carModel: 'BMW 5 Series (F10)',
    description: 'Oxidized yellowed UV haze completely wet-sanded and treated with 2K UV-cured optical lacquer for 100% light output.',
    beforeImg: '/images/service-computer-diagnostics.webp',
    afterImg: '/images/hero.webp',
    beforeLabel: 'Before: Cloudy & Dim',
    afterLabel: 'After: Crystal Clear 2K Restored'
  },
  {
    id: 'ba-brakes',
    title: 'Brembo Caliper & Rotor Restoration',
    carModel: 'Audi S4 Quattro',
    description: 'Corroded rotors and brake dust baked into calipers restored with zinc-coated slotted rotors and heat-cured finish.',
    beforeImg: '/images/service-brake-service.webp',
    afterImg: '/images/service-wheel-alignment.webp',
    beforeLabel: 'Before: Corroded & Worn',
    afterLabel: 'After: Track-Spec Overhauled'
  }
];

export const TESTIMONIALS_DATA: TestimonialItem[] = [
  {
    id: 't-1',
    name: 'Rahul M.',
    location: 'Koregaon Park, Pune',
    carModel: 'BMW 530d M-Sport',
    rating: 5,
    quote: 'Excellent service and completely transparent pricing. They diagnosed the gearbox shudder issue quickly and explained everything before starting the repair. The car now drives like it just left the showroom!',
    serviceType: 'Transmission & Periodic Service',
    avatar: '/images/avatar-1.webp'
  },
  {
    id: 't-2',
    name: 'Vikramaditya S.',
    location: 'Baner, Pune',
    carModel: 'Mercedes-AMG C43',
    rating: 5,
    quote: 'Finding trusted technicians in Pune who understand AMG dynamics is tough. ' + BRAND.shortName + ' provided video updates of the brake caliper overhaul and rotor micrometer measurements. Unmatched professionalism and genuine parts.',
    serviceType: 'Brake Overhaul & Fluid Flush',
    avatar: '/images/avatar-2.webp'
  },
  {
    id: 't-3',
    name: 'Ananya Deshmukh',
    location: 'Aundh, Pune',
    carModel: 'Audi Q7 45 TFSI',
    rating: 5,
    quote: 'Authorized dealerships gave an estimate that was exorbitant with a 3-week waiting time. ' + BRAND.shortName + ' pinpointed the AC compressor solenoid issue via OBD diagnostics in 30 minutes, fixed it on the same day for half the cost.',
    serviceType: 'AC Diagnostics & Compressor',
    avatar: '/images/avatar-3.webp'
  },
  {
    id: 't-4',
    name: 'Dr. Sameer Kulkarni',
    location: 'Kalyani Nagar, Pune',
    carModel: 'Porsche Macan GTS',
    rating: 5,
    quote: 'The 9H ceramic coating and interior leather care exceeded my expectations. The optical clarity of the paint under sun inspection is flawless. Their pickup and drop service was prompt and courteous.',
    serviceType: 'Ceramic Coating & Detailing',
    avatar: '/images/avatar-4.webp'
  },
  {
    id: 't-5',
    name: 'Rohan Mehta',
    location: 'Viman Nagar, Pune',
    carModel: 'Skoda Octavia vRS 245',
    rating: 5,
    quote: 'Finally a garage with genuine enthusiasm for performance cars! Clean workshop, calibrated tools, and zero nonsense upselling. Will definitely recommend them to every auto enthusiast in Pune.',
    serviceType: 'Stage 1 Inspection & Diagnostics',
    avatar: '/images/avatar-5.webp'
  }
];


/**
 * "Meet the team" on the home page. The section stays hidden while this list is empty.
 * Add real people only (with their permission), e.g.
 *   { name: 'Ravi Patil', role: 'Head mechanic', yearsExperience: 12, note: 'Maruti & Hyundai specialist', photo: '/images/team-ravi.webp' },
 */
export const TEAM_MEMBERS: TeamMember[] = [];
