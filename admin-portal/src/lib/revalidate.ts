export interface RevalidateResponse {
  revalidated: boolean;
  path?: string;
  tag?: string;
  mode?: string;
  error?: string;
}

/**
 * Triggers on-demand ISR revalidation of the `/` landing page after
 * any admin mutation or initial demo-data seed.
 */
export async function triggerLandingPageRevalidation(): Promise<RevalidateResponse> {
  const response = await fetch('/api/revalidate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ path: '/' }),
  });

  const payload = (await response.json().catch(() => ({}))) as RevalidateResponse;

  if (!response.ok) {
    throw new Error(payload.error || 'Failed to revalidate landing page cache.');
  }

  return payload;
}
