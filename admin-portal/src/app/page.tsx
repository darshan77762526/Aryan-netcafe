import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { AdminDashboardClient } from '@/components/admin/AdminDashboardClient';
import { isSupabaseConfigured } from '@/lib/env';
import { verifyAdminAccess } from '@/lib/supabase/adminAuth';
import {
  fetchLandingPageData,
  getDatabaseEmptyState,
} from '@/lib/supabase/queries';
import { getSupabaseServerClient } from '@/lib/supabase/server';

interface AdminHomePageProps {
  searchParams: Promise<{ tab?: string }>;
}

async function AdminDashboardLoader({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  if (!isSupabaseConfigured()) {
    redirect('/login');
  }

  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    redirect('/login');
  }

  const [authRes, params] = await Promise.all([
    supabase.auth.getUser(),
    searchParams,
  ]);
  const user = authRes.data.user;

  const adminCheck = await verifyAdminAccess(supabase, user);
  if (!user || !adminCheck.isAdmin) {
    redirect(user ? '/login?error=unauthorized' : '/login');
  }

  const [data, emptyState] = await Promise.all([
    fetchLandingPageData({ includeInactive: true, client: supabase }),
    getDatabaseEmptyState(supabase),
  ]);

  return (
    <AdminDashboardClient
      initialData={data}
      emptyState={emptyState}
      adminEmail={user.email ?? null}
      initialQueryTab={params.tab ?? null}
    />
  );
}

export default function AdminHomePage({ searchParams }: AdminHomePageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
          Loading admin dashboard...
        </div>
      }
    >
      <AdminDashboardLoader searchParams={searchParams} />
    </Suspense>
  );
}
