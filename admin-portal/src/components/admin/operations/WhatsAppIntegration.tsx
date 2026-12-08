'use client';

import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogOut,
  MessageCircle,
  QrCode,
  RefreshCw,
  Send,
  Smartphone,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';

interface WhatsAppUserInfo {
  id?: string;
  name?: string;
}

interface WhatsAppIntegrationProps {
  onNotify?: (type: 'success' | 'error', text: string) => void;
}

export function WhatsAppIntegration({ onNotify }: WhatsAppIntegrationProps) {
  const [connected, setConnected] = useState(false);
  const [user, setUser] = useState<WhatsAppUserInfo | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [disconnecting, setDisconnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [testPhone, setTestPhone] = useState('');
  const [testMessage, setTestMessage] = useState(
    'Hello! Your NetCafe WhatsApp Automation is now connected and live.'
  );
  const [sendingTest, setSendingTest] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/whatsapp/qr', {
        method: 'GET',
        cache: 'no-store',
      });
      const data = (await response.json().catch(() => ({}))) as {
        connected?: boolean;
        user?: WhatsAppUserInfo | null;
        qr?: string | null;
        error?: string;
      };

      if (!response.ok) {
        setConnected(false);
        setUser(null);
        setQr(null);
        setError(data.error || `Service responded with ${response.status}`);
      } else {
        setError(null);
        setConnected(Boolean(data.connected));
        setUser(data.user ?? null);
        setQr(data.qr ?? null);
      }
    } catch (err) {
      setConnected(false);
      setError(
        err instanceof Error ? err.message : 'Unable to reach WhatsApp service.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        const response = await fetch('/api/admin/whatsapp/qr', {
          method: 'GET',
          cache: 'no-store',
        });
        const data = (await response.json().catch(() => ({}))) as {
          connected?: boolean;
          user?: WhatsAppUserInfo | null;
          qr?: string | null;
          error?: string;
        };
        if (cancelled) return;
        if (!response.ok) {
          setConnected(false);
          setUser(null);
          setQr(null);
          setError(data.error || `Service responded with ${response.status}`);
        } else {
          setError(null);
          setConnected(Boolean(data.connected));
          setUser(data.user ?? null);
          setQr(data.qr ?? null);
        }
      } catch (err) {
        if (cancelled) return;
        setConnected(false);
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to reach WhatsApp service.'
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void poll();
    const interval = setInterval(() => {
      void poll();
    }, 5000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  const handleDisconnect = async () => {
    setDisconnecting(true);
    setError(null);
    try {
      const response = await fetch('/api/admin/whatsapp/logout', {
        method: 'POST',
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error || 'Disconnect failed.');
      }
      setConnected(false);
      setUser(null);
      setQr(null);
      onNotify?.('success', 'WhatsApp device disconnected cleanly.');
      await fetchStatus();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to disconnect WhatsApp.';
      setError(msg);
      onNotify?.('error', msg);
    } finally {
      setDisconnecting(false);
    }
  };

  const handleSendTest = async (e: FormEvent) => {
    e.preventDefault();
    if (!testPhone.trim() || !testMessage.trim()) return;
    setSendingTest(true);
    try {
      const response = await fetch('/api/admin/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: testPhone.trim(),
          text: testMessage.trim(),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!response.ok || !data.ok) {
        throw new Error(data.error || 'Failed to send test message.');
      }
      onNotify?.('success', `WhatsApp test message queued for ${testPhone}.`);
      setTestPhone('');
    } catch (err) {
      onNotify?.(
        'error',
        err instanceof Error ? err.message : 'Test dispatch failed.'
      );
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-400">
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp Automation
          </div>
          <h2 className="mt-1 text-lg font-bold text-white">
            Multi-Tenant WhatsApp Gateway (Baileys)
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Link your shop&apos;s WhatsApp number to automatically send Ready &amp; Document Missing updates from the queue.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void fetchStatus();
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Status
        </button>
      </div>

      {error ? (
        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <div className="font-bold text-amber-100">
              WhatsApp Microservice Offline or Unconfigured
            </div>
            <p className="mt-1 opacity-90">{error}</p>
            <p className="mt-1 text-[11px] text-amber-200/80">
              Ensure <code>whatsapp-service/</code> is running with{' '}
              <code>DATABASE_URL</code> + <code>WHATSAPP_INTERNAL_SECRET</code>,
              and set <code>WHATSAPP_SERVICE_URL</code> in Next.js{' '}
              <code>.env.local</code>. Meanwhile, order updates gracefully fall
              back to <code>wa.me</code> links.
            </p>
          </div>
        </div>
      ) : null}

      <div className="mt-6">
        {loading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-950/70 py-14 text-sm text-slate-300">
            <Loader2 className="h-8 w-8 animate-spin text-sky-400" />
            <p className="mt-3 font-medium">Checking WhatsApp connection...</p>
          </div>
        ) : connected ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5">
              <div className="flex items-center gap-3.5">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <span className="inline-flex items-center rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold uppercase text-emerald-300">
                    Connected &amp; Active
                  </span>
                  <h3 className="mt-1 text-base font-bold text-white">
                    {user?.name || 'Shop WhatsApp Linked'}
                  </h3>
                  {user?.id ? (
                    <code className="text-xs text-emerald-200/80">
                      {user.id}
                    </code>
                  ) : null}
                </div>
              </div>

              <button
                type="button"
                disabled={disconnecting}
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600/20 px-4 py-2.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-600/30 disabled:opacity-50"
              >
                {disconnecting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogOut className="h-4 w-4" />
                )}
                Disconnect
              </button>
            </div>

            {/* Test Message Box */}
            <form
              onSubmit={handleSendTest}
              className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-5"
            >
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Send Quick Test Message
              </h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="tel"
                  required
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  placeholder="10-digit WhatsApp number"
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  required
                  value={testMessage}
                  onChange={(e) => setTestMessage(e.target.value)}
                  placeholder="Test message..."
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white sm:col-span-2"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={sendingTest}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {sendingTest ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Send Test Message
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="grid items-center gap-6 rounded-2xl border border-slate-800 bg-slate-950/70 p-6 md:grid-cols-2">
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-900 p-6">
              {qr ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qr}
                  alt="Scan WhatsApp Link QR Code"
                  className="h-56 w-56 rounded-xl bg-white p-2"
                />
              ) : (
                <div className="flex h-56 w-56 flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 text-center text-xs text-slate-400">
                  {error ? (
                    <QrCode className="mb-2 h-8 w-8 text-slate-600" />
                  ) : (
                    <Loader2 className="mb-2 h-7 w-7 animate-spin text-sky-400" />
                  )}
                  <span>
                    {error
                      ? 'Start whatsapp-service to generate QR'
                      : 'Generating QR code...'}
                  </span>
                </div>
              )}
              <span className="mt-3 text-[11px] text-slate-400">
                Auto-refreshes every 5 seconds
              </span>
            </div>

            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-white">
                <Smartphone className="h-4 w-4 text-sky-400" />
                Connect Your Shop WhatsApp in 3 Steps
              </div>
              <ol className="space-y-3 text-xs text-slate-300">
                <li className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                  <strong className="text-sky-300">1.</strong> Open WhatsApp on
                  your phone
                </li>
                <li className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                  <strong className="text-sky-300">2.</strong> Tap{' '}
                  <strong>Linked Devices</strong> → <strong>Link a Device</strong>
                </li>
                <li className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                  <strong className="text-sky-300">3.</strong> Scan this QR code
                  to link automatically
                </li>
              </ol>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
