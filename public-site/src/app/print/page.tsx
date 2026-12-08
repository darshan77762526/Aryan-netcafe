import { Suspense } from 'react';
import { CustomerShell } from '@/components/customer/CustomerShell';
import { PrintOrderFlow } from '@/components/customer/PrintOrderFlow';
import { getCachedLandingPageData } from '@/lib/supabase/cachedQueries';

async function PrintPageContent() {
  const data = await getCachedLandingPageData();
  return (
    <CustomerShell settings={data.settings}>
      <PrintOrderFlow settings={data.settings} services={data.services} />
    </CustomerShell>
  );
}

export default function PrintPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
          Loading Print Queue...
        </div>
      }
    >
      <PrintPageContent />
    </Suspense>
  );
}
