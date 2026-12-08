'use client';

import { useEffect, useMemo, type ReactNode } from 'react';
import { MobileBottomNav } from '@/components/common/MobileBottomNav';
import { LiveStatusBanner } from '@/components/landing/LiveStatusBanner';
import { Navbar } from '@/components/landing/Navbar';
import {
  setStoredPreference,
  usePrefersDarkScheme,
  useStoredPreference,
} from '@/hooks/useClientPrefs';
import {
  UI_DICTIONARIES,
  resolveLocalizedSettings,
} from '@/lib/i18n/landingTranslations';
import type { LanguageCode, SiteSettingsRow } from '@/types/database';

const THEME_STORAGE_KEY = 'netcafe-theme';
const LANG_STORAGE_KEY = 'netcafe-lang';

interface CustomerShellProps {
  settings: SiteSettingsRow;
  children: ReactNode;
}

export function CustomerShell({ settings, children }: CustomerShellProps) {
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

  const dict = UI_DICTIONARIES[language];
  const localized = useMemo(
    () => resolveLocalizedSettings(settings, language),
    [settings, language]
  );

  const enabledSections = useMemo(
    () =>
      [...settings.section_config]
        .filter((s) => s.enabled)
        .sort((a, b) => a.sort_order - b.sort_order),
    [settings.section_config]
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 pb-20 text-slate-900 md:pb-8 dark:bg-slate-950 dark:text-slate-100">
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
        onChangeLanguage={(lang) => setStoredPreference(LANG_STORAGE_KEY, lang)}
        resolvedTheme={resolvedTheme}
        onToggleTheme={() =>
          setStoredPreference(
            THEME_STORAGE_KEY,
            resolvedTheme === 'dark' ? 'light' : 'dark'
          )
        }
        dict={dict}
        sectionHrefPrefix="/"
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>

      <MobileBottomNav />
    </div>
  );
}
