import type { SupabaseClient } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { isAuthorizedCronRequest } from '@/lib/server/cronAuth';
import { CUSTOMER_UPLOADS_BUCKET } from '@/lib/supabase/operations';
import { getSupabaseServiceRoleClient } from '@/lib/supabase/serviceRole';

interface PurgeOrderCandidate {
  id: string;
  file_urls: string[] | null;
}

function untypedFrom(client: SupabaseClient, table: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (client as any).from(table);
}

function isManagedCustomerUploadPath(path: string): boolean {
  return (
    Boolean(path) &&
    !path.startsWith('/') &&
    !path.startsWith('http://') &&
    !path.startsWith('https://') &&
    !path.startsWith('demo/')
  );
}

export async function GET(request: NextRequest) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized cron request.' },
      { status: 401 }
    );
  }

  const supabase = getSupabaseServiceRoleClient();
  if (!supabase) {
    return NextResponse.json(
      {
        ok: false,
        error: 'SUPABASE_SERVICE_ROLE_KEY is not configured.',
      },
      { status: 503 }
    );
  }

  try {
    const twoHoursAgoIso = new Date(
      Date.now() - 2 * 60 * 60 * 1000
    ).toISOString();

    const { data, error } = await untypedFrom(supabase, 'service_orders')
      .select('id, file_urls')
      .eq('file_purged', false)
      .lt('created_at', twoHoursAgoIso)
      .limit(200);

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 }
      );
    }

    const candidates = (data ?? []) as PurgeOrderCandidate[];
    if (candidates.length === 0) {
      return NextResponse.json({
        ok: true,
        purgedOrders: 0,
        deletedFiles: 0,
      });
    }

    const storagePaths = Array.from(
      new Set(
        candidates
          .flatMap((row) => row.file_urls ?? [])
          .filter(isManagedCustomerUploadPath)
      )
    );

    let deletedFiles = 0;
    for (let i = 0; i < storagePaths.length; i += 100) {
      const chunk = storagePaths.slice(i, i + 100);
      const { error: removeError } = await supabase.storage
        .from(CUSTOMER_UPLOADS_BUCKET)
        .remove(chunk);

      if (removeError) {
        return NextResponse.json(
          {
            ok: false,
            error: `Storage cleanup failed: ${removeError.message}`,
          },
          { status: 500 }
        );
      }
      deletedFiles += chunk.length;
    }

    const orderIds = candidates.map((row) => row.id);
    const { error: updateError } = await untypedFrom(supabase, 'service_orders')
      .update({ file_purged: true })
      .in('id', orderIds);

    if (updateError) {
      return NextResponse.json(
        { ok: false, error: updateError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      purgedOrders: orderIds.length,
      deletedFiles,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Cleanup cron failed.',
      },
      { status: 500 }
    );
  }
}
