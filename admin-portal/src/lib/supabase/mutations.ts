import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { deleteSiteAsset, deleteSiteAssets } from '@/lib/supabase/storage';
import { normalizeSiteSettings } from '@/lib/supabase/queries';
import type {
  Database,
  ExamAlertInput,
  ExamAlertRow,
  Json,
  OwnerInput,
  OwnerRow,
  ServiceInput,
  ServiceRow,
  ShopGalleryInput,
  ShopGalleryRow,
  SiteSettingsRow,
  SiteSettingsUpdate,
} from '@/types/database';

function requireClient(
  client?: SupabaseClient<Database> | null
): SupabaseClient<Database> {
  const resolved = client ?? getSupabaseBrowserClient();
  if (!resolved) {
    throw new Error(
      'Supabase client unavailable. Check NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.'
    );
  }
  return resolved;
}

function collectSettingsAssetUrls(settings: SiteSettingsRow): string[] {
  const urls: string[] = [];
  if (settings.branding.logo_url) urls.push(settings.branding.logo_url);
  if (settings.hero.hero_image_url) urls.push(settings.hero.hero_image_url);
  for (const cert of settings.trust_stats.certifications ?? []) {
    if (cert.badge_url) urls.push(cert.badge_url);
  }
  return urls;
}

/**
 * Upserts the single `site_settings` row (id = 1) and deletes any orphaned
 * Storage files from `branding/`, `badges/`, or hero image slots.
 */
export async function saveSiteSettings(
  payload: SiteSettingsUpdate,
  options?: {
    previousSettings?: SiteSettingsRow | null;
    client?: SupabaseClient<Database> | null;
  }
): Promise<SiteSettingsRow> {
  const supabase = requireClient(options?.client);

  let previous = options?.previousSettings ?? null;
  if (!previous) {
    const { data: existingRow } = await supabase
      .from('site_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();
    if (existingRow) {
      previous = normalizeSiteSettings(existingRow);
    }
  }

  const upsertPayload: Database['public']['Tables']['site_settings']['Insert'] = {
    id: 1,
    branding: payload.branding as unknown as Json,
    live_status: payload.live_status as unknown as Json,
    hero: payload.hero as unknown as Json,
    section_config: payload.section_config as unknown as Json,
    feature_cards: payload.feature_cards as unknown as Json,
    trust_stats: payload.trust_stats as unknown as Json,
    contact_info: payload.contact_info as unknown as Json,
    translations: payload.translations as unknown as Json,
  };

  const { data, error } = await supabase
    .from('site_settings')
    .upsert(upsertPayload, { onConflict: 'id' })
    .select('*')
    .single();

  if (error) {
    throw new Error(`Failed to save site settings: ${error.message}`);
  }

  const normalized = normalizeSiteSettings(data);

  if (previous) {
    const prevUrls = new Set(collectSettingsAssetUrls(previous));
    const nextUrls = new Set(collectSettingsAssetUrls(normalized));
    const removedUrls = Array.from(prevUrls).filter((u) => !nextUrls.has(u));
    if (removedUrls.length > 0) {
      await deleteSiteAssets(removedUrls, supabase);
    }
  }

  return normalized;
}

export async function saveExamAlert(
  input: ExamAlertInput,
  client?: SupabaseClient<Database> | null
): Promise<ExamAlertRow> {
  const supabase = requireClient(client);
  const rowPayload: Database['public']['Tables']['exam_alerts']['Insert'] = {
    title: input.title,
    category: input.category,
    last_date: input.last_date || null,
    details: input.details,
    link_url: input.link_url,
    is_active: input.is_active,
  };

  if (input.id && !input.id.startsWith('fallback-')) {
    const { data, error } = await supabase
      .from('exam_alerts')
      .update(rowPayload)
      .eq('id', input.id)
      .select('*')
      .single();
    if (error) throw new Error(`Failed to update exam alert: ${error.message}`);
    return data;
  }

  const { data, error } = await supabase
    .from('exam_alerts')
    .insert(rowPayload)
    .select('*')
    .single();
  if (error) throw new Error(`Failed to create exam alert: ${error.message}`);
  return data;
}

export async function deleteExamAlert(
  id: string,
  client?: SupabaseClient<Database> | null
): Promise<void> {
  const supabase = requireClient(client);
  const { error } = await supabase.from('exam_alerts').delete().eq('id', id);
  if (error) throw new Error(`Failed to delete exam alert: ${error.message}`);
}

export async function saveService(
  input: ServiceInput,
  client?: SupabaseClient<Database> | null
): Promise<ServiceRow> {
  const supabase = requireClient(client);
  const rowPayload: Database['public']['Tables']['services']['Insert'] = {
    name: input.name,
    category: input.category,
    price_text: input.price_text,
    turnaround_time: input.turnaround_time,
    icon_name: input.icon_name,
    description: input.description,
    required_documents: input.required_documents,
    action_route: input.action_route,
    is_featured: input.is_featured,
    is_active: input.is_active,
    sort_order: input.sort_order,
  };

  if (input.id && !input.id.startsWith('fallback-')) {
    const { data, error } = await supabase
      .from('services')
      .update(rowPayload)
      .eq('id', input.id)
      .select('*')
      .single();
    if (error) throw new Error(`Failed to update service: ${error.message}`);
    return data;
  }

  const { data, error } = await supabase
    .from('services')
    .insert(rowPayload)
    .select('*')
    .single();
  if (error) throw new Error(`Failed to create service: ${error.message}`);
  return data;
}

export async function deleteService(
  id: string,
  client?: SupabaseClient<Database> | null
): Promise<void> {
  const supabase = requireClient(client);
  const { error } = await supabase.from('services').delete().eq('id', id);
  if (error) throw new Error(`Failed to delete service: ${error.message}`);
}

/**
 * Inserts or updates a gallery item and automatically deletes the old Storage
 * image if `image_url` changed.
 */
export async function saveGalleryItem(
  input: ShopGalleryInput,
  client?: SupabaseClient<Database> | null
): Promise<ShopGalleryRow> {
  const supabase = requireClient(client);
  const rowPayload: Database['public']['Tables']['shop_gallery']['Insert'] = {
    image_url: input.image_url,
    caption: input.caption,
    category: input.category,
    sort_order: input.sort_order,
    is_active: input.is_active,
  };

  if (input.id && !input.id.startsWith('fallback-')) {
    const { data: existing } = await supabase
      .from('shop_gallery')
      .select('image_url')
      .eq('id', input.id)
      .maybeSingle();

    const { data, error } = await supabase
      .from('shop_gallery')
      .update(rowPayload)
      .eq('id', input.id)
      .select('*')
      .single();
    if (error) throw new Error(`Failed to update gallery item: ${error.message}`);

    if (existing?.image_url && existing.image_url !== input.image_url) {
      await deleteSiteAsset(existing.image_url, supabase);
    }

    return data;
  }

  const { data, error } = await supabase
    .from('shop_gallery')
    .insert(rowPayload)
    .select('*')
    .single();
  if (error) throw new Error(`Failed to create gallery item: ${error.message}`);
  return data;
}

/**
 * Deletes a gallery item and removes its image from `site-assets/gallery/`.
 */
export async function deleteGalleryItem(
  id: string,
  imageUrl?: string | null,
  client?: SupabaseClient<Database> | null
): Promise<void> {
  const supabase = requireClient(client);

  let urlToDelete = imageUrl ?? null;
  if (!urlToDelete) {
    const { data: existing } = await supabase
      .from('shop_gallery')
      .select('image_url')
      .eq('id', id)
      .maybeSingle();
    urlToDelete = existing?.image_url ?? null;
  }

  const { error } = await supabase.from('shop_gallery').delete().eq('id', id);
  if (error) throw new Error(`Failed to delete gallery item: ${error.message}`);

  if (urlToDelete) {
    await deleteSiteAsset(urlToDelete, supabase);
  }
}

/**
 * Inserts or updates an owner profile and automatically deletes the old
 * Storage portrait if `photo_url` changed.
 */
export async function saveOwner(
  input: OwnerInput,
  client?: SupabaseClient<Database> | null
): Promise<OwnerRow> {
  const supabase = requireClient(client);
  const rowPayload: Database['public']['Tables']['owners']['Insert'] = {
    name: input.name,
    role: input.role,
    photo_url: input.photo_url,
    bio: input.bio,
    experience_years: input.experience_years,
    specialties: input.specialties,
    phone: input.phone,
    whatsapp: input.whatsapp,
    sort_order: input.sort_order,
    is_active: input.is_active,
  };

  if (input.id && !input.id.startsWith('fallback-')) {
    const { data: existing } = await supabase
      .from('owners')
      .select('photo_url')
      .eq('id', input.id)
      .maybeSingle();

    const { data, error } = await supabase
      .from('owners')
      .update(rowPayload)
      .eq('id', input.id)
      .select('*')
      .single();
    if (error) throw new Error(`Failed to update owner: ${error.message}`);

    if (existing?.photo_url && existing.photo_url !== input.photo_url) {
      await deleteSiteAsset(existing.photo_url, supabase);
    }

    return data;
  }

  const { data, error } = await supabase
    .from('owners')
    .insert(rowPayload)
    .select('*')
    .single();
  if (error) throw new Error(`Failed to create owner: ${error.message}`);
  return data;
}

/**
 * Deletes an owner profile and removes their portrait from `site-assets/owners/`.
 */
export async function deleteOwner(
  id: string,
  photoUrl?: string | null,
  client?: SupabaseClient<Database> | null
): Promise<void> {
  const supabase = requireClient(client);

  let urlToDelete = photoUrl ?? null;
  if (!urlToDelete) {
    const { data: existing } = await supabase
      .from('owners')
      .select('photo_url')
      .eq('id', id)
      .maybeSingle();
    urlToDelete = existing?.photo_url ?? null;
  }

  const { error } = await supabase.from('owners').delete().eq('id', id);
  if (error) throw new Error(`Failed to delete owner: ${error.message}`);

  if (urlToDelete) {
    await deleteSiteAsset(urlToDelete, supabase);
  }
}
