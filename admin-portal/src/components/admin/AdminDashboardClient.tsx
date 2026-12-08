'use client';

import {
  AlertTriangle,
  Bell,
  BellRing,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Database as DatabaseIcon,
  ExternalLink,
  IndianRupee,
  Layers,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  MessageCircle,
  PackageCheck,
  Palette,
  Printer,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { getPublicSiteBaseUrl } from '@/lib/env';
import { AlertsDevicesModal } from '@/components/admin/operations/AlertsDevicesModal';
import {
  getSoundPrefServerSnapshot,
  getSoundPrefSnapshot,
  playCounterChime,
  subscribeSoundPref,
} from '@/lib/utils/soundChime';
import { AlertsManager } from '@/components/admin/cms/AlertsManager';
import { BrandHeroEditor } from '@/components/admin/cms/BrandHeroEditor';
import { ContactTimingsEditor } from '@/components/admin/cms/ContactTimingsEditor';
import { FeaturesManager } from '@/components/admin/cms/FeaturesManager';
import { GalleryManager } from '@/components/admin/cms/GalleryManager';
import { OwnersTrustManager } from '@/components/admin/cms/OwnersTrustManager';
import { QuickControlsLayoutEditor } from '@/components/admin/cms/QuickControlsLayoutEditor';
import { ServicesManager } from '@/components/admin/cms/ServicesManager';
import { FormViewerPanel } from '@/components/admin/operations/FormViewerPanel';
import { LedgerPanel } from '@/components/admin/operations/LedgerPanel';
import { OrderStatusPanel } from '@/components/admin/operations/OrderStatusPanel';
import { PrintDropQueuePanel } from '@/components/admin/operations/PrintDropQueuePanel';
import { WhatsAppIntegration } from '@/components/admin/operations/WhatsAppIntegration';
import { WhatsAppPosterPanel } from '@/components/admin/operations/WhatsAppPosterPanel';
import { triggerLandingPageRevalidation } from '@/lib/revalidate';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import {
  fetchDailyOrders,
  fetchLedgerEntries,
} from '@/lib/supabase/operations';
import { fetchLandingPageData } from '@/lib/supabase/queries';
import { seedDatabaseFromConfig } from '@/lib/supabase/seed';
import type {
  ExamAlertRow,
  LandingPageData,
  OwnerRow,
  ServiceRow,
  ShopGalleryRow,
  SiteSettingsRow,
} from '@/types/database';
import type { LedgerEntryRow, ServiceOrderRow } from '@/types/operations';

type AdminTabId =
  | 'ops-print-drop'
  | 'ops-forms'
  | 'ops-orders'
  | 'ops-ledger'
  | 'ops-poster'
  | 'ops-whatsapp'
  | 'cms-quick-layout'
  | 'cms-brand-hero'
  | 'cms-services'
  | 'cms-alerts'
  | 'cms-features'
  | 'cms-gallery'
  | 'cms-owners-trust'
  | 'cms-contact-timings';

interface TableEmptyCounts {
  site_settings: number;
  exam_alerts: number;
  services: number;
  shop_gallery: number;
  owners: number;
}

interface AdminDashboardClientProps {
  initialData: LandingPageData;
  emptyState: {
    configured: boolean;
    isCompletelyEmpty: boolean;
    counts: TableEmptyCounts;
  };
  adminEmail: string | null;
  initialQueryTab?: string | null;
}

function resolveInitialAdminTab(queryTab?: string | null): AdminTabId {
  if (queryTab === 'queue') return 'ops-print-drop';
  if (queryTab === 'ledger') return 'ops-ledger';
  if (queryTab === 'forms') return 'ops-forms';
  if (queryTab === 'orders') return 'ops-orders';
  return 'cms-quick-layout';
}

interface SidebarItem {
  id: AdminTabId;
  label: string;
  icon: ReactNode;
  badge?: string | number;
}

export function AdminDashboardClient({
  initialData,
  emptyState,
  adminEmail,
  initialQueryTab,
}: AdminDashboardClientProps) {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<AdminTabId>(() =>
    resolveInitialAdminTab(initialQueryTab)
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [alertsModalOpen, setAlertsModalOpen] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const soundEnabled = useSyncExternalStore(
    subscribeSoundPref,
    getSoundPrefSnapshot,
    getSoundPrefServerSnapshot
  );
  const soundEnabledRef = useRef(soundEnabled);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  // CMS live state
  const [settings, setSettings] = useState<SiteSettingsRow>(
    initialData.settings
  );
  const [alerts, setAlerts] = useState<ExamAlertRow[]>(initialData.examAlerts);
  const [services, setServices] = useState<ServiceRow[]>(initialData.services);
  const [gallery, setGallery] = useState<ShopGalleryRow[]>(initialData.gallery);
  const [owners, setOwners] = useState<OwnerRow[]>(initialData.owners);

  // Operational state
  const [orders, setOrders] = useState<ServiceOrderRow[]>([]);
  const [ordersSource, setOrdersSource] = useState<'supabase' | 'demo'>('demo');
  const [ordersSchemaMissing, setOrdersSchemaMissing] = useState(false);

  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntryRow[]>([]);
  const [ledgerSchemaMissing, setLedgerSchemaMissing] = useState(false);

  const [counts, setCounts] = useState<TableEmptyCounts>(emptyState.counts);
  const [settingsVersion, setSettingsVersion] = useState(0);
  const [seeding, setSeeding] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const activeSaveHandlerRef = useRef<(() => Promise<void>) | null>(null);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const registerSaveHandler = useCallback(
    (handler: (() => Promise<void>) | null) => {
      activeSaveHandlerRef.current = handler;
    },
    []
  );

  const refreshOperationsData = useCallback(async () => {
    const [ordersRes, ledgerRes] = await Promise.all([
      fetchDailyOrders(),
      fetchLedgerEntries(),
    ]);
    setOrders(ordersRes.items);
    setOrdersSource(ordersRes.source);
    setOrdersSchemaMissing(ordersRes.schemaMissing);
    setLedgerEntries(ledgerRes.items);
    setLedgerSchemaMissing(ledgerRes.schemaMissing);
  }, []);

  // Live Supabase Realtime listener on service_orders INSERT events
  useEffect(() => {
    if (!emptyState.configured) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const baseTitle = document.title;
    let titleResetTimer: ReturnType<typeof setTimeout> | null = null;

    const restoreTitle = () => {
      document.title = baseTitle;
      if (titleResetTimer) {
        clearTimeout(titleResetTimer);
        titleResetTimer = null;
      }
    };

    window.addEventListener('focus', restoreTitle);

    const channel = supabase
      .channel('admin-service-orders-inserts')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'service_orders',
        },
        (payload) => {
          const inserted = payload.new as Partial<ServiceOrderRow> | null;
          const token = inserted?.tracking_code || 'New Job';
          const customer = inserted?.customer_name || 'Customer';
          const typeLabel = (inserted?.order_type || 'order').toUpperCase();

          void refreshOperationsData();
          showToast(
            'success',
            `New ${typeLabel} order (${token}) from ${customer}!`
          );

          document.title = `(1) New Order! — ${baseTitle}`;
          if (titleResetTimer) clearTimeout(titleResetTimer);
          titleResetTimer = setTimeout(restoreTitle, 12000);

          if (soundEnabledRef.current) {
            void playCounterChime();
          }
        }
      )
      .subscribe();

    return () => {
      window.removeEventListener('focus', restoreTitle);
      restoreTitle();
      void supabase.removeChannel(channel);
    };
  }, [emptyState.configured, refreshOperationsData, showToast]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [ordersRes, ledgerRes] = await Promise.all([
        fetchDailyOrders(),
        fetchLedgerEntries(),
      ]);
      if (cancelled) return;
      setOrders(ordersRes.items);
      setOrdersSource(ordersRes.source);
      setOrdersSchemaMissing(ordersRes.schemaMissing);
      setLedgerEntries(ledgerRes.items);
      setLedgerSchemaMissing(ledgerRes.schemaMissing);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const handleSelectTab = (nextTab: AdminTabId) => {
    if (nextTab === activeTab) {
      setMobileNavOpen(false);
      return;
    }
    if (
      hasUnsavedChanges &&
      !window.confirm(
        'You have unsaved changes in this editor. Switch tabs without saving?'
      )
    ) {
      return;
    }
    setHasUnsavedChanges(false);
    setActiveTab(nextTab);
    setMobileNavOpen(false);
  };

  const handleSeedDemoData = async () => {
    setSeeding(true);
    setToast(null);
    try {
      const client = getSupabaseBrowserClient();
      const result = await seedDatabaseFromConfig({ client });
      const fresh = await fetchLandingPageData({
        includeInactive: true,
        client,
      });

      setSettings(fresh.settings);
      setSettingsVersion((v) => v + 1);
      setAlerts(fresh.examAlerts);
      setServices(fresh.services);
      setGallery(fresh.gallery);
      setOwners(fresh.owners);

      setCounts({
        site_settings: 1,
        exam_alerts: fresh.examAlerts.length,
        services: fresh.services.length,
        shop_gallery: fresh.gallery.length,
        owners: fresh.owners.length,
      });

      await triggerLandingPageRevalidation();
      showToast(
        'success',
        result.seededTables.length > 0
          ? `Seeded: ${result.seededTables.join(', ')} and revalidated /.`
          : 'All tables already contain data. Cache revalidated.'
      );
      router.refresh();
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Failed to seed default demo data.'
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveAndPublish = async () => {
    setPublishing(true);
    try {
      if (activeSaveHandlerRef.current) {
        await activeSaveHandlerRef.current();
      } else {
        await triggerLandingPageRevalidation();
        showToast(
          'success',
          'Live site cache revalidated via /api/revalidate.'
        );
      }
      router.refresh();
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Save & Publish failed.'
      );
    } finally {
      setPublishing(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push('/login');
    router.refresh();
  };

  const pendingPrintDropCount = orders.filter(
    (o) =>
      (o.order_type === 'print' || o.order_type === 'drop') &&
      o.status !== 'completed' &&
      o.status !== 'cancelled'
  ).length;

  const dailyOpsItems: SidebarItem[] = [
    {
      id: 'ops-print-drop',
      label: 'Print & Quick-Drop Queue',
      icon: <Printer className="h-4 w-4" />,
      badge: pendingPrintDropCount > 0 ? pendingPrintDropCount : undefined,
    },
    {
      id: 'ops-forms',
      label: 'Self-Service Form Viewer',
      icon: <ClipboardCheck className="h-4 w-4" />,
    },
    {
      id: 'ops-orders',
      label: 'Order Status Manager',
      icon: <PackageCheck className="h-4 w-4" />,
    },
    {
      id: 'ops-ledger',
      label: 'Cash vs. UPI Ledger',
      icon: <IndianRupee className="h-4 w-4" />,
    },
    {
      id: 'ops-poster',
      label: 'WhatsApp Poster Generator',
      icon: <Megaphone className="h-4 w-4" />,
    },
    {
      id: 'ops-whatsapp',
      label: 'WhatsApp Automation',
      icon: <MessageCircle className="h-4 w-4" />,
    },
  ];

  const cmsItems: SidebarItem[] = [
    {
      id: 'cms-quick-layout',
      label: 'Quick Controls & Layout',
      icon: <SlidersHorizontal className="h-4 w-4" />,
    },
    {
      id: 'cms-brand-hero',
      label: 'Brand & Hero Editor',
      icon: <Palette className="h-4 w-4" />,
    },
    {
      id: 'cms-services',
      label: 'Services & Rates',
      icon: <Layers className="h-4 w-4" />,
      badge: services.length,
    },
    {
      id: 'cms-alerts',
      label: 'Exam Alerts Ticker',
      icon: <BellRing className="h-4 w-4" />,
      badge: alerts.filter((a) => a.is_active).length,
    },
    {
      id: 'cms-features',
      label: 'Smart Features',
      icon: <Sparkles className="h-4 w-4" />,
    },
    {
      id: 'cms-gallery',
      label: 'Shop Photo Gallery',
      icon: <Camera className="h-4 w-4" />,
      badge: gallery.length,
    },
    {
      id: 'cms-owners-trust',
      label: 'Owners & Trust Badges',
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: 'cms-contact-timings',
      label: 'Contact, Map & Timings',
      icon: <MapPin className="h-4 w-4" />,
    },
  ];

  const hasAnyEmptyTable = Object.values(counts).some((c) => c === 0);

  const renderSidebarGroup = (title: string, items: SidebarItem[]) => (
    <div>
      <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
        {title}
      </div>
      <div className="space-y-1">
        {items.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                active
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                {item.icon}
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined ? (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900/90 backdrop-blur-md">
        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin sidebar"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-950 text-slate-200 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              <ShieldCheck className="h-5 w-5" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-bold text-white sm:text-base">
                  {settings.branding.shop_name}
                </h1>
                <span
                  className={`hidden rounded-full px-2 py-0.5 text-[10px] font-bold uppercase sm:inline-block ${
                    settings.live_status.status === 'open'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : settings.live_status.status === 'busy'
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {settings.live_status.status}
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-400">
                {adminEmail
                  ? `Admin: ${adminEmail}`
                  : 'Fallback Demo Mode (Configure .env.local for Supabase persistence)'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasAnyEmptyTable && emptyState.configured ? (
              <button
                type="button"
                onClick={handleSeedDemoData}
                disabled={seeding}
                className="hidden items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50 sm:inline-flex"
              >
                {seeding ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <DatabaseIcon className="h-3.5 w-3.5" />
                )}
                Seed Demo Data
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setAlertsModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
            >
              <Bell
                className={`h-3.5 w-3.5 ${
                  soundEnabled ? 'text-emerald-400' : 'text-sky-400'
                }`}
              />
              <span className="hidden sm:inline">Alerts &amp; Devices</span>
              <span className="sm:hidden">Alerts</span>
            </button>

            <a
              href={getPublicSiteBaseUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
            >
              <ExternalLink className="h-3.5 w-3.5 text-sky-400" />
              <span className="hidden xs:inline sm:inline">Preview Live Site</span>
              <span className="sm:hidden">Preview</span>
            </a>

            <button
              type="button"
              onClick={handleSaveAndPublish}
              disabled={publishing}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition disabled:opacity-60 ${
                hasUnsavedChanges
                  ? 'bg-emerald-600 ring-2 ring-emerald-400/50 hover:bg-emerald-500'
                  : 'bg-sky-600 hover:bg-sky-500'
              }`}
            >
              {publishing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">Save &amp; Publish Changes</span>
              <span className="sm:hidden">Publish</span>
              {hasUnsavedChanges ? (
                <span className="h-2 w-2 rounded-full bg-amber-300" />
              ) : null}
            </button>

            {emptyState.configured ? (
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Sign out"
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600/20 px-2.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-600/30 sm:px-3"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Sign Out</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Mobile Quick-Jump Bar for 1-Handed Phone Admin Actions */}
        <div className="flex items-center gap-2 overflow-x-auto border-t border-slate-800/80 bg-slate-950/70 px-4 py-2 lg:hidden">
          {(
            [
              ['cms-quick-layout', 'Shop Status'],
              ['cms-alerts', 'Exam Alerts'],
              ['cms-gallery', 'Upload Photo'],
              ['cms-services', 'Services'],
              ['ops-print-drop', 'Print Queue'],
              ['ops-ledger', 'Cash / UPI'],
            ] as const
          ).map(([tabId, shortLabel]) => {
            const active = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => handleSelectTab(tabId)}
                className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'bg-sky-600 text-white'
                    : 'border border-slate-800 bg-slate-900 text-slate-300'
                }`}
              >
                {shortLabel}
              </button>
            );
          })}
        </div>
      </header>

      <div className="mx-auto flex max-w-[1440px]">
        {/* Desktop Sidebar */}
        <aside className="hidden w-72 shrink-0 border-r border-slate-800 bg-slate-900/40 p-4 lg:block">
          <div className="sticky top-20 space-y-6">
            {renderSidebarGroup('Daily Operations', dailyOpsItems)}
            {renderSidebarGroup('Landing Page Controller (CMS)', cmsItems)}
          </div>
        </aside>

        {/* Mobile Drawer Sidebar */}
        {mobileNavOpen ? (
          <div
            className="fixed inset-0 z-50 flex bg-slate-950/80 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileNavOpen(false)}
          >
            <aside
              className="h-full w-72 overflow-y-auto border-r border-slate-800 bg-slate-900 p-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-white">
                  <LayoutDashboard className="h-4 w-4 text-sky-400" />
                  Admin Menu
                </span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-6">
                {renderSidebarGroup('Daily Operations', dailyOpsItems)}
                {renderSidebarGroup('Landing Page Controller (CMS)', cmsItems)}
              </div>
            </aside>
          </div>
        ) : null}

        {/* Main Workspace */}
        <main className="min-w-0 flex-1 space-y-5 p-4 sm:p-6">
          {!emptyState.configured ? (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-200">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <span className="font-bold text-amber-100">
                    Supabase Not Configured Yet:
                  </span>{' '}
                  Add <code>NEXT_PUBLIC_SUPABASE_URL</code> &amp;{' '}
                  <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in{' '}
                  <code>.env.local</code> and run{' '}
                  <code>supabase/schema.sql</code> +{' '}
                  <code>supabase/operations_schema.sql</code> to persist changes
                  to Postgres &amp; Storage.
                </div>
              </div>
            </div>
          ) : null}

          {hasAnyEmptyTable ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4">
              <div>
                <h2 className="text-sm font-bold text-white">
                  Initial Setup: Seed Default Demo Data
                </h2>
                <p className="text-xs text-slate-300">
                  Some tables are empty and currently falling back to{' '}
                  <code>src/data/shopConfig.ts</code>. Click to seed empty
                  Postgres tables in one click.
                </p>
              </div>
              <button
                type="button"
                disabled={!emptyState.configured || seeding}
                onClick={handleSeedDemoData}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
              >
                {seeding ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                Seed Default Demo Data
              </button>
            </div>
          ) : null}

          {toast ? (
            <div
              role="status"
              aria-live="polite"
              className={`fixed bottom-4 left-4 right-4 z-50 flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-xs font-medium shadow-2xl backdrop-blur-md sm:left-auto sm:right-6 sm:w-full sm:max-w-md ${
                toast.type === 'success'
                  ? 'border-emerald-500/40 bg-slate-900/95 text-emerald-200'
                  : 'border-rose-500/40 bg-slate-900/95 text-rose-200'
              }`}
            >
              <span className="flex items-center gap-2">
                {toast.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                )}
                {toast.text}
              </span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Close notification"
                className="rounded p-1 opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          {/* Active Tab Content */}
          {activeTab === 'ops-print-drop' ? (
            <PrintDropQueuePanel
              orders={orders}
              shopName={settings.branding.shop_name}
              schemaMissing={ordersSchemaMissing}
              source={ordersSource}
              onOrdersChange={setOrders}
              onRefresh={refreshOperationsData}
              onNotify={showToast}
            />
          ) : null}

          {activeTab === 'ops-forms' ? (
            <FormViewerPanel orders={orders} onNotify={showToast} />
          ) : null}

          {activeTab === 'ops-orders' ? (
            <OrderStatusPanel
              orders={orders}
              shopName={settings.branding.shop_name}
              onOrdersChange={setOrders}
              onNotify={showToast}
            />
          ) : null}

          {activeTab === 'ops-ledger' ? (
            <LedgerPanel
              entries={ledgerEntries}
              schemaMissing={ledgerSchemaMissing}
              onEntriesChange={setLedgerEntries}
              onNotify={showToast}
            />
          ) : null}

          {activeTab === 'ops-poster' ? (
            <WhatsAppPosterPanel
              settings={settings}
              alerts={alerts}
              services={services}
              onNotify={showToast}
            />
          ) : null}

          {activeTab === 'ops-whatsapp' ? (
            <WhatsAppIntegration onNotify={showToast} />
          ) : null}

          {activeTab === 'cms-quick-layout' ? (
            <QuickControlsLayoutEditor
              key={`quick-${settingsVersion}`}
              settings={settings}
              supabaseConfigured={emptyState.configured}
              onSaved={(updated) => {
                setSettings(updated);
                setCounts((prev) => ({ ...prev, site_settings: 1 }));
              }}
              onNotify={showToast}
              onDirtyChange={setHasUnsavedChanges}
              onRegisterSaveHandler={registerSaveHandler}
            />
          ) : null}

          {activeTab === 'cms-brand-hero' ? (
            <BrandHeroEditor
              key={`brand-${settingsVersion}`}
              settings={settings}
              supabaseConfigured={emptyState.configured}
              onSaved={(updated) => {
                setSettings(updated);
                setCounts((prev) => ({ ...prev, site_settings: 1 }));
              }}
              onNotify={showToast}
              onDirtyChange={setHasUnsavedChanges}
              onRegisterSaveHandler={registerSaveHandler}
            />
          ) : null}

          {activeTab === 'cms-services' ? (
            <ServicesManager
              services={services}
              supabaseConfigured={emptyState.configured}
              onChange={(next) => {
                setServices(next);
                setCounts((prev) => ({ ...prev, services: next.length }));
              }}
              onNotify={showToast}
              onRegisterSaveHandler={registerSaveHandler}
            />
          ) : null}

          {activeTab === 'cms-alerts' ? (
            <AlertsManager
              alerts={alerts}
              supabaseConfigured={emptyState.configured}
              onChange={(next) => {
                setAlerts(next);
                setCounts((prev) => ({ ...prev, exam_alerts: next.length }));
              }}
              onNotify={showToast}
              onRegisterSaveHandler={registerSaveHandler}
            />
          ) : null}

          {activeTab === 'cms-features' ? (
            <FeaturesManager
              key={`features-${settingsVersion}`}
              settings={settings}
              supabaseConfigured={emptyState.configured}
              onSaved={setSettings}
              onNotify={showToast}
              onDirtyChange={setHasUnsavedChanges}
              onRegisterSaveHandler={registerSaveHandler}
            />
          ) : null}

          {activeTab === 'cms-gallery' ? (
            <GalleryManager
              gallery={gallery}
              supabaseConfigured={emptyState.configured}
              onChange={(next) => {
                setGallery(next);
                setCounts((prev) => ({ ...prev, shop_gallery: next.length }));
              }}
              onNotify={showToast}
              onDirtyChange={setHasUnsavedChanges}
              onRegisterSaveHandler={registerSaveHandler}
            />
          ) : null}

          {activeTab === 'cms-owners-trust' ? (
            <OwnersTrustManager
              key={`owners-${settingsVersion}`}
              owners={owners}
              settings={settings}
              supabaseConfigured={emptyState.configured}
              onOwnersChange={(next) => {
                setOwners(next);
                setCounts((prev) => ({ ...prev, owners: next.length }));
              }}
              onSettingsSaved={setSettings}
              onNotify={showToast}
              onRegisterSaveHandler={registerSaveHandler}
            />
          ) : null}

          {activeTab === 'cms-contact-timings' ? (
            <ContactTimingsEditor
              key={`contact-${settingsVersion}`}
              settings={settings}
              supabaseConfigured={emptyState.configured}
              onSaved={setSettings}
              onNotify={showToast}
              onDirtyChange={setHasUnsavedChanges}
              onRegisterSaveHandler={registerSaveHandler}
            />
          ) : null}
        </main>
      </div>

      <AlertsDevicesModal
        open={alertsModalOpen}
        onClose={() => setAlertsModalOpen(false)}
        onNotify={showToast}
      />
    </div>
  );
}
