import { cacheLife, cacheTag } from 'next/cache';
import { fetchLandingPageData } from '@/lib/supabase/queries';
import type { LandingPageData } from '@/types/database';

export const LANDING_PAGE_CACHE_TAG = 'landing-page-data';

/**
 * Cached server-side landing page loader.
 * Invalidated immediately on demand via POST /api/revalidate whenever
 * content or settings are updated in /admin.
 */
export async function getCachedLandingPageData(): Promise<LandingPageData> {
  'use cache';
  cacheTag(LANDING_PAGE_CACHE_TAG);
  cacheLife('hours');
  return fetchLandingPageData();
}
