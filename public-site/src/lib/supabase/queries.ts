import type { SupabaseClient } from '@supabase/supabase-js';
import {
  defaultExamAlerts,
  defaultGalleryItems,
  defaultOwners,
  defaultServices,
  defaultSiteSettings,
} from '@/data/shopConfig';
import { isSupabaseConfigured } from '@/lib/env';
import { getSupabasePublicClient } from '@/lib/supabase/public';
import type {
  BrandingConfig,
  CertificationBadgeItem,
  ContactInfoConfig,
  Database,
  ExamAlertRow,
  FeatureCardItem,
  HeroConfig,
  LandingPageData,
  LiveStatusConfig,
  OwnerRow,
  SectionConfigItem,
  ServiceRow,
  ShopGalleryRow,
  SiteSettingsRow,
  TranslationsConfig,
  TrustStatItem,
  TrustStatsConfig,
} from '@/types/database';

type DbSiteSettingsRaw = Database['public']['Tables']['site_settings']['Row'];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function normalizeTrustStats(raw: unknown): TrustStatsConfig {
  if (Array.isArray(raw)) {
    return {
      stats: raw as TrustStatItem[],
      certifications: defaultSiteSettings.trust_stats.certifications,
    };
  }

  if (isPlainObject(raw)) {
    const stats = Array.isArray(raw.stats)
      ? (raw.stats as TrustStatItem[])
      : defaultSiteSettings.trust_stats.stats;
    const certifications = Array.isArray(raw.certifications)
      ? (raw.certifications as CertificationBadgeItem[])
      : defaultSiteSettings.trust_stats.certifications;
    return { stats, certifications };
  }

  return defaultSiteSettings.trust_stats;
}

export function normalizeSectionConfig(raw: unknown): SectionConfigItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [...defaultSiteSettings.section_config].sort(
      (a, b) => a.sort_order - b.sort_order
    );
  }

  const byId = new Map<string, SectionConfigItem>();
  for (const item of raw) {
    if (isPlainObject(item) && typeof item.id === 'string') {
      const defaultMatch = defaultSiteSettings.section_config.find(
        (s) => s.id === item.id
      );
      if (defaultMatch) {
        byId.set(item.id, {
          id: defaultMatch.id,
          enabled:
            typeof item.enabled === 'boolean'
              ? item.enabled
              : defaultMatch.enabled,
          sort_order:
            typeof item.sort_order === 'number'
              ? item.sort_order
              : defaultMatch.sort_order,
          heading:
            typeof item.heading === 'string' && item.heading.trim()
              ? item.heading
              : defaultMatch.heading,
          subheading:
            typeof item.subheading === 'string'
              ? item.subheading
              : defaultMatch.subheading,
        });
      }
    }
  }

  for (const fallbackSection of defaultSiteSettings.section_config) {
    if (!byId.has(fallbackSection.id)) {
      byId.set(fallbackSection.id, fallbackSection);
    }
  }

  return Array.from(byId.values()).sort((a, b) => a.sort_order - b.sort_order);
}

export function normalizeSiteSettings(
  raw: Partial<DbSiteSettingsRaw> | null | undefined
): SiteSettingsRow {
  if (!raw) {
    return defaultSiteSettings;
  }

  const brandingRaw = isPlainObject(raw.branding) ? raw.branding : {};
  const liveStatusRaw = isPlainObject(raw.live_status) ? raw.live_status : {};
  const heroRaw = isPlainObject(raw.hero) ? raw.hero : {};
  const contactRaw = isPlainObject(raw.contact_info) ? raw.contact_info : {};
  const translationsRaw = isPlainObject(raw.translations)
    ? raw.translations
    : {};

  const branding: BrandingConfig = {
    ...defaultSiteSettings.branding,
    ...(brandingRaw as Partial<BrandingConfig>),
  };

  const live_status: LiveStatusConfig = {
    ...defaultSiteSettings.live_status,
    ...(liveStatusRaw as Partial<LiveStatusConfig>),
  };

  const hero: HeroConfig = {
    ...defaultSiteSettings.hero,
    ...(heroRaw as Partial<HeroConfig>),
  };

  const contact_info: ContactInfoConfig = {
    ...defaultSiteSettings.contact_info,
    ...(contactRaw as Partial<ContactInfoConfig>),
    timings: Array.isArray(contactRaw.timings) && contactRaw.timings.length > 0
      ? (contactRaw.timings as unknown as ContactInfoConfig['timings'])
      : defaultSiteSettings.contact_info.timings,
    social_links: isPlainObject(contactRaw.social_links)
      ? {
          ...defaultSiteSettings.contact_info.social_links,
          ...(contactRaw.social_links as ContactInfoConfig['social_links']),
        }
      : defaultSiteSettings.contact_info.social_links,
  };

  const feature_cards: FeatureCardItem[] = Array.isArray(raw.feature_cards)
    ? (raw.feature_cards as unknown as FeatureCardItem[]).map((card, idx) => ({
        id: card.id || `feature-${idx + 1}`,
        title: card.title ?? '',
        description: card.description ?? '',
        route: card.route ?? '/',
        icon_name: card.icon_name ?? 'Sparkles',
        badge_text: card.badge_text ?? '',
        enabled: typeof card.enabled === 'boolean' ? card.enabled : true,
      }))
    : defaultSiteSettings.feature_cards;

  const translations: TranslationsConfig = {
    hi: {
      ...defaultSiteSettings.translations.hi,
      ...(isPlainObject(translationsRaw.hi)
        ? (translationsRaw.hi as TranslationsConfig['hi'])
        : {}),
      sections: {
        ...defaultSiteSettings.translations.hi?.sections,
        ...(isPlainObject(translationsRaw.hi) &&
        isPlainObject(translationsRaw.hi.sections)
          ? (translationsRaw.hi.sections as NonNullable<
              TranslationsConfig['hi']
            >['sections'])
          : {}),
      },
    },
    mr: {
      ...defaultSiteSettings.translations.mr,
      ...(isPlainObject(translationsRaw.mr)
        ? (translationsRaw.mr as TranslationsConfig['mr'])
        : {}),
      sections: {
        ...defaultSiteSettings.translations.mr?.sections,
        ...(isPlainObject(translationsRaw.mr) &&
        isPlainObject(translationsRaw.mr.sections)
          ? (translationsRaw.mr.sections as NonNullable<
              TranslationsConfig['mr']
            >['sections'])
          : {}),
      },
    },
  };

  return {
    id: 1,
    branding,
    live_status,
    hero,
    section_config: normalizeSectionConfig(raw.section_config),
    feature_cards,
    trust_stats: normalizeTrustStats(raw.trust_stats),
    contact_info,
    translations,
    updated_at: raw.updated_at,
  };
}

export interface FetchLandingPageDataOptions {
  includeInactive?: boolean;
  client?: SupabaseClient<Database> | null;
}

/**
 * Loads all data required for the Landing Page (or /admin dashboard).
 * Automatically falls back per table to src/data/shopConfig.ts when Supabase
 * is unconfigured or a table is completely empty.
 */
export async function fetchLandingPageData(
  options: FetchLandingPageDataOptions = {}
): Promise<LandingPageData> {
  const { includeInactive = false } = options;
  const supabaseConfigured = isSupabaseConfigured();
  const client = options.client ?? getSupabasePublicClient();

  if (!supabaseConfigured || !client) {
    return {
      settings: defaultSiteSettings,
      examAlerts: includeInactive
        ? defaultExamAlerts
        : defaultExamAlerts.filter((a) => a.is_active),
      services: includeInactive
        ? defaultServices
        : defaultServices.filter((s) => s.is_active),
      gallery: includeInactive
        ? defaultGalleryItems
        : defaultGalleryItems.filter((g) => g.is_active),
      owners: includeInactive
        ? defaultOwners
        : defaultOwners.filter((o) => o.is_active),
      meta: {
        source: 'fallback',
        supabaseConfigured,
        emptyTables: [
          'site_settings',
          'exam_alerts',
          'services',
          'shop_gallery',
          'owners',
        ],
      },
    };
  }

  const [settingsRes, alertsRes, servicesRes, galleryRes, ownersRes] =
    await Promise.all([
      client.from('site_settings').select('*').eq('id', 1).maybeSingle(),
      client
        .from('exam_alerts')
        .select('*')
        .order('last_date', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false }),
      client
        .from('services')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
      client
        .from('shop_gallery')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false }),
      client
        .from('owners')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
    ]);

  const emptyTables: LandingPageData['meta']['emptyTables'] = [];

  const hasSettingsRow = !settingsRes.error && Boolean(settingsRes.data);
  if (!hasSettingsRow) {
    emptyTables.push('site_settings');
  }

  const rawAlerts: ExamAlertRow[] =
    !alertsRes.error && alertsRes.data && alertsRes.data.length > 0
      ? alertsRes.data
      : (() => {
          emptyTables.push('exam_alerts');
          return defaultExamAlerts;
        })();

  const rawServices: ServiceRow[] =
    !servicesRes.error && servicesRes.data && servicesRes.data.length > 0
      ? servicesRes.data
      : (() => {
          emptyTables.push('services');
          return defaultServices;
        })();

  const rawGallery: ShopGalleryRow[] =
    !galleryRes.error && galleryRes.data && galleryRes.data.length > 0
      ? galleryRes.data
      : (() => {
          emptyTables.push('shop_gallery');
          return defaultGalleryItems;
        })();

  const rawOwners: OwnerRow[] =
    !ownersRes.error && ownersRes.data && ownersRes.data.length > 0
      ? ownersRes.data
      : (() => {
          emptyTables.push('owners');
          return defaultOwners;
        })();

  const source: LandingPageData['meta']['source'] =
    emptyTables.length === 5
      ? 'fallback'
      : emptyTables.length === 0
        ? 'supabase'
        : 'hybrid';

  return {
    settings: hasSettingsRow
      ? normalizeSiteSettings(settingsRes.data)
      : defaultSiteSettings,
    examAlerts: includeInactive
      ? rawAlerts
      : rawAlerts.filter((a) => a.is_active),
    services: includeInactive
      ? rawServices
      : rawServices.filter((s) => s.is_active),
    gallery: includeInactive
      ? rawGallery
      : rawGallery.filter((g) => g.is_active),
    owners: includeInactive ? rawOwners : rawOwners.filter((o) => o.is_active),
    meta: {
      source,
      supabaseConfigured: true,
      emptyTables,
    },
  };
}

/**
 * Checks whether the Supabase tables currently have any rows at all
 * (useful in /admin to trigger or prompt initial seeding from shopConfig.ts).
 */
export async function getDatabaseEmptyState(
  client?: SupabaseClient<Database> | null
) {
  const supabase = client ?? getSupabasePublicClient();
  if (!supabase) {
    return {
      configured: false,
      isCompletelyEmpty: true,
      counts: {
        site_settings: 0,
        exam_alerts: 0,
        services: 0,
        shop_gallery: 0,
        owners: 0,
      },
    };
  }

  const [settings, alerts, services, gallery, owners] = await Promise.all([
    supabase
      .from('site_settings')
      .select('id', { count: 'exact', head: true }),
    supabase.from('exam_alerts').select('id', { count: 'exact', head: true }),
    supabase.from('services').select('id', { count: 'exact', head: true }),
    supabase.from('shop_gallery').select('id', { count: 'exact', head: true }),
    supabase.from('owners').select('id', { count: 'exact', head: true }),
  ]);

  const counts = {
    site_settings: settings.count ?? 0,
    exam_alerts: alerts.count ?? 0,
    services: services.count ?? 0,
    shop_gallery: gallery.count ?? 0,
    owners: owners.count ?? 0,
  };

  return {
    configured: true,
    isCompletelyEmpty: Object.values(counts).every((c) => c === 0),
    counts,
  };
}
