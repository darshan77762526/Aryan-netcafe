import { Suspense } from 'react';
import { CustomerShell } from '@/components/customer/CustomerShell';
import { PhotoPdfTools } from '@/components/customer/PhotoPdfTools';
import { getCachedLandingPageData } from '@/lib/supabase/cachedQueries';

async function ToolsPageContent() {
  const data = await getCachedLandingPageData();
  return (
    <CustomerShell settings={data.settings}>
      <PhotoPdfTools />
    </CustomerShell>
  );
}

export default function ToolsIndexPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
          Loading Smart Tools...
        </div>
      }
    >
      <ToolsPageContent />
    </Suspense>
  );
}
