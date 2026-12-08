import { Suspense } from 'react';
import { CustomerShell } from '@/components/customer/CustomerShell';
import { QuickDropFlow } from '@/components/customer/QuickDropFlow';
import { getCachedLandingPageData } from '@/lib/supabase/cachedQueries';

async function DropPageContent() {
  const data = await getCachedLandingPageData();
  return (
    <CustomerShell settings={data.settings}>
      <QuickDropFlow />
    </CustomerShell>
  );
}

export default function DropPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
          Loading Counter Quick-Drop...
        </div>
      }
    >
      <DropPageContent />
    </Suspense>
  );
}
