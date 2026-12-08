import type {
  ExamAlertRow,
  OwnerRow,
  ServiceRow,
  ShopGalleryRow,
  SiteSettingsRow,
} from '@/types/database';

export const defaultSiteSettings: SiteSettingsRow = {
  id: 1,
  branding: {
    shop_name: 'CyberSphere Digital Seva & NetCafe',
    logo_url: '/images/defaults/logo.svg',
    tagline: 'Fast Exam Forms, Govt e-Seva, Color Print & Smart Document Tools',
    whatsapp_number: '919876543210',
    phone: '+91 98765 43210',
    email: 'helpdesk@cyberspherecafe.in',
    upi_id: 'cybersphere@okicici',
    default_theme: 'light',
  },
  live_status: {
    status: 'open',
    wait_time_text: '~5 mins wait • 8 Systems Available',
    custom_banner_notice:
      'SSC CGL, MPSC & Scholarship Form Assistance Open Today till 9:30 PM — Bring Aadhaar & Original Marksheets.',
  },
  hero: {
    badge_text: 'Authorized CSC & Maha e-Seva Partner',
    headline: 'Zero-Error Exam Forms, Govt Certificates & Instant Printing',
    subheadline:
      'From UPSC/MPSC/SSC online applications and PAN/Aadhaar services to smart photo resizing and high-speed color printing—get everything done accurately in one visit or via WhatsApp.',
    primary_cta_text: 'Explore Services',
    primary_cta_link: '#services',
    secondary_cta_text: 'Book Print / Form Slot',
    secondary_cta_link: '#contact',
    hero_image_url: '/images/defaults/hero-cafe.svg',
  },
  section_config: [
    {
      id: 'alerts',
      enabled: true,
      sort_order: 1,
      heading: 'Live Exam & Scholarship Alerts',
      subheading:
        'Track upcoming application deadlines and apply with verified document checks before the rush.',
    },
    {
      id: 'services',
      enabled: true,
      sort_order: 2,
      heading: 'Digital Seva & Cyber Cafe Services',
      subheading:
        'Transparent pricing, clear document checklists, and dedicated operator support.',
    },
    {
      id: 'features',
      enabled: true,
      sort_order: 3,
      heading: 'Smart Self-Service & Automation Tools',
      subheading:
        'Prepare exam photos, resize signatures, merge PDFs, or pre-send print jobs from your phone.',
    },
    {
      id: 'gallery',
      enabled: true,
      sort_order: 4,
      heading: 'Inside Our Cyber Cafe',
      subheading:
        'High-speed fiber workstations, calibrated photo printers, and a quiet assisted helpdesk.',
    },
    {
      id: 'about',
      enabled: true,
      sort_order: 5,
      heading: 'Meet Your Digital Seva Team',
      subheading:
        'Experienced operators trusted by thousands of students, job seekers, and families.',
    },
    {
      id: 'contact',
      enabled: true,
      sort_order: 6,
      heading: 'Visit Us or Send Documents on WhatsApp',
      subheading:
        'Open 7 days a week near College Road with instant UPI billing and remote document pickup.',
    },
  ],
  feature_cards: [
    {
      id: 'smart-print',
      title: 'Instant Online Print Queue',
      description:
        'Upload PDFs or documents from your phone, pick B&W or Color & binding options, and collect with zero wait.',
      route: '/print',
      icon_name: 'Printer',
      badge_text: 'Zero Wait',
      enabled: true,
    },
    {
      id: 'quick-drop',
      title: 'Quick-Drop Document Box',
      description:
        'Securely drop Aadhaar, marksheets, or photos before visiting so our operator prepares your application in advance.',
      route: '/drop',
      icon_name: 'Upload',
      badge_text: 'Fast Drop',
      enabled: true,
    },
    {
      id: 'smart-tools',
      title: 'Exam Photo, Sign & PDF Tools',
      description:
        'Auto-crop and compress passport photos, signatures, and PDFs to exact SSC, UPSC, MPSC, and NEET KB limits.',
      route: '/tools',
      icon_name: 'Crop',
      badge_text: 'Most Used',
      enabled: true,
    },
    {
      id: 'self-apply',
      title: 'Self-Service Form Intake',
      description:
        'Submit your exact personal & education details online so our desk fills your government/exam form error-free.',
      route: '/apply',
      icon_name: 'ClipboardCheck',
      badge_text: 'Zero Typos',
      enabled: true,
    },
    {
      id: 'order-track',
      title: 'Track Print & Form Status',
      description:
        'Enter your tracking code or mobile number to check live printing, form verification, and pickup readiness.',
      route: '/track',
      icon_name: 'QrCode',
      badge_text: 'Live Status',
      enabled: true,
    },
  ],
  trust_stats: {
    stats: [
      { label: 'Forms Filled', value: '5,000+' },
      { label: 'Approval Accuracy', value: '99.8%' },
      { label: 'Years Serving', value: '8+ Yrs' },
      { label: 'Avg Turnaround', value: '15 Mins' },
    ],
    certifications: [
      {
        name: 'Authorized CSC Digital Seva Kendra',
        badge_url: '/images/defaults/badge-csc.svg',
        enabled: true,
      },
      {
        name: 'Verified Exam & E-Governance Center',
        badge_url: '/images/defaults/badge-iso.svg',
        enabled: true,
      },
    ],
  },
  contact_info: {
    address:
      'Shop No. 12, Vidya Arcade, Opposite Central Library, College Road, Pune, Maharashtra 411004',
    google_maps_embed_url:
      'https://www.google.com/maps?q=Pune,Maharashtra&output=embed',
    google_maps_link: 'https://maps.google.com/?q=Pune,Maharashtra',
    timings: [
      { day: 'Monday', hours: '08:30 AM – 09:30 PM', is_closed: false },
      { day: 'Tuesday', hours: '08:30 AM – 09:30 PM', is_closed: false },
      { day: 'Wednesday', hours: '08:30 AM – 09:30 PM', is_closed: false },
      { day: 'Thursday', hours: '08:30 AM – 09:30 PM', is_closed: false },
      { day: 'Friday', hours: '08:30 AM – 09:30 PM', is_closed: false },
      { day: 'Saturday', hours: '09:00 AM – 09:30 PM', is_closed: false },
      { day: 'Sunday', hours: '10:00 AM – 06:00 PM', is_closed: false },
    ],
    social_links: {
      instagram: 'https://instagram.com',
      facebook: 'https://facebook.com',
      youtube: 'https://youtube.com',
      telegram: 'https://t.me',
    },
    footer_text:
      'CyberSphere Digital Seva & NetCafe • Trusted Exam Form, e-Governance & High-Speed Printing Partner.',
  },
  translations: {
    hi: {
      shop_name: 'साइबरस्फीयर डिजिटल सेवा और नेट कैफे',
      tagline: 'त्वरित परीक्षा फॉर्म, सरकारी ई-सेवा, रंगीन प्रिंट और स्मार्ट टूल्स',
      hero_badge_text: 'अधिकृत सीएससी और ई-सेवा केंद्र',
      hero_headline: 'बिना त्रुटि परीक्षा फॉर्म, सरकारी प्रमाणपत्र और तुरंत प्रिंटिंग',
      hero_subheadline:
        'UPSC, MPSC, SSC आवेदन से लेकर पैन/आधार सेवा, फोटो रीसाइज़िंग और हाई-स्पीड प्रिंटिंग तक सब कुछ एक ही स्थान पर।',
      primary_cta_text: 'सेवाएं देखें',
      secondary_cta_text: 'स्लॉट / प्रिंट बुक करें',
      sections: {
        alerts: {
          heading: 'ताज़ा परीक्षा और छात्रवृत्ति अलर्ट',
          subheading: 'अंतिम तिथि से पहले सही दस्तावेज़ों के साथ आवेदन करें।',
        },
        services: {
          heading: 'डिजिटल सेवा और साइबर कैफे सेवाएं',
          subheading: 'स्पष्ट शुल्क, आवश्यक दस्तावेज़ सूची और अनुभवी ऑपरेटर सहायता।',
        },
        features: {
          heading: 'स्मार्ट सेल्फ-सर्विस और ऑटोमेशन टूल्स',
          subheading: 'परीक्षा फोटो, सिग्नेचर रीसाइज़, PDF मर्ज और प्रिंट क्यू तुरंत उपयोग करें।',
        },
        gallery: {
          heading: 'हमारे साइबर कैफे की झलक',
          subheading: 'हाई-स्पीड सिस्टम, एचडी स्कैनर और शांत सहायता डेस्क।',
        },
        about: {
          heading: 'हमारी डिजिटल सेवा टीम से मिलें',
          subheading: 'हजारों छात्रों और परिवारों का भरोसेमंद केंद्र।',
        },
        contact: {
          heading: 'विज़िट करें या व्हाट्सएप पर दस्तावेज़ भेजें',
          subheading: 'सप्ताह के सातों दिन खुला • तुरंत यूपीआई बिलिंग उपलब्ध।',
        },
      },
    },
    mr: {
      shop_name: 'सायबरस्फीअर डिजिटल सेवा आणि नेट कॅफे',
      tagline: 'जलद परीक्षा फॉर्म, महा ई-सेवा, कलर प्रिंट आणि स्मार्ट टूल्स',
      hero_badge_text: 'अधिकृत सीएससी आणि महा ई-सेवा केंद्र',
      hero_headline: 'अचूक परीक्षा फॉर्म, शासकीय दाखले आणि झटपट प्रिंटिंग',
      hero_subheadline:
        'UPSC, MPSC, SSC अर्जांपासून पॅन/आधार सेवा, फोटो रीसायझिंग आणि हाय-स्पीड कलर प्रिंटिंगपर्यंत सर्व एकाच ठिकाणी.',
      primary_cta_text: 'सेवा पहा',
      secondary_cta_text: 'प्रिंट / फॉर्म स्लॉट बुक करा',
      sections: {
        alerts: {
          heading: 'ताज्या परीक्षा व शिष्यवृत्ती सूचना',
          subheading: 'अंतिम तारखेपूर्वी अचूक कागदपत्रांसह अर्ज पूर्ण करा.',
        },
        services: {
          heading: 'डिजिटल सेवा आणि सायबर कॅफे सुविधा',
          subheading: 'पारदर्शक दर, आवश्यक कागदपत्रांची यादी आणि तज्ज्ञ मदत.',
        },
        features: {
          heading: 'स्मार्ट ऑटोमेशन टूल्स',
          subheading: 'परीक्षा फोटो, स्वाक्षरी रीसायझ, PDF मर्ज आणि ऑनलाइन प्रिंट रांग.',
        },
        gallery: {
          heading: 'आमच्या नेट कॅफेची झलक',
          subheading: 'हाय-स्पीड फायबर सिस्टम्स, एचडी प्रिंटर आणि सहाय्य डेस्क.',
        },
        about: {
          heading: 'आमच्या डिजिटल सेवा टीमला भेटा',
          subheading: 'हजारो विद्यार्थी आणि नागरिकांचा विश्वासू केंद्र.',
        },
        contact: {
          heading: 'भेट द्या किंवा व्हॉट्सअॅपवर कागदपत्रे पाठवा',
          subheading: 'आठवड्याचे सातही दिवस सुरू • झटपट UPI पेमेंट सुविधा.',
        },
      },
    },
  },
};

export const defaultExamAlerts: ExamAlertRow[] = [
  {
    id: 'fallback-alert-1',
    title: 'SSC Combined Graduate Level (CGL) Examination',
    category: 'Central Govt / SSC',
    last_date: '2026-12-28',
    details:
      'Live photo capture + signature format verification & OTR registration available at desk.',
    link_url: 'https://ssc.gov.in',
    is_active: true,
  },
  {
    id: 'fallback-alert-2',
    title: 'MahaDBT Post-Matric Scholarship Renewal & New Forms',
    category: 'Scholarship',
    last_date: '2027-01-15',
    details:
      'Aadhaar seeding check, income & caste validity scan, and college bonafide PDF upload.',
    link_url: 'https://mahadbt.maharashtra.gov.in',
    is_active: true,
  },
  {
    id: 'fallback-alert-3',
    title: 'MPSC Group B & Group C Combined Prelims',
    category: 'State Govt / MPSC',
    last_date: '2026-12-22',
    details:
      'Profile update, non-creamy layer verification, and admit-card laser print support.',
    link_url: 'https://mpsc.gov.in',
    is_active: true,
  },
  {
    id: 'fallback-alert-4',
    title: 'Passport Seva & Police Clearance Appointment Slots',
    category: 'Citizen Services',
    last_date: null,
    details:
      'Same-day slot booking with document pre-check for Fresh & Tatkal applications.',
    link_url: 'https://www.passportindia.gov.in',
    is_active: true,
  },
];

export const defaultServices: ServiceRow[] = [
  {
    id: 'fallback-service-1',
    name: 'Govt & Competitive Exam Form Filling',
    category: 'Exam & Job Forms',
    price_text: '₹80 – ₹150 + Exam Fee',
    turnaround_time: '15–20 Mins',
    icon_name: 'GraduationCap',
    description:
      'End-to-end OTR, photo/signature resizing, document scanning, preview verification, and printed confirmation receipt.',
    required_documents: [
      'Aadhaar Card',
      '10th / 12th / Degree Marksheet',
      'Recent Passport Photo & Signature',
      'Caste / EWS / Non-Creamy Layer (if applicable)',
    ],
    action_route: '/apply',
    is_featured: true,
    is_active: true,
    sort_order: 1,
  },
  {
    id: 'fallback-service-2',
    name: 'PAN Card New / Correction / e-PAN',
    category: 'Govt & CSC Services',
    price_text: '₹200 (All Inclusive)',
    turnaround_time: 'e-PAN in 48–72 Hrs',
    icon_name: 'CreditCard',
    description:
      'NSDL & UTIITSL PAN application, name/DOB correction, Aadhaar linking, and PVC card reprint.',
    required_documents: [
      'Aadhaar Card (Mobile Linked Preferred)',
      '2 Passport Photos',
      'Signature on White Paper',
    ],
    action_route: '#contact',
    is_featured: true,
    is_active: true,
    sort_order: 2,
  },
  {
    id: 'fallback-service-3',
    name: 'Income, Domicile & Caste Certificates',
    category: 'Maha e-Seva',
    price_text: '₹120 onwards',
    turnaround_time: '7–15 Working Days',
    icon_name: 'FileCheck2',
    description:
      'Official MahaOnline / Setu portal submission with affidavit typing, Talathi/Tehsil tracking, and digital download.',
    required_documents: [
      'Aadhaar Card & Ration Card',
      'Light Bill / Tax Receipt',
      'School Leaving Certificate',
      'Self-Declaration Form',
    ],
    action_route: '#contact',
    is_featured: true,
    is_active: true,
    sort_order: 3,
  },
  {
    id: 'fallback-service-4',
    name: 'High-Speed Color Print, Xerox & Spiral Binding',
    category: 'Printing & Scanning',
    price_text: 'B&W ₹2/pg • Color ₹10/pg',
    turnaround_time: 'Instant',
    icon_name: 'Printer',
    description:
      'Project reports, thesis printing, glossy passport photos (8 copies in 5 mins), lamination, and 600 DPI PDF scanning.',
    required_documents: ['PDF / Word / Image via WhatsApp or USB'],
    action_route: '/print',
    is_featured: true,
    is_active: true,
    sort_order: 4,
  },
  {
    id: 'fallback-service-5',
    name: 'Passport, Driving Licence & Voter ID Assistance',
    category: 'Citizen Services',
    price_text: '₹150 + Govt Challan',
    turnaround_time: '20 Mins Booking',
    icon_name: 'Landmark',
    description:
      'Parivahan learner/renewal licence booking, NVSP Voter ID correction, and Passport PSK slot scheduling.',
    required_documents: [
      'Aadhaar Card',
      'PAN Card / 10th Certificate (DOB Proof)',
      'Address Proof',
    ],
    action_route: '#contact',
    is_featured: false,
    is_active: true,
    sort_order: 5,
  },
  {
    id: 'fallback-service-6',
    name: 'ATS Resume, Marathi/English Typing & PDF Formatting',
    category: 'Document Studio',
    price_text: '₹100 onwards',
    turnaround_time: '30 Mins',
    icon_name: 'FileText',
    description:
      'Professional ATS-friendly resumes, legal agreements, Marathi Unicode/ISM typing, and portal-compliant PDF compression.',
    required_documents: ['Draft Details or Old Resume'],
    action_route: '/tools',
    is_featured: false,
    is_active: true,
    sort_order: 6,
  },
];

export const defaultGalleryItems: ShopGalleryRow[] = [
  {
    id: 'fallback-gallery-1',
    image_url: '/images/defaults/gallery-workstations.svg',
    caption: '8 High-Speed Dual-Screen Fiber Workstations for Zero-Lag Form Submission',
    category: 'Workspace',
    sort_order: 1,
    is_active: true,
  },
  {
    id: 'fallback-gallery-2',
    image_url: '/images/defaults/gallery-printing.svg',
    caption: 'Commercial Color Laser Printer, Glossy Photo Printer & 600 DPI Scanner',
    category: 'Hardware & Printers',
    sort_order: 2,
    is_active: true,
  },
  {
    id: 'fallback-gallery-3',
    image_url: '/images/defaults/gallery-helpdesk.svg',
    caption: 'Dedicated Student & Senior Citizen Assisted e-Seva Helpdesk',
    category: 'Helpdesk',
    sort_order: 3,
    is_active: true,
  },
];

export const defaultOwners: OwnerRow[] = [
  {
    id: 'fallback-owner-1',
    name: 'Rajesh Deshmukh',
    role: 'Founder & Lead e-Governance Operator',
    photo_url: '/images/defaults/owner-1.svg',
    bio: '8+ years guiding students and families through UPSC, MPSC, MahaDBT, Passport, and Setu documentation with zero-rejection accuracy.',
    experience_years: 8,
    specialties: ['MPSC / UPSC Forms', 'Maha e-Seva Certificates', 'Passport & PAN'],
    phone: '+91 98765 43210',
    whatsapp: '919876543210',
    sort_order: 1,
    is_active: true,
  },
  {
    id: 'fallback-owner-2',
    name: 'Sneha Kulkarni',
    role: 'Co-Founder & Document Automation Specialist',
    photo_url: '/images/defaults/owner-2.svg',
    bio: 'Handles university admissions, scholarship compliance, Marathi/English DTP typing, and instant WhatsApp print & PDF workflows.',
    experience_years: 6,
    specialties: ['Scholarship Portals', 'College Admissions', 'Resume & DTP Print'],
    phone: '+91 98230 11223',
    whatsapp: '919823011223',
    sort_order: 2,
    is_active: true,
  },
];

export const shopConfig = {
  settings: defaultSiteSettings,
  examAlerts: defaultExamAlerts,
  services: defaultServices,
  gallery: defaultGalleryItems,
  owners: defaultOwners,
};
