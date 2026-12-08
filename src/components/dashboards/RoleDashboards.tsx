import React, { useEffect, useState } from 'react';
import {
  Activity,
  Ban,
  BookOpen,
  Building2,
  CheckCircle2,
  KeyRound,
  Layers,
  Plus,
  RotateCcw,
  Shield,
  UserCheck,
  Users,
} from 'lucide-react';
import { ReachCadProject, StudioId } from '../../types/cad';
import {
  ALL_ROLES,
  AuditLogEntry,
  AuthFetchFn,
  AuthUserProfile,
  DeviceSummary,
  LicenseSummary,
  OrganizationSummary,
  ReachModaRole,
} from '../../types/auth';
import { AdminLicensingStudio } from '../studios/AdminLicensingStudio';
import { DatabaseInfrastructureManager } from '../admin/DatabaseInfrastructureManager';
import { SwanovaAdminConsole } from '../admin/SwanovaAdminConsole';

interface AssignmentItem {
  id: string;
  title: string;
  studioFocus: 'Garment' | 'Pattern' | 'Textile' | '3D Studio' | 'Tech Pack';
  dueDate: string;
  instructorName: string;
  instructions: string;
  submittedByMe: boolean;
  submissionCount: number;
}

interface RoleDashboardsProps {
  user: AuthUserProfile;
  license: LicenseSummary | null;
  offlineMode: boolean;
  authFetch: AuthFetchFn;
  project: ReachCadProject;
  onUpdateProject: (updater: (prev: ReachCadProject) => ReachCadProject) => void;
  onOpenStudio: (studio: StudioId) => void;
}

export const RoleDashboards: React.FC<RoleDashboardsProps> = ({
  user,
  license,
  offlineMode,
  authFetch,
  project,
  onUpdateProject,
  onOpenStudio,
}) => {
  const [orgs, setOrgs] = useState<OrganizationSummary[]>([]);
  const [users, setUsers] = useState<AuthUserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [licenses, setLicenses] = useState<LicenseSummary[]>([]);
  const [devices, setDevices] = useState<DeviceSummary[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // User provisioning form (Super Admin / Institution Admin)
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<ReachModaRole>(
    user.role === 'Institution Admin' ? 'Student' : 'Fashion Professional',
  );
  const [newOrgId, setNewOrgId] = useState(user.organizationId);

  // Teacher assignment form
  const [asnTitle, setAsnTitle] = useState('');
  const [asnFocus, setAsnFocus] = useState<AssignmentItem['studioFocus']>('Pattern');
  const [asnInstructions, setAsnInstructions] = useState('');

  async function loadDashboardData() {
    if (offlineMode) return;
    setErrorMsg(null);
    try {
      if (
        user.role === 'Super Admin' ||
        user.role === 'License Manager' ||
        user.role === 'Institution Admin' ||
        user.role === 'Teacher / Instructor' ||
        user.role === 'Enterprise Team Member'
      ) {
        const res = await authFetch('/api/v1/admin/overview');
        if (res.ok) {
          const data = await res.json();
          setOrgs(data.organizations ?? []);
          setUsers(data.users ?? []);
          setAuditLogs(data.auditLogs ?? []);
          setLicenses(data.licenses ?? []);
          setDevices(data.devices ?? []);
        }
      }

      const wsRes = await authFetch('/api/v1/workspace/overview');
      if (wsRes.ok) {
        const ws = await wsRes.json();
        setAssignments(ws.assignments ?? []);
        if (user.role === 'Student' || user.role === 'Fashion Professional') {
          setLicenses(ws.licenses ?? []);
          setDevices(ws.devices ?? []);
        }
      }
    } catch {
      setErrorMsg('Unable to sync dashboard data.');
    }
  }

  useEffect(() => {
    void loadDashboardData();
  }, [user.role, offlineMode]);

  async function handleProvisionUser(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    const res = await authFetch('/api/v1/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: newName,
        email: newEmail,
        password: newPassword,
        role: newRole,
        organizationId: user.role === 'Institution Admin' ? user.organizationId : newOrgId,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Failed to provision user.');
      return;
    }
    setNewName('');
    setNewEmail('');
    setNewPassword('');
    setNoticeMsg(`Provisioned ${data.user.email} (${data.user.role}).`);
    await loadDashboardData();
  }

  async function handleToggleUserStatus(target: AuthUserProfile) {
    setErrorMsg(null);
    const nextStatus = target.status === 'suspended' ? 'active' : 'suspended';
    const res = await authFetch(`/api/v1/admin/users/${target.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Status update failed.');
      return;
    }
    await loadDashboardData();
  }

  async function handleChangeUserRole(targetId: string, role: ReachModaRole) {
    setErrorMsg(null);
    const res = await authFetch(`/api/v1/admin/users/${targetId}/role`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Role update failed.');
      return;
    }
    await loadDashboardData();
  }

  async function handleCreateAssignment(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const res = await authFetch('/api/v1/workspace/assignments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: asnTitle,
        studioFocus: asnFocus,
        instructions: asnInstructions,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Unable to publish assignment.');
      return;
    }
    setAsnTitle('');
    setAsnInstructions('');
    setNoticeMsg(`Published assignment "${data.assignment.title}".`);
    await loadDashboardData();
  }

  async function handleSubmitAssignment(assignmentId: string) {
    setErrorMsg(null);
    const res = await authFetch(`/api/v1/workspace/assignments/${assignmentId}/submit`, {
      method: 'POST',
    });
    if (res.ok) {
      setNoticeMsg('CAD project submission recorded for instructor review.');
      await loadDashboardData();
    }
  }

  // Dedicated License Manager Dashboard wraps AdminLicensingStudio directly
  if (user.role === 'License Manager') {
    return (
      <AdminLicensingStudio
        project={project}
        onUpdate={onUpdateProject}
        authFetch={authFetch}
        userRole={user.role}
        offlineMode={offlineMode}
      />
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-[#F4F5F7] dark:bg-[#080A10] p-5">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Role Header Strip */}
        <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-blue-600">
              {user.role} · {user.organizationName}
            </div>
            <h1 className="text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
              {user.role === 'Super Admin' && 'SWANOVA Administration Dashboard'}
              {user.role === 'Institution Admin' && 'Institution Administration Dashboard'}
              {user.role === 'Teacher / Instructor' && 'Teaching & Pattern Lab Dashboard'}
              {user.role === 'Student' && 'Fashion CAD Learning Dashboard'}
              {user.role === 'Enterprise Team Member' && 'Enterprise Production Workspace'}
              {user.role === 'Fashion Professional' && 'SWANOVA Design Workspace Overview'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {license
                ? `Active Entitlement: ${license.id} (${license.licenseType}) · ${license.activeDeviceCount ?? devices.filter((d) => d.status === 'active').length}/${license.deviceLimit} registered devices`
                : 'Local CAD workstation workspace'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenStudio('pattern')}
              className="px-3.5 py-2 text-xs font-medium bg-slate-900 dark:bg-blue-600 text-white rounded hover:bg-slate-800"
            >
              Open Pattern CAD Studio
            </button>
            <button
              type="button"
              onClick={() => onOpenStudio('admin')}
              className="px-3.5 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Manage Devices (.rlic)
            </button>
          </div>
        </div>

        {offlineMode && (
          <div className="p-3.5 rounded border border-amber-300 bg-amber-50 text-xs text-amber-900">
            Desktop Offline Mode is active. Local `.rcf` project editing across all 6 CAD studios remains enabled under your verified offline license bundle; cloud roster and audit sync resume when reconnected.
          </div>
        )}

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

        {/* KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              Organization Scope
            </div>
            <div className="mt-1.5 text-sm font-semibold truncate">{user.organizationName}</div>
            <div className="text-[11px] text-slate-400 font-mono mt-0.5">{user.organizationId}</div>
          </div>

          <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              Active Licenses
            </div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums">
              {licenses.length || (license ? 1 : 0)}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Ed25519 signed entitlements
            </div>
          </div>

          <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              Scoped Members
            </div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums">
              {users.length || 1}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {user.role === 'Super Admin' ? 'Global platform roster' : 'Strict org isolation'}
            </div>
          </div>

          <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              Active CAD Project
            </div>
            <div className="mt-1.5 text-sm font-semibold truncate">{project.projectName}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {project.patterns.length} patterns · {project.techPack.bom.length} BOM items
            </div>
          </div>
        </div>

        {/* Super Admin & Institution Admin: User Provisioning, Suspension & Role Governance */}
        {(user.role === 'Super Admin' || user.role === 'Institution Admin') && !offlineMode && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  Account Governance ({users.length} Users)
                </h2>
              </div>

              <form
                onSubmit={handleProvisionUser}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-xs pb-3 border-b border-slate-200 dark:border-slate-800"
              >
                <input
                  type="text"
                  required
                  placeholder="Full Name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="email"
                  required
                  placeholder="Email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="password"
                  required
                  minLength={10}
                  placeholder="Password (10+)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as ReachModaRole)}
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {(user.role === 'Institution Admin'
                    ? (['Student', 'Teacher / Instructor'] as ReachModaRole[])
                    : ALL_ROLES
                  ).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <div className="flex gap-1.5">
                  {user.role === 'Super Admin' && (
                    <select
                      value={newOrgId}
                      onChange={(e) => setNewOrgId(e.target.value)}
                      className="flex-1 min-w-0 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {orgs.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-blue-600 text-white rounded font-medium flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </form>

              <div className="space-y-2 max-h-80 overflow-y-auto">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="p-2.5 rounded border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium flex items-center gap-2">
                        <span>{u.fullName}</span>
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                            u.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : u.status === 'suspended'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {u.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {u.email} · {u.organizationName}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {user.role === 'Super Admin' && u.id !== user.id ? (
                        <select
                          value={u.role}
                          onChange={(e) =>
                            handleChangeUserRole(u.id, e.target.value as ReachModaRole)
                          }
                          className="px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          {ALL_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          {u.role}
                        </span>
                      )}

                      {u.id !== user.id && (
                        <button
                          type="button"
                          onClick={() => handleToggleUserStatus(u)}
                          className={`flex items-center gap-1 px-2 py-1 text-[11px] rounded border ${
                            u.status === 'suspended'
                              ? 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                              : 'border-rose-300 text-rose-700 hover:bg-rose-50'
                          }`}
                        >
                          {u.status === 'suspended' ? (
                            <>
                              <RotateCcw className="w-3 h-3" />
                              Recover
                            </>
                          ) : (
                            <>
                              <Ban className="w-3 h-3" />
                              Suspend
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Scoped Security Audit Log */}
            <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
              <h2 className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" />
                Security & License Audit Stream
              </h2>
              <div className="space-y-2 max-h-96 overflow-y-auto text-[11px]">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded border border-slate-100 dark:border-slate-800 space-y-0.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-semibold text-blue-600">
                        {log.eventType}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="text-slate-700 dark:text-slate-200">{log.summary}</div>
                    <div className="text-[10px] text-slate-400 font-mono">{log.actorEmail}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Teacher / Instructor & Student Academic Pattern Assignments */}
        {(user.role === 'Teacher / Instructor' ||
          user.role === 'Student' ||
          user.role === 'Institution Admin') &&
          !offlineMode && (
            <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  Academic Pattern & Textile Assignments ({assignments.length})
                </h2>
              </div>

              {(user.role === 'Teacher / Instructor' || user.role === 'Institution Admin') && (
                <form
                  onSubmit={handleCreateAssignment}
                  className="grid grid-cols-1 md:grid-cols-4 gap-2.5 text-xs pb-3 border-b border-slate-200 dark:border-slate-800"
                >
                  <input
                    type="text"
                    required
                    placeholder="Assignment Title"
                    value={asnTitle}
                    onChange={(e) => setAsnTitle(e.target.value)}
                    className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                  <select
                    value={asnFocus}
                    onChange={(e) =>
                      setAsnFocus(e.target.value as AssignmentItem['studioFocus'])
                    }
                    className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="Pattern">Pattern Studio</option>
                    <option value="Garment">Garment Studio</option>
                    <option value="Textile">Textile Studio</option>
                    <option value="3D Studio">3D Fashion Studio</option>
                    <option value="Tech Pack">Tech Pack Studio</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Brief instructions"
                    value={asnInstructions}
                    onChange={(e) => setAsnInstructions(e.target.value)}
                    className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-blue-600 text-white rounded font-medium"
                  >
                    Publish Exercise
                  </button>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {assignments.map((asn) => {
                  const targetStudio: StudioId =
                    asn.studioFocus === 'Garment'
                      ? 'garment'
                      : asn.studioFocus === 'Textile'
                        ? 'textile'
                        : asn.studioFocus === '3D Studio'
                          ? '3d'
                          : asn.studioFocus === 'Tech Pack'
                            ? 'techpack'
                            : 'pattern';
                  return (
                    <div
                      key={asn.id}
                      className="p-3.5 rounded border border-slate-200 dark:border-slate-800 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{asn.title}</span>
                        <span className="font-mono text-[11px] text-blue-600">
                          {asn.studioFocus}
                        </span>
                      </div>
                      <p className="text-slate-500">{asn.instructions}</p>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-[11px] text-slate-400">
                          {asn.instructorName} · Due {asn.dueDate}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenStudio(targetStudio)}
                            className="px-2.5 py-1 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            Launch Studio
                          </button>
                          {user.role === 'Student' && (
                            <button
                              type="button"
                              disabled={asn.submittedByMe}
                              onClick={() => handleSubmitAssignment(asn.id)}
                              className="px-2.5 py-1 bg-slate-900 dark:bg-blue-600 text-white rounded disabled:opacity-50"
                            >
                              {asn.submittedByMe ? 'Submitted' : 'Submit CAD Work'}
                            </button>
                          )}
                          {user.role !== 'Student' && (
                            <span className="font-mono text-[11px] text-emerald-600">
                              {asn.submissionCount} submitted
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        {/* Enterprise Team Member Workspace */}
        {user.role === 'Enterprise Team Member' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3 text-xs">
              <div className="font-semibold text-slate-500 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5" />
                Organization Team Members ({users.length})
              </div>
              <div className="space-y-2">
                {users.map((m) => (
                  <div
                    key={m.id}
                    className="p-2.5 rounded border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-medium">{m.fullName}</div>
                      <div className="text-[11px] text-slate-400">{m.email}</div>
                    </div>
                    <span className="font-mono text-[11px] text-blue-600">{m.role}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#171C28]/85 dark:backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3 text-xs">
              <div className="font-semibold text-slate-500">
                Production Pipeline Quick Launch
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onOpenStudio('collection')}
                  className="p-3 rounded border border-slate-200 dark:border-slate-800 text-left hover:border-blue-500"
                >
                  <div className="font-semibold">Collection Studio</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {project.collection.catalog.length} styles · Margin calculator
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenStudio('techpack')}
                  className="p-3 rounded border border-slate-200 dark:border-slate-800 text-left hover:border-blue-500"
                >
                  <div className="font-semibold">Tech Pack Studio</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {project.techPack.styleCode} · {project.techPack.status}
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Database & Multi-Cloud Infrastructure Manager for Admins */}
        {(user.role === 'Super Admin' ||
          user.role === 'Institution Admin' ||
          user.role === 'Enterprise Team Member') && !offlineMode && (
          <div className="pt-2">
            <DatabaseInfrastructureManager />
          </div>
        )}

        {/* SWANOVA Website CMS, Pricing, Releases & Enquiry CRM */}
        {(user.role === 'Super Admin' ||
          user.role === 'Institution Admin') && !offlineMode && (
          <div className="pt-2">
            <SwanovaAdminConsole authFetch={authFetch} userRole={user.role} />
          </div>
        )}
      </div>
    </div>
  );
};
