'use client';

import { useState } from 'react';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  fallbackSrc?: string;
  className?: string;
  loading?: 'eager' | 'lazy';
}

export function SafeImage({
  src,
  alt,
  fallbackSrc = '/images/defaults/hero-cafe.svg',
  className = '',
  loading = 'lazy',
}: SafeImageProps) {
  const [erroredSrc, setErroredSrc] = useState<string | null>(null);
  const candidate = src?.trim() || fallbackSrc;
  const resolvedSrc = erroredSrc === candidate ? fallbackSrc : candidate;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolvedSrc}
      alt={alt}
      loading={loading}
      className={className}
      onError={() => {
        if (resolvedSrc !== fallbackSrc) {
          setErroredSrc(candidate);
        }
      }}
    />
  );
}
