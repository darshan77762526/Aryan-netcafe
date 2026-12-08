import type { LanguageCode, SectionId, SiteSettingsRow } from '@/types/database';

export interface UiDictionary {
  navLabels: Record<SectionId, string>;
  statusLabels: {
    open: string;
    busy: string;
    closed: string;
  };
  actions: {
    whatsappChat: string;
    callNow: string;
    openTool: string;
    viewChecklist: string;
    hideChecklist: string;
    bookService: string;
    applyViaWhatsapp: string;
    officialLink: string;
    openMaps: string;
    copyUpi: string;
    upiCopied: string;
    payViaUpi: string;
    sendWhatsappInquiry: string;
    allCategories: string;
    searchServicesPlaceholder: string;
    searchAlertsPlaceholder: string;
    noResults: string;
    requiredDocuments: string;
    turnaround: string;
    featured: string;
    today: string;
    closedDay: string;
    yearsExp: string;
    adminPortal: string;
  };
  contactForm: {
    title: string;
    subtitle: string;
    nameLabel: string;
    namePlaceholder: string;
    serviceLabel: string;
    notesLabel: string;
    notesPlaceholder: string;
  };
  timingsTitle: string;
  upiTitle: string;
  upiSubtitle: string;
}

export const UI_DICTIONARIES: Record<LanguageCode, UiDictionary> = {
  en: {
    navLabels: {
      alerts: 'Exam Alerts',
      services: 'Services',
      features: 'Smart Tools',
      gallery: 'Gallery',
      about: 'Team',
      contact: 'Contact',
    },
    statusLabels: {
      open: 'Open Now',
      busy: 'Busy Counter',
      closed: 'Currently Closed',
    },
    actions: {
      whatsappChat: 'WhatsApp Desk',
      callNow: 'Call Now',
      openTool: 'Launch Tool',
      viewChecklist: 'View Document Checklist',
      hideChecklist: 'Hide Checklist',
      bookService: 'Ask / Book on WhatsApp',
      applyViaWhatsapp: 'Apply with Us on WhatsApp',
      officialLink: 'Official Notice',
      openMaps: 'Get Directions',
      copyUpi: 'Copy UPI ID',
      upiCopied: 'Copied!',
      payViaUpi: 'Pay via UPI App',
      sendWhatsappInquiry: 'Send Request on WhatsApp',
      allCategories: 'All',
      searchServicesPlaceholder: 'Search services (e.g. PAN, MPSC, Print, Domicile)...',
      searchAlertsPlaceholder: 'Filter exam alerts...',
      noResults: 'No matching items found.',
      requiredDocuments: 'Required Documents',
      turnaround: 'Turnaround',
      featured: 'Popular',
      today: 'Today',
      closedDay: 'Closed',
      yearsExp: 'yrs exp',
      adminPortal: 'Admin Dashboard',
    },
    contactForm: {
      title: 'Quick WhatsApp Service Request',
      subtitle:
        'Select what you need and start a pre-filled WhatsApp chat to send PDFs or photos ahead of your visit.',
      nameLabel: 'Your Name',
      namePlaceholder: 'e.g. Aarav Patil',
      serviceLabel: 'Service Needed',
      notesLabel: 'Details / Message',
      notesPlaceholder: 'e.g. Need MPSC photo resize + 10 color printouts by 5 PM',
    },
    timingsTitle: 'Shop Timings (Mon – Sun)',
    upiTitle: 'Instant UPI Counter Billing',
    upiSubtitle: 'Scan or copy UPI ID for printouts and form fee payments.',
  },
  hi: {
    navLabels: {
      alerts: 'परीक्षा अलर्ट',
      services: 'सेवाएं',
      features: 'स्मार्ट टूल्स',
      gallery: 'गैलरी',
      about: 'टीम',
      contact: 'संपर्क',
    },
    statusLabels: {
      open: 'अभी खुला है',
      busy: 'काउंटर व्यस्त है',
      closed: 'अभी बंद है',
    },
    actions: {
      whatsappChat: 'व्हाट्सएप डेस्क',
      callNow: 'कॉल करें',
      openTool: 'टूल खोलें',
      viewChecklist: 'दस्तावेज़ सूची देखें',
      hideChecklist: 'सूची छुपाएं',
      bookService: 'व्हाट्सएप पर बुक करें',
      applyViaWhatsapp: 'व्हाट्सएप से आवेदन कराएं',
      officialLink: 'आधिकारिक लिंक',
      openMaps: 'दिशा देखें',
      copyUpi: 'UPI कॉपी करें',
      upiCopied: 'कॉपी हो गया!',
      payViaUpi: 'UPI ऐप से भुगतान करें',
      sendWhatsappInquiry: 'व्हाट्सएप पर अनुरोध भेजें',
      allCategories: 'सभी',
      searchServicesPlaceholder: 'सेवा खोजें (जैसे PAN, MPSC, प्रिंट)...',
      searchAlertsPlaceholder: 'परीक्षा अलर्ट खोजें...',
      noResults: 'कोई परिणाम नहीं मिला।',
      requiredDocuments: 'आवश्यक दस्तावेज़',
      turnaround: 'समय',
      featured: 'लोकप्रिय',
      today: 'आज',
      closedDay: 'बंद',
      yearsExp: 'वर्ष अनुभव',
      adminPortal: 'एडमिन डैशबोर्ड',
    },
    contactForm: {
      title: 'त्वरित व्हाट्सएप सेवा अनुरोध',
      subtitle:
        'अपनी आवश्यक सेवा चुनें और विज़िट से पहले ही व्हाट्सएप पर दस्तावेज़ भेजें।',
      nameLabel: 'आपका नाम',
      namePlaceholder: 'जैसे आरव पाटिल',
      serviceLabel: 'आवश्यक सेवा',
      notesLabel: 'विवरण / संदेश',
      notesPlaceholder: 'जैसे MPSC फॉर्म और 10 कलर प्रिंट चाहिए',
    },
    timingsTitle: 'दुकान का समय (सोमवार – रविवार)',
    upiTitle: 'त्वरित UPI भुगतान',
    upiSubtitle: 'प्रिंट और फॉर्म शुल्क के लिए UPI ID कॉपी करें।',
  },
  mr: {
    navLabels: {
      alerts: 'परीक्षा सूचना',
      services: 'सेवा',
      features: 'स्मार्ट टूल्स',
      gallery: 'गॅलरी',
      about: 'टीम',
      contact: 'संपर्क',
    },
    statusLabels: {
      open: 'सुरू आहे',
      busy: 'काउंटर व्यस्त आहे',
      closed: 'सध्या बंद आहे',
    },
    actions: {
      whatsappChat: 'व्हॉट्सअॅप डेस्क',
      callNow: 'कॉल करा',
      openTool: 'टूल उघडा',
      viewChecklist: 'कागदपत्रे पहा',
      hideChecklist: 'यादी लपवा',
      bookService: 'व्हॉट्सअॅपवर बुक करा',
      applyViaWhatsapp: 'व्हॉट्सअॅपद्वारे अर्ज करा',
      officialLink: 'अधिकृत लिंक',
      openMaps: 'लोकेशन पहा',
      copyUpi: 'UPI कॉपी करा',
      upiCopied: 'कॉपी झाले!',
      payViaUpi: 'UPI अॅपने पेमेंट करा',
      sendWhatsappInquiry: 'व्हॉट्सअॅपवर विनंती पाठवा',
      allCategories: 'सर्व',
      searchServicesPlaceholder: 'सेवा शोधा (उदा. PAN, MPSC, प्रिंट)...',
      searchAlertsPlaceholder: 'परीक्षा सूचना शोधा...',
      noResults: 'जुळणारी माहिती आढळली नाही.',
      requiredDocuments: 'आवश्यक कागदपत्रे',
      turnaround: 'कालावधी',
      featured: 'लोकप्रिय',
      today: 'आज',
      closedDay: 'बंद',
      yearsExp: 'वर्षे अनुभव',
      adminPortal: 'अॅडमिन डॅशबोर्ड',
    },
    contactForm: {
      title: 'झटपट व्हॉट्सअॅप सेवा विनंती',
      subtitle:
        'हवी असलेली सेवा निवडा आणि दुकानात येण्यापूर्वीच कागदपत्रे पाठवा.',
      nameLabel: 'तुमचे नाव',
      namePlaceholder: 'उदा. आरव पाटील',
      serviceLabel: 'हवी असलेली सेवा',
      notesLabel: 'तपशील / संदेश',
      notesPlaceholder: 'उदा. MPSC फॉर्म आणि 10 कलर प्रिंट हवे आहेत',
    },
    timingsTitle: 'दुकानाची वेळ (सोमवार – रविवार)',
    upiTitle: 'झटपट UPI पेमेंट',
    upiSubtitle: 'प्रिंट व फॉर्म फीसाठी UPI ID कॉपी करा.',
  },
};

export function resolveLocalizedSettings(
  settings: SiteSettingsRow,
  lang: LanguageCode
) {
  if (lang === 'en') {
    return {
      shopName: settings.branding.shop_name,
      tagline: settings.branding.tagline,
      waitTimeText: settings.live_status.wait_time_text,
      bannerNotice: settings.live_status.custom_banner_notice,
      heroBadge: settings.hero.badge_text,
      heroHeadline: settings.hero.headline,
      heroSubheadline: settings.hero.subheadline,
      primaryCtaText: settings.hero.primary_cta_text,
      secondaryCtaText: settings.hero.secondary_cta_text,
      footerText: settings.contact_info.footer_text,
      getSectionHeading: (id: SectionId, defaultHeading: string) => defaultHeading,
      getSectionSubheading: (id: SectionId, defaultSubheading: string) =>
        defaultSubheading,
    };
  }

  const overrides = settings.translations?.[lang];
  return {
    shopName: overrides?.shop_name?.trim() || settings.branding.shop_name,
    tagline: overrides?.tagline?.trim() || settings.branding.tagline,
    waitTimeText:
      overrides?.wait_time_text?.trim() || settings.live_status.wait_time_text,
    bannerNotice:
      overrides?.custom_banner_notice?.trim() ||
      settings.live_status.custom_banner_notice,
    heroBadge: overrides?.hero_badge_text?.trim() || settings.hero.badge_text,
    heroHeadline: overrides?.hero_headline?.trim() || settings.hero.headline,
    heroSubheadline:
      overrides?.hero_subheadline?.trim() || settings.hero.subheadline,
    primaryCtaText:
      overrides?.primary_cta_text?.trim() || settings.hero.primary_cta_text,
    secondaryCtaText:
      overrides?.secondary_cta_text?.trim() || settings.hero.secondary_cta_text,
    footerText:
      overrides?.footer_text?.trim() || settings.contact_info.footer_text,
    getSectionHeading: (id: SectionId, defaultHeading: string) =>
      overrides?.sections?.[id]?.heading?.trim() || defaultHeading,
    getSectionSubheading: (id: SectionId, defaultSubheading: string) =>
      overrides?.sections?.[id]?.subheading?.trim() || defaultSubheading,
  };
}
