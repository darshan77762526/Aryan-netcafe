'use client';

import {
  Award,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AssetUploadField } from '@/components/admin/shared/AssetUploadField';
import { ConfirmDeleteButton } from '@/components/admin/shared/ConfirmDeleteButton';
import { TagListBuilder } from '@/components/admin/shared/TagListBuilder';
import { SafeImage } from '@/components/common/SafeImage';
import { triggerLandingPageRevalidation } from '@/lib/revalidate';
import {
  deleteOwner,
  saveOwner,
  saveSiteSettings,
} from '@/lib/supabase/mutations';
import type {
  CertificationBadgeItem,
  OwnerInput,
  OwnerRow,
  SiteSettingsRow,
  TrustStatItem,
} from '@/types/database';

interface OwnersTrustManagerProps {
  owners: OwnerRow[];
  settings: SiteSettingsRow;
  supabaseConfigured: boolean;
  onOwnersChange: (next: OwnerRow[]) => void;
  onSettingsSaved: (updated: SiteSettingsRow) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onRegisterSaveHandler?: (handler: (() => Promise<void>) | null) => void;
}

const EMPTY_OWNER_DRAFT: OwnerInput = {
  name: '',
  role: 'Co-Founder & Operator',
  photo_url: '',
  bio: '',
  experience_years: 3,
  specialties: ['Govt Exam Forms'],
  phone: '',
  whatsapp: '',
  sort_order: 1,
  is_active: true,
};

export function OwnersTrustManager({
  owners,
  settings,
  supabaseConfigured,
  onOwnersChange,
  onSettingsSaved,
  onNotify,
  onRegisterSaveHandler,
}: OwnersTrustManagerProps) {
  const [editingOwner, setEditingOwner] = useState<OwnerInput | null>(null);
  const [savingOwner, setSavingOwner] = useState(false);

  const [stats, setStats] = useState<TrustStatItem[]>(
    settings.trust_stats.stats
  );
  const [certifications, setCertifications] = useState<
    CertificationBadgeItem[]
  >(settings.trust_stats.certifications);
  const [savingTrust, setSavingTrust] = useState(false);

  const handleSaveOwner = async () => {
    if (!editingOwner) return;
    if (!supabaseConfigured) {
      onNotify('error', 'Configure Supabase in .env.local before saving.');
      return;
    }
    if (!editingOwner.name.trim()) {
      onNotify('error', 'Owner name is required.');
      return;
    }

    setSavingOwner(true);
    try {
      const saved = await saveOwner({
        ...editingOwner,
        name: editingOwner.name.trim(),
        experience_years: Number(editingOwner.experience_years) || 0,
        specialties: editingOwner.specialties
          .map((s) => s.trim())
          .filter(Boolean),
      });

      const isUpdate =
        editingOwner.id &&
        !editingOwner.id.startsWith('fallback-') &&
        owners.some((o) => o.id === editingOwner.id);

      const nextList = isUpdate
        ? owners.map((o) => (o.id === saved.id ? saved : o))
        : [...owners.filter((o) => o.id !== editingOwner.id), saved];

      onOwnersChange(nextList);
      await triggerLandingPageRevalidation();
      setEditingOwner(null);
      onNotify('success', `Saved team profile for ${saved.name}.`);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to save owner.'
      );
    } finally {
      setSavingOwner(false);
    }
  };

  const handleDeleteOwner = async (owner: OwnerRow) => {
    try {
      await deleteOwner(owner.id, owner.photo_url);
      onOwnersChange(owners.filter((o) => o.id !== owner.id));
      await triggerLandingPageRevalidation();
      onNotify('success', 'Owner profile & portrait deleted.');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to delete owner.'
      );
    }
  };

  const handleSaveTrust = async () => {
    if (!supabaseConfigured) {
      onNotify('error', 'Configure Supabase in .env.local before saving.');
      return;
    }
    setSavingTrust(true);
    try {
      const updated = await saveSiteSettings(
        {
          ...settings,
          trust_stats: {
            stats: stats.filter((s) => s.label.trim() || s.value.trim()),
            certifications: certifications.filter((c) => c.name.trim()),
          },
        },
        { previousSettings: settings }
      );
      await triggerLandingPageRevalidation();
      onSettingsSaved(updated);
      onNotify('success', 'Trust stats & badges saved and published.');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to save trust badges.'
      );
    } finally {
      setSavingTrust(false);
    }
  };

  const saveRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    saveRef.current = async () => {
      if (editingOwner) {
        await handleSaveOwner();
      }
      await handleSaveTrust();
    };
  });
  useEffect(() => {
    if (!onRegisterSaveHandler) return;
    onRegisterSaveHandler(() => saveRef.current());
    return () => onRegisterSaveHandler(null);
  }, [onRegisterSaveHandler]);

  return (
    <div className="space-y-6">
      {/* Owners Section */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-400">
              <Users className="h-3.5 w-3.5" />
              Owners &amp; Operators
            </div>
            <h2 className="mt-1 text-lg font-bold text-white">
              Circular Portraits, Bios &amp; Specialties
            </h2>
          </div>
          <button
            type="button"
            disabled={!supabaseConfigured}
            onClick={() =>
              setEditingOwner({
                ...EMPTY_OWNER_DRAFT,
                sort_order: owners.length + 1,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Add Owner / Operator
          </button>
        </div>

        {editingOwner ? (
          <div className="mt-5 rounded-2xl border border-sky-500/40 bg-slate-950 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                {editingOwner.id ? 'Edit Team Member' : 'New Team Member'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingOwner(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <AssetUploadField
                label="Circular Portrait Photo"
                folder="owners"
                circular
                maxDimension={600}
                value={editingOwner.photo_url}
                onChange={(url) =>
                  setEditingOwner({ ...editingOwner, photo_url: url })
                }
                fallbackSrc="/images/defaults/owner-1.svg"
                helperText="Uploaded to site-assets/owners/. Old portrait deletes automatically when saved."
                disabled={!supabaseConfigured}
              />

              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={editingOwner.name}
                    onChange={(e) =>
                      setEditingOwner({ ...editingOwner, name: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Role / Title
                  </label>
                  <input
                    type="text"
                    value={editingOwner.role}
                    onChange={(e) =>
                      setEditingOwner({ ...editingOwner, role: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Experience (Years)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingOwner.experience_years}
                    onChange={(e) =>
                      setEditingOwner({
                        ...editingOwner,
                        experience_years: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={editingOwner.phone}
                    onChange={(e) =>
                      setEditingOwner({
                        ...editingOwner,
                        phone: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    WhatsApp Number
                  </label>
                  <input
                    type="text"
                    value={editingOwner.whatsapp}
                    onChange={(e) =>
                      setEditingOwner({
                        ...editingOwner,
                        whatsapp: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                  />
                </div>

                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200">
                    <input
                      type="checkbox"
                      checked={editingOwner.is_active}
                      onChange={(e) =>
                        setEditingOwner({
                          ...editingOwner,
                          is_active: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded accent-sky-500"
                    />
                    Visible on Landing Page
                  </label>
                </div>

                <div className="md:col-span-3">
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Short Bio
                  </label>
                  <textarea
                    rows={2}
                    value={editingOwner.bio}
                    onChange={(e) =>
                      setEditingOwner({ ...editingOwner, bio: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                  />
                </div>

                <div className="md:col-span-3">
                  <TagListBuilder
                    label="Specialties"
                    items={editingOwner.specialties}
                    onChange={(specialties) =>
                      setEditingOwner({ ...editingOwner, specialties })
                    }
                    placeholder="Add specialty (e.g. MPSC Forms, Passport)..."
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingOwner(null)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingOwner}
                  onClick={handleSaveOwner}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-5 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
                >
                  {savingOwner ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save Profile
                </button>
              </div>
            </div>
          </div>
        ) : null}

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {owners.map((owner) => (
            <div
              key={owner.id}
              className="flex items-start justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/70 p-4"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <SafeImage
                  src={owner.photo_url}
                  fallbackSrc="/images/defaults/owner-1.svg"
                  alt={owner.name}
                  className="h-14 w-14 shrink-0 rounded-full border border-slate-700 object-cover"
                />
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold text-white">
                    {owner.name}
                  </h3>
                  <p className="truncate text-xs text-indigo-300">
                    {owner.role}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {owner.experience_years}+ yrs • {owner.specialties.length}{' '}
                    specialties
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditingOwner({ ...owner })}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-800"
                >
                  <Pencil className="h-3 w-3" /> Edit
                </button>
                <ConfirmDeleteButton
                  onConfirm={() => handleDeleteOwner(owner)}
                  disabled={owner.id.startsWith('fallback-')}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Trust Stats & Authorized Badges */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-400">
              <Award className="h-3.5 w-3.5" />
              Trust Metrics &amp; Authorized Badges
            </div>
            <h2 className="mt-1 text-lg font-bold text-white">
              Hero Trust Numbers &amp; CSC / Official Badges
            </h2>
          </div>

          <button
            type="button"
            disabled={savingTrust || !supabaseConfigured}
            onClick={handleSaveTrust}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
          >
            {savingTrust ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save Stats &amp; Badges
          </button>
        </div>

        {/* Stats */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">
              Trust Stat Numbers
            </span>
            <button
              type="button"
              onClick={() =>
                setStats((prev) => [
                  ...prev,
                  { label: 'New Metric', value: '100+' },
                ])
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400 hover:text-sky-300"
            >
              <Plus className="h-3.5 w-3.5" /> Add Stat
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {stats.map((stat, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5"
              >
                <input
                  type="text"
                  value={stat.value}
                  onChange={(e) =>
                    setStats((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, value: e.target.value } : s
                      )
                    )
                  }
                  placeholder="5,000+"
                  className="w-28 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white"
                />
                <input
                  type="text"
                  value={stat.label}
                  onChange={(e) =>
                    setStats((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, label: e.target.value } : s
                      )
                    )
                  }
                  placeholder="Forms Filled"
                  className="flex-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
                />
                <button
                  type="button"
                  onClick={() =>
                    setStats((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Authorized Badges */}
        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">
              Authorized Certifications &amp; Badges
            </span>
            <button
              type="button"
              onClick={() =>
                setCertifications((prev) => [
                  ...prev,
                  {
                    name: 'Authorized Digital Seva Center',
                    badge_url: '/images/defaults/badge-csc.svg',
                    enabled: true,
                  },
                ])
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400 hover:text-sky-300"
            >
              <Plus className="h-3.5 w-3.5" /> Add Badge
            </button>
          </div>

          <div className="space-y-4">
            {certifications.map((cert, idx) => (
              <div
                key={idx}
                className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <input
                    type="text"
                    value={cert.name}
                    onChange={(e) =>
                      setCertifications((prev) =>
                        prev.map((c, i) =>
                          i === idx ? { ...c, name: e.target.value } : c
                        )
                      )
                    }
                    className="flex-1 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                  />
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                    <input
                      type="checkbox"
                      checked={cert.enabled}
                      onChange={(e) =>
                        setCertifications((prev) =>
                          prev.map((c, i) =>
                            i === idx ? { ...c, enabled: e.target.checked } : c
                          )
                        )
                      }
                      className="h-4 w-4 rounded accent-sky-500"
                    />
                    Enabled
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setCertifications((prev) =>
                        prev.filter((_, i) => i !== idx)
                      )
                    }
                    className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <AssetUploadField
                  label="Badge Icon"
                  folder="badges"
                  maxDimension={400}
                  value={cert.badge_url}
                  onChange={(url) =>
                    setCertifications((prev) =>
                      prev.map((c, i) =>
                        i === idx ? { ...c, badge_url: url } : c
                      )
                    )
                  }
                  fallbackSrc="/images/defaults/badge-csc.svg"
                  disabled={!supabaseConfigured}
                />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
