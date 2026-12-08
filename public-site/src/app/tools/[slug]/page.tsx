import { Suspense } from 'react';
import { CustomerShell } from '@/components/customer/CustomerShell';
import { PhotoPdfTools } from '@/components/customer/PhotoPdfTools';
import { getCachedLandingPageData } from '@/lib/supabase/cachedQueries';

interface ToolSlugPageProps {
  params: Promise<{ slug: string }>;
}

async function ToolSlugContent({ params }: ToolSlugPageProps) {
  const { slug } = await params;
  const data = await getCachedLandingPageData();
  const initialTab = slug.includes('pdf') ? 'pdf' : 'resizer';

  return (
    <CustomerShell settings={data.settings}>
      <PhotoPdfTools initialTab={initialTab} />
    </CustomerShell>
  );
}

export default function ToolSlugPage(props: ToolSlugPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
          Loading Smart Tool...
        </div>
      }
    >
      <ToolSlugContent {...props} />
    </Suspense>
  );
}
