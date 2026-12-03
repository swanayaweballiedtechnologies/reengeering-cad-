import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Download,
  KeyRound,
  Laptop,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { CustomerSegment, ReachCadProject } from '../../types/cad';
import { AuthFetchFn, ReachModaRole } from '../../types/auth';
import { triggerDownload } from '../../engine/exporters';

interface LicenseRecord {
  id: string;
  organizationId: string;
  customerName: string;
  customerEmail: string;
  organizationName: string;
  segment: CustomerSegment;
  licenseType: 'lifetime' | 'subscription';
  status: string;
  deviceLimit: number;
  issuedAt: string;
  expiresAt: string | null;
}

interface DeviceRecord {
  id: string;
  licenseId: string;
  deviceName: string;
  platform: 'Windows 11' | 'macOS' | 'Linux' | 'Web Atelier';
  devicePublicKey: string;
  status: 'active' | 'released';
  activatedAt: string;
}

interface SigningKeySummary {
  keyId: string;
  publicKeyPem: string;
  status: 'active' | 'retired';
  createdAt: string;
}

interface LicenseEvent {
  id: string;
  licenseId: string;
  eventType: string;
  timestamp: string;
  metadata: string;
}

interface AdminLicensingStudioProps {
  project: ReachCadProject;
  onUpdate: (updater: (prev: ReachCadProject) => ReachCadProject) => void;
  authFetch: AuthFetchFn;
  userRole: ReachModaRole;
  offlineMode: boolean;
}

export const AdminLicensingStudio: React.FC<AdminLicensingStudioProps> = ({
  project,
  onUpdate,
  authFetch,
  userRole,
  offlineMode,
}) => {
  const [licenses, setLicenses] = useState<LicenseRecord[]>([]);
  const [devices, setDevices] = useState<DeviceRecord[]>([]);
  const [signingKeys, setSigningKeys] = useState<SigningKeySummary[]>([]);
  const [events, setEvents] = useState<LicenseEvent[]>([]);
  const [selectedLicenseId, setSelectedLicenseId] = useState<string>('');
  const [newDeviceName, setNewDeviceName] = useState('Pattern-Workstation-03');
  const [newPlatform, setNewPlatform] = useState<DeviceRecord['platform']>('Windows 11');
  const [lastCertificate, setLastCertificate] = useState<string>('');
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Issue License form (Super Admin / License Manager only)
  const [showIssueForm, setShowIssueForm] = useState(false);
  const [issueCustomerName, setIssueCustomerName] = useState('');
  const [issueCustomerEmail, setIssueCustomerEmail] = useState('');
  const [issueOrgName, setIssueOrgName] = useState('');
  const [issueSegment, setIssueSegment] = useState<CustomerSegment>('Professional');
  const [issueType, setIssueType] = useState<'lifetime' | 'subscription'>('subscription');

  const canIssueLicenses = userRole === 'Super Admin' || userRole === 'License Manager';

  async function refreshState() {
    if (offlineMode) return;
    try {
      const res = await authFetch('/api/v1/licenses/state');
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to load licensing state.');
        return;
      }
      const fetchedLicenses = (data.licenses ?? []) as LicenseRecord[];
      setLicenses(fetchedLicenses);
      setDevices(data.devices ?? []);
      setSigningKeys(data.signingKeys ?? []);
      setEvents(data.events ?? []);
      if (
        fetchedLicenses.length > 0 &&
        (!selectedLicenseId || !fetchedLicenses.some((l) => l.id === selectedLicenseId))
      ) {
        setSelectedLicenseId(fetchedLicenses[0].id);
      }
    } catch {
      setErrorMsg('Unable to reach licensing service.');
    }
  }

  useEffect(() => {
    void refreshState();
  }, [offlineMode]);

  async function handleIssueLicense(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const res = await authFetch('/api/v1/licenses/issue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: issueCustomerName,
        customerEmail: issueCustomerEmail,
        organizationName: issueOrgName,
        segment: issueSegment,
        licenseType: issueType,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'License issuance failed.');
      return;
    }
    setIssueCustomerName('');
    setIssueCustomerEmail('');
    setIssueOrgName('');
    setShowIssueForm(false);
    setSelectedLicenseId(data.license.id);
    await refreshState();
  }

  async function handleActivateDevice() {
    setErrorMsg(null);
    setVerifyMessage(null);
    const res = await authFetch('/api/v1/licenses/activation-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        licenseId: selectedLicenseId,
        deviceName: newDeviceName,
        platform: newPlatform,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Activation failed.');
      return;
    }
    setLastCertificate(JSON.stringify(data.certificate, null, 2));
    await refreshState();
  }

  async function handleTransferDevice(oldDeviceId: string) {
    setErrorMsg(null);
    const res = await authFetch('/api/v1/licenses/transfer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        licenseId: selectedLicenseId,
        oldDeviceId,
        newDeviceName: `${newDeviceName}-Replaced`,
        platform: newPlatform,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Transfer failed.');
      return;
    }
    setLastCertificate(JSON.stringify(data.certificate, null, 2));
    await refreshState();
  }

  async function handleReleaseDevice(deviceId: string) {
    setErrorMsg(null);
    const res = await authFetch('/api/v1/licenses/release', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId }),
    });
    if (!res.ok) {
      const data = await res.json();
      setErrorMsg(data.error || 'Failed to release device seat.');
      return;
    }
    await refreshState();
  }

  async function handleVerifyCertificate() {
    setErrorMsg(null);
    setVerifyMessage(null);
    try {
      const parsed = JSON.parse(lastCertificate);
      const res = await authFetch('/api/v1/licenses/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ certificate: parsed }),
      });
      const data = await res.json();
      setVerifyMessage(
        data.valid
          ? `Verified (${data.keyId}): ${data.reason}`
          : `Rejected: ${data.reason}`,
      );
    } catch {
      setVerifyMessage('Invalid JSON certificate payload.');
    }
  }

  async function handleRotateKey() {
    setErrorMsg(null);
    const res = await authFetch('/api/v1/licenses/rotate-key', { method: 'POST' });
    if (!res.ok) {
      const data = await res.json();
      setErrorMsg(data.error || 'Key rotation unauthorized.');
      return;
    }
    await refreshState();
  }

  const activeDevicesForSelected = devices.filter(
    (d) => d.licenseId === selectedLicenseId && d.status === 'active',
  );

  return (
    <div className="h-full overflow-y-auto bg-[#F4F5F7] dark:bg-[#080A10] p-5">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Segment Workspace Profile Switcher */}
        <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                License Management & Ed25519 Device Console
              </h2>
              <p className="text-xs text-slate-500">
                {canIssueLicenses
                  ? 'Issue lifetime or subscription entitlements, rotate Ed25519 signing keys, and enforce the 3-device limit.'
                  : 'Inspect your organization license, register up to 3 devices, or perform verified device transfers.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {canIssueLicenses && !offlineMode && (
                <button
                  type="button"
                  onClick={() => setShowIssueForm((v) => !v)}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-blue-600 text-white rounded hover:bg-blue-700"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Issue New License
                </button>
              )}
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(['Education', 'Professional', 'Enterprise'] as CustomerSegment[]).map(
                  (seg) => (
                    <button
                      key={seg}
                      onClick={() =>
                        onUpdate((prev) => ({ ...prev, segment: seg }))
                      }
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                        project.segment === seg
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {seg}
                    </button>
                  ),
                )}
              </div>
            </div>
          </div>

          {showIssueForm && canIssueLicenses && (
            <form
              onSubmit={handleIssueLicense}
              className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-6 gap-2.5 text-xs"
            >
              <input
                type="text"
                required
                placeholder="Customer Name"
                value={issueCustomerName}
                onChange={(e) => setIssueCustomerName(e.target.value)}
                className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                type="email"
                required
                placeholder="Customer Email"
                value={issueCustomerEmail}
                onChange={(e) => setIssueCustomerEmail(e.target.value)}
                className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                type="text"
                required
                placeholder="Organization Name"
                value={issueOrgName}
                onChange={(e) => setIssueOrgName(e.target.value)}
                className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <select
                value={issueSegment}
                onChange={(e) => setIssueSegment(e.target.value as CustomerSegment)}
                className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="Professional">Professional</option>
                <option value="Education">Education</option>
                <option value="Enterprise">Enterprise</option>
              </select>
              <select
                value={issueType}
                onChange={(e) => setIssueType(e.target.value as 'lifetime' | 'subscription')}
                className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="subscription">Subscription (1 Year)</option>
                <option value="lifetime">Lifetime Perpetual</option>
              </select>
              <button
                type="submit"
                className="px-3 py-1.5 bg-slate-900 dark:bg-blue-600 text-white rounded font-medium"
              >
                Create License
              </button>
            </form>
          )}
        </div>

        {/* Licenses & Device Seat Management */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
            <h3 className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              Scoped Entitlements & Device Seat Limit (Max 3 Devices)
            </h3>

            {offlineMode ? (
              <div className="p-3 rounded border border-amber-200 bg-amber-50 text-xs text-amber-800">
                Cloud licensing endpoints are paused while Desktop Offline Mode is simulated. Switch back online in Security to register or transfer devices.
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {licenses.map((lic) => (
                  <button
                    key={lic.id}
                    onClick={() => setSelectedLicenseId(lic.id)}
                    className={`w-full text-left p-3 rounded border transition-colors ${
                      lic.id === selectedLicenseId
                        ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold">{lic.id}</span>
                      <span className="capitalize font-medium text-emerald-600">
                        {lic.licenseType} · {lic.segment}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      {lic.organizationName} ({lic.customerName})
                    </div>
                  </button>
                ))}
              </div>
            )}

            {errorMsg && (
              <div className="p-2.5 text-xs rounded border border-rose-200 bg-rose-50 text-rose-700">
                {errorMsg}
              </div>
            )}

            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2.5">
              <div className="text-xs font-semibold tabular-nums">
                Register New Device ({activeDevicesForSelected.length}/3 Active)
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newDeviceName}
                  onChange={(e) => setNewDeviceName(e.target.value)}
                  className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <select
                  value={newPlatform}
                  onChange={(e) =>
                    setNewPlatform(e.target.value as DeviceRecord['platform'])
                  }
                  className="px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="Windows 11">Windows 11</option>
                  <option value="macOS">macOS</option>
                  <option value="Linux">Linux</option>
                </select>
                <button
                  onClick={handleActivateDevice}
                  disabled={!selectedLicenseId || offlineMode}
                  className="px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-blue-600 text-white rounded hover:bg-slate-800 disabled:opacity-50"
                >
                  Activate & Sign
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {activeDevicesForSelected.map((dev) => (
                <div
                  key={dev.id}
                  className="p-2.5 rounded border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Laptop className="w-4 h-4 text-slate-500 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium truncate">
                        {dev.deviceName} ({dev.platform})
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {dev.id} · {dev.devicePublicKey}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleTransferDevice(dev.id)}
                      disabled={offlineMode}
                      title="Atomic device replacement"
                      className="flex items-center gap-1 px-2 py-1 text-[11px] border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                    >
                      <ArrowLeftRight className="w-3 h-3" />
                      Replace
                    </button>
                    <button
                      onClick={() => handleReleaseDevice(dev.id)}
                      disabled={offlineMode}
                      title="Release device seat"
                      className="p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Offline Signed Certificate & Key Registry */}
          <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                Offline Ed25519 Signed Certificate (.rlic)
              </h3>
              {canIssueLicenses && (
                <button
                  onClick={handleRotateKey}
                  disabled={offlineMode}
                  className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                >
                  <RefreshCw className="w-3 h-3" />
                  Rotate Signing Key
                </button>
              )}
            </div>

            <textarea
              rows={9}
              value={lastCertificate}
              onChange={(e) => setLastCertificate(e.target.value)}
              placeholder="Activate or replace a device on the left to generate an Ed25519 signed offline certificate..."
              className="w-full p-3 text-[11px] font-mono rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />

            <div className="flex items-center gap-2">
              <button
                onClick={handleVerifyCertificate}
                disabled={!lastCertificate || offlineMode}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Verify Ed25519 Signature
              </button>
              <button
                onClick={() =>
                  lastCertificate &&
                  triggerDownload('reach-cad-offline.rlic', lastCertificate, 'application/json')
                }
                disabled={!lastCertificate}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Download .rlic
              </button>
            </div>

            {verifyMessage && (
              <div className="p-2.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 font-medium">
                {verifyMessage}
              </div>
            )}

            <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
              <div className="text-[11px] font-semibold text-slate-500 mb-2">
                Signing Key Registry ({signingKeys.length}) & License Audit Log
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto text-[11px]">
                {signingKeys.map((k) => (
                  <div
                    key={k.keyId}
                    className="flex items-center justify-between px-2 py-1 rounded bg-slate-50 dark:bg-slate-800/50 font-mono"
                  >
                    <span>{k.keyId}</span>
                    <span
                      className={
                        k.status === 'active' ? 'text-emerald-600' : 'text-slate-400'
                      }
                    >
                      {k.status}
                    </span>
                  </div>
                ))}
                {events.slice(0, 6).map((ev) => (
                  <div
                    key={ev.id}
                    className="px-2 py-1 rounded border border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                  >
                    <span className="font-mono text-[10px] text-blue-600 mr-1.5">
                      {ev.eventType}
                    </span>
                    {ev.metadata}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
