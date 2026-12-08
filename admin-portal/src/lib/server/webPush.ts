import { sendNotification, setVapidDetails } from 'web-push';
import { getSupabaseServiceRoleClient } from '@/lib/supabase/serviceRole';

export interface WebPushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

interface StoredPushRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export function isWebPushConfigured(): boolean {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? '';
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() ?? '';
  return Boolean(publicKey && privateKey);
}

function configureVapid(): boolean {
  if (typeof window !== 'undefined') {
    throw new Error('webPush helper must never run in browser context.');
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? '';
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() ?? '';
  const subject =
    process.env.VAPID_SUBJECT?.trim() || 'mailto:owner@netcafe.local';

  if (!publicKey || !privateKey) {
    return false;
  }

  setVapidDetails(subject, publicKey, privateKey);
  return true;
}

export async function sendWebPushToAdmins(
  payload: WebPushPayload,
  targetUserId?: string
): Promise<{
  sentCount: number;
  totalSubscriptions: number;
  prunedCount: number;
  skipped?: boolean;
  error?: string;
}> {
  if (!configureVapid()) {
    return {
      sentCount: 0,
      totalSubscriptions: 0,
      prunedCount: 0,
      skipped: true,
      error:
        'VAPID keys are not configured (NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY).',
    };
  }

  const supabase = getSupabaseServiceRoleClient();
  if (!supabase) {
    return {
      sentCount: 0,
      totalSubscriptions: 0,
      prunedCount: 0,
      skipped: true,
      error: 'SUPABASE_SERVICE_ROLE_KEY is not configured.',
    };
  }

  let query = supabase
    .from('admin_push_subscriptions')
    .select('id, endpoint, p256dh, auth');

  if (targetUserId) {
    query = query.eq('user_id', targetUserId);
  }

  const { data, error } = await query;
  if (error) {
    return {
      sentCount: 0,
      totalSubscriptions: 0,
      prunedCount: 0,
      error: error.message,
    };
  }

  const subscriptions = (data ?? []) as StoredPushRow[];
  if (subscriptions.length === 0) {
    return {
      sentCount: 0,
      totalSubscriptions: 0,
      prunedCount: 0,
      skipped: true,
    };
  }

  const serialized = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || '/?tab=queue',
    tag: payload.tag || 'netcafe-admin',
  });

  const expiredIds: string[] = [];
  let sentCount = 0;

  await Promise.allSettled(
    subscriptions.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          serialized
        );
        sentCount += 1;
      } catch (err) {
        const statusCode =
          typeof err === 'object' &&
          err !== null &&
          'statusCode' in err &&
          typeof (err as { statusCode?: unknown }).statusCode === 'number'
            ? (err as { statusCode: number }).statusCode
            : 0;

        if (statusCode === 404 || statusCode === 410) {
          expiredIds.push(sub.id);
        }
      }
    })
  );

  if (expiredIds.length > 0) {
    await supabase
      .from('admin_push_subscriptions')
      .delete()
      .in('id', expiredIds);
  }

  return {
    sentCount,
    totalSubscriptions: subscriptions.length,
    prunedCount: expiredIds.length,
  };
}
