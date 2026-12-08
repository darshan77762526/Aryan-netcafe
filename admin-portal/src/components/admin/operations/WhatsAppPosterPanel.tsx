'use client';

import {
  Check,
  Copy,
  Download,
  Megaphone,
  MessageCircle,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { buildWhatsAppUrl } from '@/lib/utils/whatsapp';
import type {
  ExamAlertRow,
  ServiceRow,
  SiteSettingsRow,
} from '@/types/database';

interface WhatsAppPosterPanelProps {
  settings: SiteSettingsRow;
  alerts: ExamAlertRow[];
  services: ServiceRow[];
  onNotify: (type: 'success' | 'error', text: string) => void;
}

type PosterThemeKey = 'sky' | 'emerald' | 'saffron';

const POSTER_THEMES: Record<
  PosterThemeKey,
  { label: string; bgTop: string; bgBottom: string; accent: string }
> = {
  sky: {
    label: 'Cyber Blue',
    bgTop: '#0f172a',
    bgBottom: '#1e3a8a',
    accent: '#38bdf8',
  },
  emerald: {
    label: 'Digital Seva Green',
    bgTop: '#022c22',
    bgBottom: '#065f46',
    accent: '#34d399',
  },
  saffron: {
    label: 'Exam Alert Amber',
    bgTop: '#1c1917',
    bgBottom: '#7c2d12',
    accent: '#fbbf24',
  },
};

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;
  let linesDrawn = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      linesDrawn++;
      if (linesDrawn >= maxLines) return currentY + lineHeight;
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

export function WhatsAppPosterPanel({
  settings,
  alerts,
  services,
  onNotify,
}: WhatsAppPosterPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sourceType, setSourceType] = useState<'alert' | 'service' | 'custom'>(
    alerts.length > 0 ? 'alert' : 'custom'
  );
  const [selectedId, setSelectedId] = useState<string>(alerts[0]?.id ?? '');
  const [themeKey, setThemeKey] = useState<PosterThemeKey>('sky');
  const [format, setFormat] = useState<'square' | 'status'>('square');

  const [badge, setBadge] = useState(
    alerts[0]?.category || 'EXAM ALERT & FORM DESK'
  );
  const [headline, setHeadline] = useState(
    alerts[0]?.title || 'SSC & MPSC Online Form Filling Open!'
  );
  const [subtext, setSubtext] = useState(
    alerts[0]?.details ||
      'Bring Aadhaar, marksheets & photo. Zero-error form submission & instant receipt.'
  );
  const [highlightDate, setHighlightDate] = useState(
    alerts[0]?.last_date ? `Last Date: ${alerts[0].last_date}` : 'Apply Early'
  );
  const [copiedCaption, setCopiedCaption] = useState(false);

  const applyPreset = (type: 'alert' | 'service' | 'custom', id: string) => {
    setSourceType(type);
    setSelectedId(id);

    if (type === 'alert') {
      const alert = alerts.find((a) => a.id === id);
      if (alert) {
        setBadge(alert.category || 'EXAM ALERT');
        setHeadline(alert.title);
        setSubtext(alert.details);
        setHighlightDate(
          alert.last_date ? `Last Date: ${alert.last_date}` : 'Applications Open'
        );
      }
    } else if (type === 'service') {
      const svc = services.find((s) => s.id === id);
      if (svc) {
        setBadge(svc.category || 'DIGITAL SEVA');
        setHeadline(svc.name);
        setSubtext(
          `${svc.description}${svc.required_documents.length ? ` • Docs: ${svc.required_documents.slice(0, 3).join(', ')}` : ''}`
        );
        setHighlightDate(
          `${svc.price_text}${svc.turnaround_time ? ` • ${svc.turnaround_time}` : ''}`
        );
      }
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const width = 1080;
    const height = format === 'status' ? 1350 : 1080;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const theme = POSTER_THEMES[themeKey];
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, theme.bgTop);
    gradient.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // Subtle decorative glow circles
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.arc(width - 120, 140, 220, 0, Math.PI * 2);
    ctx.fill();

    // Top shop header bar
    ctx.fillStyle = theme.accent;
    ctx.font = '700 28px sans-serif';
    ctx.fillText(settings.branding.shop_name.toUpperCase(), 72, 92);

    ctx.fillStyle = 'rgba(226,232,240,0.75)';
    ctx.font = '500 22px sans-serif';
    ctx.fillText(settings.branding.tagline.slice(0, 68), 72, 130);

    // Divider
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(72, 165);
    ctx.lineTo(width - 72, 165);
    ctx.stroke();

    // Category / Badge pill
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.roundRect(72, 215, Math.min(480, ctx.measureText(badge).width + 64), 54, 27);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.font = '700 24px sans-serif';
    ctx.fillText(badge.toUpperCase(), 102, 250);

    // Headline
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 58px sans-serif';
    const nextY = drawWrappedText(ctx, headline, 72, 345, width - 144, 72, 4);

    // Highlight deadline/price pill
    if (highlightDate.trim()) {
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.roundRect(72, nextY + 18, width - 144, 76, 18);
      ctx.fill();

      ctx.fillStyle = theme.accent;
      ctx.font = '700 32px sans-serif';
      ctx.fillText(highlightDate, 102, nextY + 67);
    }

    // Subtext details
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '400 30px sans-serif';
    drawWrappedText(
      ctx,
      subtext,
      72,
      nextY + 150,
      width - 144,
      44,
      format === 'status' ? 7 : 4
    );

    // Bottom contact footer card
    const footerTop = height - 210;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.beginPath();
    ctx.roundRect(56, footerTop, width - 112, 155, 24);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 30px sans-serif';
    ctx.fillText(
      `WhatsApp / Call: ${settings.branding.phone || settings.branding.whatsapp_number}`,
      92,
      footerTop + 56
    );

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '400 24px sans-serif';
    drawWrappedText(
      ctx,
      settings.contact_info.address,
      92,
      footerTop + 98,
      width - 184,
      32,
      2
    );
  }, [
    badge,
    headline,
    subtext,
    highlightDate,
    themeKey,
    format,
    settings.branding.shop_name,
    settings.branding.tagline,
    settings.branding.phone,
    settings.branding.whatsapp_number,
    settings.contact_info.address,
  ]);

  const captionText = useMemo(() => {
    return [
      `*${badge.toUpperCase()}*`,
      `*${headline}*`,
      highlightDate ? `📅 ${highlightDate}` : null,
      subtext ? `\n${subtext}` : null,
      `\n📍 *${settings.branding.shop_name}*`,
      `📞 ${settings.branding.phone || settings.branding.whatsapp_number}`,
      settings.branding.upi_id ? `💳 UPI: ${settings.branding.upi_id}` : null,
      settings.contact_info.address
        ? `🗺️ ${settings.contact_info.address}`
        : null,
    ]
      .filter(Boolean)
      .join('\n');
  }, [badge, headline, highlightDate, subtext, settings]);

  const handleDownloadPoster = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `whatsapp-poster-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    onNotify('success', 'Downloaded WhatsApp PNG poster.');
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(captionText);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 1800);
      onNotify('success', 'WhatsApp broadcast caption copied.');
    } catch {
      onNotify('error', 'Failed to copy caption.');
    }
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-400">
            <Megaphone className="h-3.5 w-3.5" />
            WhatsApp Poster Generator
          </div>
          <h2 className="mt-1 text-lg font-bold text-white">
            1-Click Branded Status Posters &amp; Broadcast Captions
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyCaption}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            {copiedCaption ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            Copy Caption
          </button>
          <button
            type="button"
            onClick={handleDownloadPoster}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
          >
            <Download className="h-3.5 w-3.5" />
            Download PNG Poster
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Controls */}
        <div className="space-y-4 lg:col-span-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Load Content From
              </label>
              <select
                value={sourceType}
                onChange={(e) => {
                  const nextType = e.target.value as
                    | 'alert'
                    | 'service'
                    | 'custom';
                  const firstId =
                    nextType === 'alert'
                      ? alerts[0]?.id ?? ''
                      : nextType === 'service'
                        ? services[0]?.id ?? ''
                        : '';
                  applyPreset(nextType, firstId);
                }}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                <option value="alert">Active Exam Alert</option>
                <option value="service">Shop Service Promo</option>
                <option value="custom">Custom Announcement</option>
              </select>
            </div>

            {sourceType !== 'custom' ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Select Item
                </label>
                <select
                  value={selectedId}
                  onChange={(e) => applyPreset(sourceType, e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  {(sourceType === 'alert' ? alerts : services).map((item) => (
                    <option key={item.id} value={item.id}>
                      {'title' in item ? item.title : item.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Color Theme
              </label>
              <select
                value={themeKey}
                onChange={(e) => setThemeKey(e.target.value as PosterThemeKey)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                {Object.entries(POSTER_THEMES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Poster Format
              </label>
              <select
                value={format}
                onChange={(e) =>
                  setFormat(e.target.value as 'square' | 'status')
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                <option value="square">Square Post (1080×1080)</option>
                <option value="status">WhatsApp Status (1080×1350)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Top Badge
            </label>
            <input
              type="text"
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Headline
            </label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Highlight Pill (Last Date / Offer Price)
            </label>
            <input
              type="text"
              value={highlightDate}
              onChange={(e) => setHighlightDate(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Details / Document Checklist
            </label>
            <textarea
              rows={3}
              value={subtext}
              onChange={(e) => setSubtext(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>

          <a
            href={buildWhatsAppUrl(
              settings.branding.whatsapp_number,
              captionText
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <MessageCircle className="h-4 w-4" />
            Share Text Preview to WhatsApp
          </a>
        </div>

        {/* Live Canvas Preview */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-950 p-4 lg:col-span-6">
          <canvas
            ref={canvasRef}
            className="max-h-[460px] w-auto max-w-full rounded-xl border border-slate-800 shadow-2xl"
          />
        </div>
      </div>
    </section>
  );
}
