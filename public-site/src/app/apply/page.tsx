import { Suspense } from 'react';
import { CustomerShell } from '@/components/customer/CustomerShell';
import { SelfApplyFlow } from '@/components/customer/SelfApplyFlow';
import { getCachedLandingPageData } from '@/lib/supabase/cachedQueries';

async function ApplyPageContent() {
  const data = await getCachedLandingPageData();
  return (
    <CustomerShell settings={data.settings}>
      <SelfApplyFlow settings={data.settings} services={data.services} />
    </CustomerShell>
  );
}

export default function ApplyPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
          Loading Self-Service Intake...
        </div>
      }
    >
      <ApplyPageContent />
    </Suspense>
  );
}
