import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@/types/database';
import {
  getSupabaseAnonKey,
  getSupabaseUrl,
  isSupabaseConfigured,
} from '@/lib/env';
import { verifyAdminAccess } from '@/lib/supabase/adminAuth';

/**
 * Enforces Supabase Auth + `public.admin_users` verification on EVERY admin page
 * and /api/admin/* route (excluding /login and CRON_SECRET-protected /api/cron/*).
 */
export async function refreshSupabaseSession(
  request: NextRequest
): Promise<NextResponse> {
  const pathname = request.nextUrl.pathname;
  const isLoginRoute = pathname === '/login';
  const isCronRoute = pathname.startsWith('/api/cron/');
  const isInternalNotifyRoute = pathname === '/api/internal/notify-order';
  const isPwaAsset =
    pathname === '/manifest.json' ||
    pathname === '/sw.js' ||
    pathname.startsWith('/icons/');
  const isProtectedApi =
    pathname.startsWith('/api/admin/') || pathname === '/api/revalidate';

  if (isCronRoute || isInternalNotifyRoute || isPwaAsset) {
    return NextResponse.next({ request: { headers: request.headers } });
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  if (!isSupabaseConfigured()) {
    if (isProtectedApi) {
      return NextResponse.json(
        { error: 'Supabase is not configured in admin-portal/.env.local.' },
        { status: 503 }
      );
    }
    if (!isLoginRoute) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  const supabase = createServerClient<Database>(
    getSupabaseUrl(),
    getSupabaseAnonKey(),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const adminCheck = await verifyAdminAccess(supabase, user);

  if (isProtectedApi && !adminCheck.isAdmin) {
    return NextResponse.json(
      { error: adminCheck.reason || 'Unauthorized admin session.' },
      { status: user ? 403 : 401 }
    );
  }

  if (!isLoginRoute && !adminCheck.isAdmin) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    if (pathname !== '/') {
      loginUrl.searchParams.set('redirectTo', pathname);
    }
    if (user) {
      loginUrl.searchParams.set('error', 'unauthorized');
    }
    return NextResponse.redirect(loginUrl);
  }

  if (isLoginRoute && adminCheck.isAdmin) {
    const dashboardUrl = request.nextUrl.clone();
    dashboardUrl.pathname = '/';
    dashboardUrl.search = '';
    return NextResponse.redirect(dashboardUrl);
  }

  return response;
}
