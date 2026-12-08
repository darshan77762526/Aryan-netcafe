import { timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';

function constantTimeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Validates cron endpoints using CRON_SECRET via either:
 * - Authorization: Bearer <CRON_SECRET>
 * - ?secret=<CRON_SECRET>
 */
export function isAuthorizedCronRequest(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim() ?? '';
  if (!secret) {
    return false;
  }

  const authHeader = request.headers.get('authorization')?.trim() ?? '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (constantTimeMatch(token, secret)) return true;
  }

  const querySecret = request.nextUrl.searchParams.get('secret')?.trim() ?? '';
  if (querySecret && constantTimeMatch(querySecret, secret)) {
    return true;
  }

  return false;
}
