import { Suspense } from 'react';
import { AdminLoginForm } from '@/components/admin/AdminLoginForm';
import { isSupabaseConfigured } from '@/lib/env';

interface LoginPageProps {
  searchParams: Promise<{ redirectTo?: string; error?: string }>;
}

async function LoginContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const redirectTo =
    params.redirectTo && params.redirectTo.startsWith('/')
      ? params.redirectTo
      : '/';
  const initialError =
    params.error === 'unauthorized'
      ? 'This account is not authorized in public.admin_users. Ask the shop owner to grant admin access.'
      : undefined;

  return (
    <AdminLoginForm
      supabaseConfigured={isSupabaseConfigured()}
      redirectTo={redirectTo}
      initialError={initialError}
    />
  );
}

export default function AdminLoginPage(props: LoginPageProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12 text-slate-100">
      <Suspense
        fallback={
          <div className="text-sm text-slate-400">Loading login...</div>
        }
      >
        <LoginContent {...props} />
      </Suspense>
    </main>
  );
}
