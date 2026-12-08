import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Download,
  Globe,
  Inbox,
  Mail,
  MessageCircle,
  RefreshCw,
  Save,
  Sliders,
  Tag,
} from 'lucide-react';
import { AuthFetchFn, ReachModaRole } from '../../types/auth';
import {
  AnalyticsSummary,
  EnquiryRecord,
  EnquiryStatus,
  PlatformReleaseConfig,
  PricingPlanConfig,
  SiteContentConfig,
} from '../../types/swanova';

interface SwanovaAdminConsoleProps {
  authFetch: AuthFetchFn;
  userRole: ReachModaRole;
}

type AdminTab = 'enquiries' | 'pricing' | 'releases' | 'cms';

export const SwanovaAdminConsole: React.FC<SwanovaAdminConsoleProps> = ({
  authFetch,
  userRole,
}) => {
  const [tab, setTab] = useState<AdminTab>('enquiries');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [pricingPlans, setPricingPlans] = useState<PricingPlanConfig[]>([]);
  const [releases, setReleases] = useState<PlatformReleaseConfig[]>([]);
  const [siteConfig, setSiteConfig] = useState<SiteContentConfig | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | EnquiryStatus>('all');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const canEditCms = userRole === 'Super Admin' || userRole === 'License Manager';

  async function loadConsoleData() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await authFetch('/api/v1/swanova/admin/dashboard');
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to load SWANOVA admin data.');
        return;
      }
      setEnquiries(data.enquiries ?? []);
      setPricingPlans(data.pricingPlans ?? []);
      setReleases(data.releases ?? []);
      setSiteConfig(data.siteConfig ?? null);
      setAnalytics(data.analytics ?? null);
      const drafts: Record<string, string> = {};
      for (const e of (data.enquiries ?? []) as EnquiryRecord[]) {
        drafts[e.id] = e.internalNotes || '';
      }
      setNoteDrafts(drafts);
    } catch {
      setErrorMsg('Network error loading SWANOVA CRM & CMS console.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadConsoleData();
  }, []);

  async function handleUpdateEnquiry(id: string, status: EnquiryStatus) {
    setErrorMsg(null);
    setNoticeMsg(null);
    const res = await authFetch(`/api/v1/swanova/admin/enquiries/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, internalNotes: noteDrafts[id] ?? '' }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Failed to update enquiry.');
      return;
    }
    setNoticeMsg(`Enquiry ${id} updated (${status}).`);
    await loadConsoleData();
  }

  async function handleSavePricing() {
    setSaving(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await authFetch('/api/v1/swanova/admin/pricing', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plans: pricingPlans }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to update pricing plans.');
        return;
      }
      setPricingPlans(data.pricingPlans);
      setNoticeMsg('Pricing configuration published to public website.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveReleases() {
    setSaving(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await authFetch('/api/v1/swanova/admin/releases', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ releases }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to save releases.');
        return;
      }
      setReleases(data.releases);
      setNoticeMsg('Download Centre releases updated.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSiteConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!siteConfig) return;
    setSaving(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await authFetch('/api/v1/swanova/admin/site-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(siteConfig),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to save website configuration.');
        return;
      }
      setSiteConfig(data.siteConfig);
      setNoticeMsg('Website content & contact configuration published.');
    } finally {
      setSaving(false);
    }
  }

  const filteredEnquiries =
    statusFilter === 'all' ? enquiries : enquiries.filter((e) => e.status === statusFilter);

  return (
    <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#E53945]" />
            SWANOVA Website CMS, Releases &amp; Customer Enquiries CRM
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage incoming enquiries, configurable pricing tiers, platform download releases, and live homepage copy
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
            {(
              [
                { id: 'enquiries', label: `Enquiries (${enquiries.length})`, icon: Inbox },
                { id: 'pricing', label: 'Pricing Plans', icon: Tag },
                { id: 'releases', label: 'Software Releases', icon: Download },
                { id: 'cms', label: 'Site Config & Analytics', icon: Sliders },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors ${
                    tab === item.id
                      ? 'bg-white dark:bg-[#171C28] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void loadConsoleData()}
            disabled={loading}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs"
            title="Refresh CRM & CMS state"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded border border-rose-200 bg-rose-50 text-xs text-rose-700">
          {errorMsg}
        </div>
      )}
      {noticeMsg && (
        <div className="p-3 rounded border border-emerald-200 bg-emerald-50 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{noticeMsg}</span>
        </div>
      )}

      {/* TAB 1: Customer Enquiries CRM */}
      {tab === 'enquiries' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'new', 'contacted', 'qualified', 'closed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded border capitalize font-medium ${
                    statusFilter === st
                      ? 'bg-[#E53945] text-white border-[#E53945]'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <span className="text-slate-500 tabular-nums">
              Showing {filteredEnquiries.length} of {enquiries.length} recorded submissions
            </span>
          </div>

          {filteredEnquiries.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-500">
              No customer enquiries match this filter yet. Public submissions from the Contact form appear here immediately.
            </div>
          ) : (
            <div className="space-y-3 max-h-[520px] overflow-y-auto">
              {filteredEnquiries.map((enq) => (
                <div
                  key={enq.id}
                  className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[#E53945]">{enq.id}</span>
                        <span>{enq.fullName}</span>
                        <span className="text-slate-400">·</span>
                        <span className="font-medium text-slate-600 dark:text-slate-300">
                          {enq.organization} ({enq.country})
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        {enq.category} · {enq.email} · WhatsApp: {enq.whatsappNumber} ·{' '}
                        {new Date(enq.createdAt).toLocaleString()}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={`mailto:${enq.email}?subject=Re:%20SWANOVA%20${encodeURIComponent(enq.category)}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-500"
                      >
                        <Mail className="w-3 h-3" />
                        Email
                      </a>
                      <a
                        href={`https://wa.me/${enq.whatsappNumber.replace(/[^\d]/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-emerald-500"
                      >
                        <MessageCircle className="w-3 h-3 text-emerald-500" />
                        WhatsApp
                      </a>
                    </div>
                  </div>

                  <p className="text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0d111a] p-3 rounded border border-slate-200 dark:border-slate-800 leading-relaxed">
                    {enq.message}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={noteDrafts[enq.id] ?? ''}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({ ...prev, [enq.id]: e.target.value }))
                      }
                      placeholder="Internal CRM follow-up notes..."
                      className="md:col-span-7 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <select
                      value={enq.status}
                      onChange={(e) =>
                        void handleUpdateEnquiry(enq.id, e.target.value as EnquiryStatus)
                      }
                      className="md:col-span-3 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 capitalize"
                    >
                      <option value="new">new</option>
                      <option value="contacted">contacted</option>
                      <option value="qualified">qualified</option>
                      <option value="closed">closed</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => void handleUpdateEnquiry(enq.id, enq.status)}
                      className="md:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded bg-slate-900 dark:bg-[#E53945] text-white font-semibold"
                    >
                      <Save className="w-3 h-3" />
                      Save
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Configurable Pricing Plans */}
      {tab === 'pricing' && (
        <div className="space-y-4">
          {!canEditCms && (
            <p className="text-xs text-amber-600">
              View-only mode: Super Admin or License Manager role required to modify pricing tiers.
            </p>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {pricingPlans.map((plan, idx) => (
              <div
                key={plan.id}
                className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 space-y-3 text-xs"
              >
                <div className="font-bold text-slate-900 dark:text-white">{plan.name}</div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Tagline</label>
                  <input
                    type="text"
                    disabled={!canEditCms}
                    value={plan.tagline}
                    onChange={(e) => {
                      const next = [...pricingPlans];
                      next[idx] = { ...plan, tagline: e.target.value };
                      setPricingPlans(next);
                    }}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div className="grid grid-cols-1 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Monthly Label</label>
                    <input
                      type="text"
                      disabled={!canEditCms}
                      value={plan.monthlyLabel}
                      onChange={(e) => {
                        const next = [...pricingPlans];
                        next[idx] = { ...plan, monthlyLabel: e.target.value };
                        setPricingPlans(next);
                      }}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Annual Label</label>
                    <input
                      type="text"
                      disabled={!canEditCms}
                      value={plan.annualLabel}
                      onChange={(e) => {
                        const next = [...pricingPlans];
                        next[idx] = { ...plan, annualLabel: e.target.value };
                        setPricingPlans(next);
                      }}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Perpetual Label</label>
                    <input
                      type="text"
                      disabled={!canEditCms}
                      value={plan.perpetualLabel}
                      onChange={(e) => {
                        const next = [...pricingPlans];
                        next[idx] = { ...plan, perpetualLabel: e.target.value };
                        setPricingPlans(next);
                      }}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {canEditCms && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSavePricing()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded bg-[#E53945] text-white hover:bg-[#CC2B36] disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Publish Pricing Configuration'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Software Releases & Download Management */}
      {tab === 'releases' && (
        <div className="space-y-4 text-xs">
          <div className="space-y-2.5 max-h-[460px] overflow-y-auto">
            {releases.map((rel, idx) => (
              <div
                key={rel.platformId}
                className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
              >
                <div className="md:col-span-3">
                  <div className="font-bold text-slate-900 dark:text-white">{rel.platformName}</div>
                  <div className="text-[11px] text-slate-500">{rel.architectures}</div>
                </div>

                <div className="md:col-span-2">
                  <input
                    type="text"
                    disabled={!canEditCms}
                    value={rel.version}
                    onChange={(e) => {
                      const next = [...releases];
                      next[idx] = { ...rel, version: e.target.value };
                      setReleases(next);
                    }}
                    placeholder="Version"
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>

                <div className="md:col-span-2">
                  <select
                    disabled={!canEditCms}
                    value={rel.status}
                    onChange={(e) => {
                      const next = [...releases];
                      next[idx] = {
                        ...rel,
                        status: e.target.value as PlatformReleaseConfig['status'],
                      };
                      setReleases(next);
                    }}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="coming_soon">Coming Soon</option>
                    <option value="available">Available</option>
                  </select>
                </div>

                <div className="md:col-span-5">
                  <input
                    type="text"
                    disabled={!canEditCms}
                    value={rel.downloadUrl}
                    onChange={(e) => {
                      const next = [...releases];
                      next[idx] = { ...rel, downloadUrl: e.target.value };
                      setReleases(next);
                    }}
                    placeholder="Signed https:// installer URL (leave blank if Coming Soon)"
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
            ))}
          </div>

          {canEditCms && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveReleases()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded bg-[#E53945] text-white hover:bg-[#CC2B36] disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Update Download Releases'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Website CMS & Analytics */}
      {tab === 'cms' && siteConfig && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          <form onSubmit={handleSaveSiteConfig} className="lg:col-span-7 space-y-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Hero Headline
              </label>
              <input
                type="text"
                disabled={!canEditCms}
                value={siteConfig.heroHeadline}
                onChange={(e) =>
                  setSiteConfig({ ...siteConfig, heroHeadline: e.target.value })
                }
                className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Hero Subheadline
              </label>
              <textarea
                rows={2}
                disabled={!canEditCms}
                value={siteConfig.heroSubheadline}
                onChange={(e) =>
                  setSiteConfig({ ...siteConfig, heroSubheadline: e.target.value })
                }
                className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                About SWANOVA Summary
              </label>
              <textarea
                rows={3}
                disabled={!canEditCms}
                value={siteConfig.aboutSummary}
                onChange={(e) =>
                  setSiteConfig({ ...siteConfig, aboutSummary: e.target.value })
                }
                className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Contact Email
                </label>
                <input
                  type="email"
                  disabled={!canEditCms}
                  value={siteConfig.contactEmail}
                  onChange={(e) =>
                    setSiteConfig({ ...siteConfig, contactEmail: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  WhatsApp Number
                </label>
                <input
                  type="text"
                  disabled={!canEditCms}
                  value={siteConfig.whatsappNumber}
                  onChange={(e) =>
                    setSiteConfig({ ...siteConfig, whatsappNumber: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Instagram Handle
                </label>
                <input
                  type="text"
                  disabled={!canEditCms}
                  value={siteConfig.instagramHandle}
                  onChange={(e) =>
                    setSiteConfig({ ...siteConfig, instagramHandle: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEditCms}
                  checked={siteConfig.analyticsEnabled}
                  onChange={(e) =>
                    setSiteConfig({ ...siteConfig, analyticsEnabled: e.target.checked })
                  }
                  className="accent-[#E53945]"
                />
                <span>Enable First-Party Website Analytics</span>
              </label>

              {canEditCms && (
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-4 py-2 font-semibold rounded bg-[#E53945] text-white hover:bg-[#CC2B36] disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Website Config
                </button>
              )}
            </div>
          </form>

          {analytics && (
            <div className="lg:col-span-5 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 space-y-4">
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#E53945]" />
                Website Engagement Telemetry
              </div>
              <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                <div className="p-2.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-lg font-bold">{analytics.totalPageViews}</div>
                  <div className="text-[11px] text-slate-500">Page Views</div>
                </div>
                <div className="p-2.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-lg font-bold">{analytics.demoCtaClicks}</div>
                  <div className="text-[11px] text-slate-500">Demo Clicks</div>
                </div>
                <div className="p-2.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-lg font-bold">{analytics.enquiriesSubmitted}</div>
                  <div className="text-[11px] text-slate-500">Enquiries</div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="font-semibold text-slate-600 dark:text-slate-300">
                  Top Visited Pages
                </div>
                {analytics.topPages.length === 0 ? (
                  <div className="text-slate-400">No page views recorded yet.</div>
                ) : (
                  analytics.topPages.map((p) => (
                    <div
                      key={p.page}
                      className="flex items-center justify-between py-1 border-b border-slate-200/70 dark:border-slate-800 tabular-nums"
                    >
                      <span className="capitalize">{p.page}</span>
                      <span className="font-mono font-semibold">{p.count}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
