export function normalizeWhatsAppDigits(
  raw: string | null | undefined
): string {
  let digits = (raw ?? '').replace(/\D/g, '');
  if (!digits) return '';
  // Strip Indian trunk prefix '0' (e.g. 09876543210 -> 9876543210)
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

export function isValidWhatsAppNumber(raw: string | null | undefined): boolean {
  const digits = normalizeWhatsAppDigits(raw);
  return digits.length >= 11 && digits.length <= 15;
}

export function isValidUpiId(raw: string | null | undefined): boolean {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return true; // optional
  return /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(trimmed);
}

export function buildWhatsAppUrl(
  phoneOrNumber: string | null | undefined,
  message?: string
): string {
  const digits = normalizeWhatsAppDigits(phoneOrNumber);
  if (!digits) return '#contact';
  const base = `https://wa.me/${digits}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}
