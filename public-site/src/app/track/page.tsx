import { Suspense } from 'react';
import { CustomerShell } from '@/components/customer/CustomerShell';
import { OrderTracker } from '@/components/customer/OrderTracker';
import { getCachedLandingPageData } from '@/lib/supabase/cachedQueries';

async function TrackPageContent() {
  const data = await getCachedLandingPageData();
  return (
    <CustomerShell settings={data.settings}>
      <OrderTracker settings={data.settings} />
    </CustomerShell>
  );
}

export default function TrackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
          Loading Order Tracker...
        </div>
      }
    >
      <TrackPageContent />
    </Suspense>
  );
}
