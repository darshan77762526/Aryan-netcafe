import { timingSafeEqual } from 'node:crypto';
import { revalidatePath, revalidateTag } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { isSupabaseConfigured } from '@/lib/env';
import { LANDING_PAGE_CACHE_TAG } from '@/lib/supabase/cachedQueries';

function constantTimeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export async function POST(request: NextRequest) {
  try {
    const expectedSecret = process.env.REVALIDATE_SECRET?.trim() ?? '';
    const providedSecret =
      request.headers.get('x-revalidate-secret')?.trim() ?? '';

    if (!expectedSecret) {
      return NextResponse.json(
        {
          revalidated: false,
          error: 'REVALIDATE_SECRET is not configured on public-site.',
        },
        { status: 503 }
      );
    }

    if (!providedSecret || !constantTimeEqual(providedSecret, expectedSecret)) {
      return NextResponse.json(
        { revalidated: false, error: 'Invalid x-revalidate-secret header.' },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      path?: string;
      paths?: string[];
    };

    const targetPaths = new Set<string>([
      '/',
      '/print',
      '/drop',
      '/tools',
      '/apply',
      '/track',
    ]);
    if (typeof body.path === 'string' && body.path.startsWith('/')) {
      targetPaths.add(body.path);
    }
    if (Array.isArray(body.paths)) {
      for (const p of body.paths) {
        if (typeof p === 'string' && p.startsWith('/')) {
          targetPaths.add(p);
        }
      }
    }

    revalidateTag(LANDING_PAGE_CACHE_TAG, { expire: 0 });
    for (const targetPath of targetPaths) {
      revalidatePath(targetPath);
    }

    return NextResponse.json({
      revalidated: true,
      tag: LANDING_PAGE_CACHE_TAG,
      paths: Array.from(targetPaths),
      mode: isSupabaseConfigured() ? 'supabase' : 'fallback',
    });
  } catch (error) {
    return NextResponse.json(
      {
        revalidated: false,
        error:
          error instanceof Error
            ? error.message
            : 'Unexpected revalidation error.',
      },
      { status: 500 }
    );
  }
}
