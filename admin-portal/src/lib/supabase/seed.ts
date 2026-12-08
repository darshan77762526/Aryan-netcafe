import type { SupabaseClient } from '@supabase/supabase-js';
import {
  defaultExamAlerts,
  defaultGalleryItems,
  defaultOwners,
  defaultServices,
  defaultSiteSettings,
} from '@/data/shopConfig';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { getDatabaseEmptyState } from '@/lib/supabase/queries';
import type { Database, Json } from '@/types/database';

export interface SeedResult {
  seededTables: string[];
  skippedTables: string[];
}

/**
 * Seeds empty Supabase tables from src/data/shopConfig.ts.
 * Only populates tables that currently have 0 rows unless `force` is true.
 * Must be executed by an authenticated admin user (RLS protected).
 */
export async function seedDatabaseFromConfig(options?: {
  force?: boolean;
  client?: SupabaseClient<Database> | null;
}): Promise<SeedResult> {
  const supabase = options?.client ?? getSupabaseBrowserClient();
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const force = options?.force ?? false;
  const emptyState = await getDatabaseEmptyState(supabase);
  const seededTables: string[] = [];
  const skippedTables: string[] = [];

  if (force || emptyState.counts.site_settings === 0) {
    const { error } = await supabase.from('site_settings').upsert(
      {
        id: 1,
        branding: defaultSiteSettings.branding as unknown as Json,
        live_status: defaultSiteSettings.live_status as unknown as Json,
        hero: defaultSiteSettings.hero as unknown as Json,
        section_config: defaultSiteSettings.section_config as unknown as Json,
        feature_cards: defaultSiteSettings.feature_cards as unknown as Json,
        trust_stats: defaultSiteSettings.trust_stats as unknown as Json,
        contact_info: defaultSiteSettings.contact_info as unknown as Json,
        translations: defaultSiteSettings.translations as unknown as Json,
      },
      { onConflict: 'id' }
    );
    if (error) throw new Error(`Seeding site_settings failed: ${error.message}`);
    seededTables.push('site_settings');
  } else {
    skippedTables.push('site_settings');
  }

  if (force || emptyState.counts.exam_alerts === 0) {
    const rows = defaultExamAlerts.map((a) => ({
      title: a.title,
      category: a.category,
      last_date: a.last_date,
      details: a.details,
      link_url: a.link_url,
      is_active: a.is_active,
    }));
    const { error } = await supabase.from('exam_alerts').insert(rows);
    if (error) throw new Error(`Seeding exam_alerts failed: ${error.message}`);
    seededTables.push('exam_alerts');
  } else {
    skippedTables.push('exam_alerts');
  }

  if (force || emptyState.counts.services === 0) {
    const rows = defaultServices.map((s) => ({
      name: s.name,
      category: s.category,
      price_text: s.price_text,
      turnaround_time: s.turnaround_time,
      icon_name: s.icon_name,
      description: s.description,
      required_documents: s.required_documents,
      action_route: s.action_route,
      is_featured: s.is_featured,
      is_active: s.is_active,
      sort_order: s.sort_order,
    }));
    const { error } = await supabase.from('services').insert(rows);
    if (error) throw new Error(`Seeding services failed: ${error.message}`);
    seededTables.push('services');
  } else {
    skippedTables.push('services');
  }

  if (force || emptyState.counts.shop_gallery === 0) {
    const rows = defaultGalleryItems.map((g) => ({
      image_url: g.image_url,
      caption: g.caption,
      category: g.category,
      sort_order: g.sort_order,
      is_active: g.is_active,
    }));
    const { error } = await supabase.from('shop_gallery').insert(rows);
    if (error) throw new Error(`Seeding shop_gallery failed: ${error.message}`);
    seededTables.push('shop_gallery');
  } else {
    skippedTables.push('shop_gallery');
  }

  if (force || emptyState.counts.owners === 0) {
    const rows = defaultOwners.map((o) => ({
      name: o.name,
      role: o.role,
      photo_url: o.photo_url,
      bio: o.bio,
      experience_years: o.experience_years,
      specialties: o.specialties,
      phone: o.phone,
      whatsapp: o.whatsapp,
      sort_order: o.sort_order,
      is_active: o.is_active,
    }));
    const { error } = await supabase.from('owners').insert(rows);
    if (error) throw new Error(`Seeding owners failed: ${error.message}`);
    seededTables.push('owners');
  } else {
    skippedTables.push('owners');
  }

  return { seededTables, skippedTables };
}
