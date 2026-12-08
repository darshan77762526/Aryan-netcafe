import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { requireAdminSession } from '@/lib/server/whatsappProxy';

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminSession();
    if (!auth.authorized) {
      return auth.response;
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

    // Revalidate local admin-portal cache
    revalidatePath('/');

    const publicSiteUrl = (
      process.env.PUBLIC_SITE_URL ||
      process.env.NEXT_PUBLIC_PUBLIC_SITE_URL ||
      ''
    )
      .trim()
      .replace(/\/+$/, '');
    const revalidateSecret = process.env.REVALIDATE_SECRET?.trim() ?? '';

    if (!publicSiteUrl || !revalidateSecret) {
      return NextResponse.json(
        {
          revalidated: false,
          error:
            'PUBLIC_SITE_URL or REVALIDATE_SECRET is not configured in admin-portal/.env.local.',
        },
        { status: 503 }
      );
    }

    const upstream = await fetch(`${publicSiteUrl}/api/revalidate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-revalidate-secret': revalidateSecret,
      },
      body: JSON.stringify({ paths: Array.from(targetPaths) }),
      cache: 'no-store',
    });

    const upstreamPayload = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return NextResponse.json(
        {
          revalidated: false,
          error:
            (upstreamPayload as { error?: string }).error ||
            `Public site revalidation returned HTTP ${upstream.status}.`,
        },
        { status: upstream.status }
      );
    }

    return NextResponse.json({
      revalidated: true,
      publicSiteUrl,
      upstream: upstreamPayload,
    });
  } catch (error) {
    return NextResponse.json(
      {
        revalidated: false,
        error:
          error instanceof Error
            ? error.message
            : 'Unexpected revalidation bridge error.',
      },
      { status: 500 }
    );
  }
}
