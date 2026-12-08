import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LandingPageShell } from '@/components/landing/LandingPageShell';
import { getCachedLandingPageData } from '@/lib/supabase/cachedQueries';

export async function generateMetadata(): Promise<Metadata> {
  const data = await getCachedLandingPageData();
  return {
    title: data.settings.branding.shop_name,
    description: data.settings.branding.tagline,
  };
}

async function DynamicLandingContent() {
  const data = await getCachedLandingPageData();
  return <LandingPageShell data={data} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-500 dark:bg-slate-950 dark:text-slate-400">
          Loading NetCafe Portal...
        </div>
      }
    >
      <DynamicLandingContent />
    </Suspense>
  );
}
