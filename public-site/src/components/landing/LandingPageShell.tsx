'use client';

import { MessageCircle } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { MobileBottomNav } from '@/components/common/MobileBottomNav';
import {
  setStoredPreference,
  usePrefersDarkScheme,
  useStoredPreference,
} from '@/hooks/useClientPrefs';
import { AboutSection } from '@/components/landing/AboutSection';
import { AlertsSection } from '@/components/landing/AlertsSection';
import { ContactSection } from '@/components/landing/ContactSection';
import { FeaturesSection } from '@/components/landing/FeaturesSection';
import { GallerySection } from '@/components/landing/GallerySection';
import { HeroSection } from '@/components/landing/HeroSection';
import { LiveStatusBanner } from '@/components/landing/LiveStatusBanner';
import { Navbar } from '@/components/landing/Navbar';
import { ServicesSection } from '@/components/landing/ServicesSection';
import {
  UI_DICTIONARIES,
  resolveLocalizedSettings,
} from '@/lib/i18n/landingTranslations';
import { buildWhatsAppUrl } from '@/lib/utils/whatsapp';
import type {
  LandingPageData,
  LanguageCode,
  SectionConfigItem,
} from '@/types/database';

interface LandingPageShellProps {
  data: LandingPageData;
}

const THEME_STORAGE_KEY = 'netcafe-theme';
const LANG_STORAGE_KEY = 'netcafe-lang';

export function LandingPageShell({ data }: LandingPageShellProps) {
  const { settings, examAlerts, services, gallery, owners } = data;
  const defaultThemeSetting = settings.branding.default_theme;

  const storedLang = useStoredPreference(LANG_STORAGE_KEY);
  const storedTheme = useStoredPreference(THEME_STORAGE_KEY);
  const prefersDark = usePrefersDarkScheme();

  const language: LanguageCode =
    storedLang === 'en' || storedLang === 'hi' || storedLang === 'mr'
      ? storedLang
      : 'en';

  const resolvedTheme: 'light' | 'dark' =
    storedTheme === 'light' || storedTheme === 'dark'
      ? storedTheme
      : defaultThemeSetting === 'system'
        ? prefersDark
          ? 'dark'
          : 'light'
        : defaultThemeSetting === 'dark'
          ? 'dark'
          : 'light';

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [resolvedTheme]);

  const handleToggleTheme = () => {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark';
    setStoredPreference(THEME_STORAGE_KEY, next);
  };

  const handleChangeLanguage = (nextLang: LanguageCode) => {
    setStoredPreference(LANG_STORAGE_KEY, nextLang);
  };

  const dict = UI_DICTIONARIES[language];
  const localized = useMemo(
    () => resolveLocalizedSettings(settings, language),
    [settings, language]
  );

  // Strict ordering & visibility driven by site_settings.section_config
  const enabledSections = useMemo(
    () =>
      [...settings.section_config]
        .filter((section) => section.enabled)
        .sort((a, b) => a.sort_order - b.sort_order),
    [settings.section_config]
  );

  const renderSection = (section: SectionConfigItem) => {
    const heading = localized.getSectionHeading(section.id, section.heading);
    const subheading = localized.getSectionSubheading(
      section.id,
      section.subheading
    );

    switch (section.id) {
      case 'alerts':
        return (
          <AlertsSection
            key="alerts"
            heading={heading}
            subheading={subheading}
            alerts={examAlerts}
            branding={settings.branding}
            dict={dict}
          />
        );
      case 'services':
        return (
          <ServicesSection
            key="services"
            heading={heading}
            subheading={subheading}
            services={services}
            branding={settings.branding}
            dict={dict}
          />
        );
      case 'features':
        return (
          <FeaturesSection
            key="features"
            heading={heading}
            subheading={subheading}
            featureCards={settings.feature_cards}
            dict={dict}
          />
        );
      case 'gallery':
        return (
          <GallerySection
            key="gallery"
            heading={heading}
            subheading={subheading}
            gallery={gallery}
            dict={dict}
          />
        );
      case 'about':
        return (
          <AboutSection
            key="about"
            heading={heading}
            subheading={subheading}
            owners={owners}
            dict={dict}
          />
        );
      case 'contact':
        return (
          <ContactSection
            key="contact"
            heading={heading}
            subheading={subheading}
            contactInfo={settings.contact_info}
            branding={settings.branding}
            services={services}
            footerText={localized.footerText}
            shopName={localized.shopName}
            dict={dict}
          />
        );
      default:
        return null;
    }
  };

  const floatingWhatsappUrl = buildWhatsAppUrl(
    settings.branding.whatsapp_number,
    `Hi ${localized.shopName}, I need quick help.`
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 pb-16 text-slate-900 md:pb-0 dark:bg-slate-950 dark:text-slate-100">
      <LiveStatusBanner
        liveStatus={settings.live_status}
        waitTimeText={localized.waitTimeText}
        bannerNotice={localized.bannerNotice}
        dict={dict}
      />

      <Navbar
        branding={settings.branding}
        shopName={localized.shopName}
        enabledSections={enabledSections}
        language={language}
        onChangeLanguage={handleChangeLanguage}
        resolvedTheme={resolvedTheme}
        onToggleTheme={handleToggleTheme}
        dict={dict}
      />

      <main className="flex-1">
        <HeroSection
          hero={settings.hero}
          branding={settings.branding}
          trustStats={settings.trust_stats}
          localized={localized}
        />

        {enabledSections.map((section) => renderSection(section))}
      </main>

      {/* Floating Mobile/Desktop WhatsApp Help Button */}
      {settings.branding.whatsapp_number ? (
        <a
          href={floatingWhatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={dict.actions.whatsappChat}
          className="fixed bottom-20 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-3.5 py-3 text-xs font-bold text-white shadow-lg transition hover:scale-105 hover:bg-emerald-500 md:bottom-5 md:right-5 md:px-4"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">{dict.actions.whatsappChat}</span>
        </a>
      ) : null}

      <MobileBottomNav />
    </div>
  );
}
