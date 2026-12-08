import { NextResponse } from 'next/server';
import { isWebPushConfigured, sendWebPushToAdmins } from '@/lib/server/webPush';
import { requireAdminSession } from '@/lib/server/whatsappProxy';

export async function POST() {
  const auth = await requireAdminSession();
  if (!auth.authorized) {
    return auth.response;
  }

  if (!isWebPushConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'VAPID keys are not configured. Set NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY on the server.',
      },
      { status: 503 }
    );
  }

  const result = await sendWebPushToAdmins(
    {
      title: 'NetCafe Test Alert',
      body: 'Background Web Push notifications are active on this device.',
      url: '/?tab=queue',
      tag: 'netcafe-test-alert',
    },
    auth.userId
  );

  if (result.error && result.totalSubscriptions === 0) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: 503 }
    );
  }

  if (result.totalSubscriptions === 0) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'No registered push devices found. Click "Enable Push Notifications" first.',
      },
      { status: 400 }
    );
  }

  return NextResponse.json({
    ok: result.sentCount > 0,
    sentCount: result.sentCount,
    totalSubscriptions: result.totalSubscriptions,
    prunedCount: result.prunedCount,
  });
}
