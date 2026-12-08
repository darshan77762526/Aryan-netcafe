/**
 * Converts pasted Google Maps iframe HTML or standard maps URLs into an
 * iframe-safe Google Maps embed URL so the public site never shows an X-Frame-Options error.
 */
export function normalizeGoogleMapsEmbedUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Extract src="..." if the owner pasted an entire <iframe> tag
  const iframeSrcMatch = trimmed.match(/src=["']([^"']+)["']/i);
  const candidate = iframeSrcMatch?.[1]?.trim() || trimmed;

  try {
    const parsed = new URL(candidate);
    if (
      parsed.pathname.includes('/maps/embed') ||
      parsed.searchParams.get('output') === 'embed'
    ) {
      return parsed.toString();
    }

    const q = parsed.searchParams.get('q') || parsed.searchParams.get('query');
    if (q) {
      return `https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed`;
    }

    // Extract place text from /maps/place/<Place+Name>/...
    const placeMatch = parsed.pathname.match(/\/maps\/place\/([^/]+)/);
    if (placeMatch?.[1]) {
      const decoded = decodeURIComponent(placeMatch[1].replace(/\+/g, ' '));
      return `https://www.google.com/maps?q=${encodeURIComponent(decoded)}&output=embed`;
    }

    // Extract @lat,lng
    const coordMatch = parsed.pathname.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (coordMatch) {
      return `https://www.google.com/maps?q=${coordMatch[1]},${coordMatch[2]}&output=embed`;
    }

    return candidate;
  } catch {
    return `https://www.google.com/maps?q=${encodeURIComponent(candidate)}&output=embed`;
  }
}
