'use client';

import {
  Bell,
  BellRing,
  CheckCircle2,
  Loader2,
  Send,
  Smartphone,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import {
  detectDeviceLabel,
  getSoundPrefServerSnapshot,
  getSoundPrefSnapshot,
  playCounterChime,
  setSoundPref,
  subscribeSoundPref,
  urlBase64ToUint8Array,
} from '@/lib/utils/soundChime';

interface PushSubscriptionItem {
  id: string;
  endpoint: string;
  device_label: string | null;
  created_at: string;
  last_seen_at: string;
}

interface AlertsDevicesModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function AlertsDevicesModal({
  open,
  onClose,
  onNotify,
}: AlertsDevicesModalProps) {
  const soundEnabled = useSyncExternalStore(
    subscribeSoundPref,
    getSoundPrefSnapshot,
    getSoundPrefServerSnapshot
  );

  const [loadedOnce, setLoadedOnce] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [testingPush, setTestingPush] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [vapidConfigured, setVapidConfigured] = useState(true);
  const [devices, setDevices] = useState<PushSubscriptionItem[]>([]);
  const [deviceLabel, setDeviceLabel] = useState(() => detectDeviceLabel());

  const loadSubscriptions = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/push/subscriptions', {
        cache: 'no-store',
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        configured?: boolean;
        items?: PushSubscriptionItem[];
        error?: string;
      };
      if (typeof data.configured === 'boolean') {
        setVapidConfigured(data.configured);
      }
      if (response.ok && Array.isArray(data.items)) {
        setDevices(data.items);
      }
    } finally {
      setLoadedOnce(true);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch('/api/admin/push/subscriptions', {
          cache: 'no-store',
        });
        const data = (await response.json().catch(() => ({}))) as {
          ok?: boolean;
          configured?: boolean;
          items?: PushSubscriptionItem[];
        };
        if (cancelled) return;
        if (typeof data.configured === 'boolean') {
          setVapidConfigured(data.configured);
        }
        if (response.ok && Array.isArray(data.items)) {
          setDevices(data.items);
        }
      } finally {
        if (!cancelled) setLoadedOnce(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleToggleSound = async () => {
    const next = !soundEnabled;
    setSoundPref(next);
    if (next) {
      await playCounterChime();
      onNotify('success', 'Counter Sound Chime turned ON.');
    } else {
      onNotify('success', 'Counter Sound Chime muted.');
    }
  };

  const handleEnablePush = async () => {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      onNotify(
        'error',
        'Push notifications are not supported by this browser context.'
      );
      return;
    }

    const vapidPublicKey =
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? '';
    if (!vapidPublicKey) {
      onNotify(
        'error',
        'NEXT_PUBLIC_VAPID_PUBLIC_KEY is missing in admin-portal environment variables.'
      );
      return;
    }

    setSubscribing(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        onNotify(
          'error',
          'Notification permission was denied. Enable notifications in browser site settings.'
        );
        return;
      }

      const registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
      });
      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      }

      const res = await fetch('/api/admin/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscription: subscription.toJSON(),
          device_label: deviceLabel.trim() || detectDeviceLabel(),
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok) {
        onNotify('error', payload.error || 'Failed to save push subscription.');
        return;
      }

      onNotify('success', 'Push notifications enabled for this device!');
      await loadSubscriptions();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Unable to register push device.'
      );
    } finally {
      setSubscribing(false);
    }
  };

  const handleSendTestAlert = async () => {
    setTestingPush(true);
    try {
      const res = await fetch('/api/admin/push/test', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        sentCount?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        onNotify('error', data.error || 'Failed to deliver test push alert.');
        return;
      }
      onNotify(
        'success',
        `Test alert sent to ${data.sentCount ?? 1} registered device(s).`
      );
    } finally {
      setTestingPush(false);
    }
  };

  const handleRemoveDevice = async (item: PushSubscriptionItem) => {
    setRemovingId(item.id);
    try {
      const res = await fetch('/api/admin/push/unsubscribe', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id }),
      });
      if (!res.ok) {
        onNotify('error', 'Failed to remove push device.');
        return;
      }
      setDevices((prev) => prev.filter((d) => d.id !== item.id));
      onNotify('success', 'Removed device from push alerts.');
    } finally {
      setRemovingId(null);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl border border-slate-800 bg-slate-900 p-6 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-400">
              <BellRing className="h-3.5 w-3.5" />
              Alerts &amp; Devices (Zero-Firebase VAPID)
            </div>
            <h2 className="mt-1 text-lg font-bold text-white">
              Counter Sound &amp; Push Notifications
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Alerts & Devices modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Counter Sound Chime Toggle */}
        <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-950/80 p-4">
          <div className="flex items-center gap-3">
            <div
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${
                soundEnabled
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-5 w-5" />
              ) : (
                <VolumeX className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="text-sm font-bold text-white">
                Counter Sound Chime: {soundEnabled ? 'ON' : 'OFF'}
              </div>
              <p className="text-xs text-slate-400">
                Plays a chime in open admin tabs when new orders arrive.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleSound}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              soundEnabled
                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                : 'border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            {soundEnabled ? 'Turn OFF' : 'Turn ON'}
          </button>
        </div>

        {/* Push Subscription Setup */}
        <div className="mt-4 space-y-3 rounded-2xl border border-slate-800 bg-slate-950/80 p-4">
          {!vapidConfigured ? (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
              VAPID keys are not set on the server yet. Run{' '}
              <code>npx web-push generate-vapid-keys</code> and add{' '}
              <code>NEXT_PUBLIC_VAPID_PUBLIC_KEY</code> +{' '}
              <code>VAPID_PRIVATE_KEY</code>.
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Device Label
            </label>
            <input
              type="text"
              value={deviceLabel}
              onChange={(e) => setDeviceLabel(e.target.value)}
              maxLength={80}
              placeholder="e.g. Shop Counter PC or Owner Phone"
              className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleEnablePush}
              disabled={subscribing}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-sky-500 disabled:opacity-50"
            >
              {subscribing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Bell className="h-3.5 w-3.5" />
              )}
              Enable Push Notifications
            </button>

            <button
              type="button"
              onClick={handleSendTestAlert}
              disabled={testingPush || devices.length === 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50"
            >
              {testingPush ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5 text-emerald-400" />
              )}
              Send Test Alert
            </button>
          </div>

          <p className="text-[11px] text-slate-400">
            On iPhone/iPad, tap Share -&gt; Add to Home Screen first to enable background push.
          </p>
        </div>

        {/* Registered Devices List */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Connected Devices ({devices.length})</span>
            {!loadedOnce ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
            ) : null}
          </div>

          {devices.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
              No devices subscribed yet. Click &quot;Enable Push Notifications&quot; above.
            </div>
          ) : (
            <ul className="max-h-44 space-y-2 overflow-y-auto pr-1">
              {devices.map((item) => {
                let host = 'Push Endpoint';
                try {
                  host = new URL(item.endpoint).hostname;
                } catch {
                  // Ignore parse error
                }
                return (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Smartphone className="h-4 w-4 shrink-0 text-emerald-400" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-semibold text-white">
                          <span className="truncate">
                            {item.device_label || 'Admin Browser'}
                          </span>
                          <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />
                        </div>
                        <div className="truncate text-[10px] text-slate-400">
                          {host} • Seen{' '}
                          {new Date(item.last_seen_at).toLocaleDateString()}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveDevice(item)}
                      disabled={removingId === item.id}
                      aria-label={`Remove ${item.device_label || 'device'}`}
                      className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15 disabled:opacity-50"
                    >
                      {removingId === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
