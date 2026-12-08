'use client';

import {
  Globe,
  Menu,
  MessageCircle,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { SafeImage } from '@/components/common/SafeImage';
import type { UiDictionary } from '@/lib/i18n/landingTranslations';
import { buildWhatsAppUrl } from '@/lib/utils/whatsapp';
import type {
  BrandingConfig,
  LanguageCode,
  SectionConfigItem,
} from '@/types/database';

interface NavbarProps {
  branding: BrandingConfig;
  shopName: string;
  enabledSections: SectionConfigItem[];
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  resolvedTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  dict: UiDictionary;
  sectionHrefPrefix?: string;
}

const LANGUAGE_OPTIONS: Array<{ code: LanguageCode; label: string }> = [
  { code: 'en', label: 'EN' },
  { code: 'hi', label: 'हिं' },
  { code: 'mr', label: 'मर' },
];

export function Navbar({
  branding,
  shopName,
  enabledSections,
  language,
  onChangeLanguage,
  resolvedTheme,
  onToggleTheme,
  dict,
  sectionHrefPrefix = '',
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const whatsappUrl = buildWhatsAppUrl(
    branding.whatsapp_number,
    `Hi ${branding.shop_name}, I would like help with a service.`
  );

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <a
          href={`${sectionHrefPrefix}#`}
          className="flex min-w-0 items-center gap-2.5 focus:outline-none"
        >
          <SafeImage
            src={branding.logo_url}
            fallbackSrc="/images/defaults/logo.svg"
            alt={shopName}
            loading="eager"
            className="h-9 w-9 shrink-0 rounded-xl border border-slate-200 bg-slate-900 object-cover dark:border-slate-700"
          />
          <span className="truncate text-base font-bold tracking-tight text-slate-900 dark:text-white sm:text-lg">
            {shopName}
          </span>
        </a>

        {/* Dynamic nav links driven strictly by enabled section_config items */}
        <nav
          aria-label="Primary sections"
          className="hidden items-center gap-1 lg:flex"
        >
          {enabledSections.map((section) => (
            <a
              key={section.id}
              href={`${sectionHrefPrefix}#${section.id}`}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white"
            >
              {dict.navLabels[section.id]}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {/* Language Switcher */}
          <div
            className="flex items-center rounded-lg border border-slate-200 bg-slate-100/70 p-0.5 dark:border-slate-800 dark:bg-slate-900"
            role="group"
            aria-label="Language switcher"
          >
            <Globe
              className="mx-1.5 hidden h-3.5 w-3.5 text-slate-500 sm:block"
              aria-hidden="true"
            />
            {LANGUAGE_OPTIONS.map((option) => {
              const active = language === option.code;
              return (
                <button
                  key={option.code}
                  type="button"
                  onClick={() => onChangeLanguage(option.code)}
                  className={`rounded-md px-2 py-1 text-xs font-semibold transition ${
                    active
                      ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-800 dark:text-sky-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              resolvedTheme === 'dark'
                ? 'Switch to light theme'
                : 'Switch to dark theme'
            }
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700" />
            )}
          </button>

          {/* WhatsApp CTA */}
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-500 sm:inline-flex"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            {dict.actions.whatsappChat}
          </a>

          {/* Mobile Drawer Button */}
          {enabledSections.length > 0 ? (
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 lg:hidden dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            >
              {mobileOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          ) : null}
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && enabledSections.length > 0 ? (
        <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden dark:border-slate-800 dark:bg-slate-950">
          <nav className="flex flex-col gap-1">
            {enabledSections.map((section) => (
              <a
                key={section.id}
                href={`${sectionHrefPrefix}#${section.id}`}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900"
              >
                {dict.navLabels[section.id]}
              </a>
            ))}
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileOpen(false)}
              className="mt-2 inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white"
            >
              <MessageCircle className="h-4 w-4" />
              {dict.actions.whatsappChat}
            </a>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
