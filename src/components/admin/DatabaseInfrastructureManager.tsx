import React, { useState, useEffect } from 'react';
import {
  Database,
  Server,
  Cloud,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  HardDrive,
  Download,
  ShieldCheck,
  Zap,
  ArrowRight,
  Play,
  Lock,
  Layers,
  Check,
} from 'lucide-react';
import {
  DatabaseCapabilities,
  DatabaseDeploymentMode,
  DatabaseDialect,
} from '../../server/db/types';

interface CapabilityCheckResult {
  ok: boolean;
  latencyMs: number;
  message: string;
  version: string;
  capabilities: DatabaseCapabilities;
}

interface DatabaseConnectionItem {
  id: string;
  name: string;
  dialect: DatabaseDialect;
  deployment: DatabaseDeploymentMode;
  host: string;
  database: string;
  isActive: boolean;
  lastHealthCheck?: string;
}

interface BackupRecord {
  id: string;
  connectionId: string;
  filename: string;
  sizeBytes: number;
  checksum: string;
  createdAt: string;
  description?: string;
}

export const DatabaseInfrastructureManager: React.FC = () => {
  const [connections, setConnections] = useState<DatabaseConnectionItem[]>([]);
  const [activeConnectionId, setActiveConnectionId] = useState<string>('conn-primary-postgres');
  const [selectedConnectionId, setSelectedConnectionId] = useState<string>('conn-primary-postgres');
  const [testResult, setTestResult] = useState<CapabilityCheckResult | null>(null);
  const [testing, setTesting] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [migrationLog, setMigrationLog] = useState<string[] | null>(null);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const res = await fetch('/api/v1/database/connections');
      if (res.ok) {
        const data = await res.json();
        setConnections(data.connections || []);
        if (data.activeConnectionId) {
          setActiveConnectionId(data.activeConnectionId);
        }
      }
      const bRes = await fetch('/api/v1/database/backups');
      if (bRes.ok) {
        const bData = await bRes.json();
        setBackups(bData.backups || []);
      }
    } catch (err) {
      console.warn('Failed to fetch database connections:', err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleTestConnection = async (id: string) => {
    setTesting(true);
    setTestResult(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/v1/database/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ connectionId: id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Connection check failed');
      setTestResult(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Connection test error');
    } finally {
      setTesting(false);
    }
  };

  const handleSwitchActive = async (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/v1/database/switch-active', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ connectionId: id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Switch failed');
      setActiveConnectionId(id);
      setSuccessMsg(`Switched active database to ${id}.`);
      loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Switch failed');
    }
  };

  const handleRunMigrations = async (id: string) => {
    setMigrating(true);
    setMigrationLog(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/v1/database/migrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ connectionId: id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Migration failed');
      setMigrationLog(data.executed || ['Schema already up to date.']);
      setSuccessMsg(`Successfully migrated ${data.executed?.length || 0} versions.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Migration error');
    } finally {
      setMigrating(false);
    }
  };

  const handleCreateBackup = async () => {
    setCreatingBackup(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/v1/database/backups/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ connectionId: activeConnectionId, triggeredBy: 'Super Admin Console' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Backup creation failed');
      setSuccessMsg(`Snapshot created: ${data.backup.filename}`);
      loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Backup creation error');
    } finally {
      setCreatingBackup(false);
    }
  };

  const selectedConn = connections.find((c) => c.id === selectedConnectionId) || connections[0];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="p-4 rounded-xl bg-[#171C28]/80 border border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-[#C8A96B]" />
            <h3 className="text-base font-bold text-white">
              Modular Database Connectors &amp; Multi-Cloud Architecture
            </h3>
          </div>
          <p className="text-xs text-white/60 mt-1">
            Seamlessly switch between Swanaya-hosted cloud PostgreSQL, offline local SQLite, or customer-managed MySQL, SQL Server &amp; MongoDB.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 transition-colors"
            title="Refresh database statuses"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={handleCreateBackup}
            disabled={creatingBackup}
            className="px-3.5 py-2 rounded-lg bg-[#C8A96B] text-black text-xs font-bold hover:opacity-90 transition-all flex items-center gap-1.5 shadow"
          >
            {creatingBackup ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <HardDrive className="w-3.5 h-3.5" />
            )}
            <span>Create Encrypted Snapshot</span>
          </button>
        </div>
      </div>

      {/* Messages */}
      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Grid: Connection List & Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Connections List */}
        <div className="lg:col-span-1 space-y-2">
          <span className="text-xs font-semibold text-white/70 uppercase tracking-wider block mb-2">
            Registered Connectors ({connections.length})
          </span>
          {connections.map((c) => {
            const isSelected = selectedConnectionId === c.id;
            const isActive = activeConnectionId === c.id;
            return (
              <button
                key={c.id}
                onClick={() => {
                  setSelectedConnectionId(c.id);
                  setTestResult(null);
                }}
                className={`w-full p-3.5 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'bg-white/[0.08] border-[#C8A96B] shadow-lg'
                    : 'bg-[#171C28]/60 border-white/5 hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white text-xs">{c.name}</span>
                  {isActive && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      ACTIVE
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-1.5 text-[11px] text-white/50">
                  <span className="uppercase font-mono text-[#8C9EFF]">{c.dialect}</span>
                  <span>•</span>
                  <span className="capitalize">{c.deployment.replace('_', ' ')}</span>
                </div>
                <div className="text-[10px] font-mono text-white/40 truncate mt-1">
                  {c.host}:{c.database}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Connector Detail & Actions */}
        {selectedConn && (
          <div className="lg:col-span-2 space-y-4">
            <div className="p-5 rounded-xl bg-[#171C28]/80 border border-white/10 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-base font-bold text-white">{selectedConn.name}</h4>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-white/10 text-white/80">
                      {selectedConn.dialect.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-xs text-white/50 mt-0.5">
                    Target Endpoint: <span className="font-mono text-white/80">{selectedConn.host} / {selectedConn.database}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {selectedConn.id !== activeConnectionId && (
                    <button
                      onClick={() => handleSwitchActive(selectedConn.id)}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
                    >
                      <ArrowRight className="w-3.5 h-3.5 text-[#C8A96B]" />
                      <span>Set as Active</span>
                    </button>
                  )}
                  <button
                    onClick={() => handleTestConnection(selectedConn.id)}
                    disabled={testing}
                    className="px-3 py-1.5 rounded-lg bg-[#8C9EFF]/20 hover:bg-[#8C9EFF]/30 text-[#8C9EFF] border border-[#8C9EFF]/40 text-xs font-semibold transition-colors flex items-center gap-1.5"
                  >
                    {testing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                    <span>Test Latency &amp; Capabilities</span>
                  </button>
                </div>
              </div>

              {/* Capability Matrix from Test */}
              {testResult && (
                <div className="p-4 rounded-xl bg-black/40 border border-white/10 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      Connectivity Verified · Latency: <span className="font-mono text-emerald-400 tabular-nums">{testResult.latencyMs}ms</span>
                    </span>
                    <span className="font-mono text-white/50 text-[11px]">{testResult.version}</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-white/5 text-xs">
                    {Object.entries(testResult.capabilities)
                      .filter(([, v]) => typeof v === 'boolean')
                      .map(([k, v]) => (
                        <div key={k} className="flex items-center justify-between p-2 rounded bg-white/[0.02]">
                          <span className="text-white/60 capitalize text-[11px]">{k.replace(/([A-Z])/g, ' $1')}</span>
                          <span className={`font-mono text-[10px] font-bold ${v ? 'text-emerald-400' : 'text-white/30'}`}>
                            {v ? 'SUPPORTED' : 'N/A'}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* Migrations Runner */}
              <div className="pt-2 border-t border-white/5 flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-white block">Schema Migrations</span>
                  <span className="text-[11px] text-white/50">Apparel core, licensing, sync vector clocks</span>
                </div>
                <button
                  onClick={() => handleRunMigrations(selectedConn.id)}
                  disabled={migrating}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
                >
                  {migrating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 text-[#C8A96B]" />}
                  <span>Run Migrations</span>
                </button>
              </div>

              {migrationLog && (
                <div className="p-3 rounded-lg bg-black/60 border border-white/5 font-mono text-[11px] text-emerald-400 space-y-1">
                  {migrationLog.map((log, i) => (
                    <div key={i}>✓ {log}</div>
                  ))}
                </div>
              )}
            </div>

            {/* Backups Catalog */}
            <div className="p-5 rounded-xl bg-[#171C28]/80 border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-white uppercase tracking-wider flex items-center gap-1.5">
                  <HardDrive className="w-4 h-4 text-[#C8A96B]" /> Automated Encrypted Snapshots
                </h4>
                <span className="text-xs text-white/40 font-mono">{backups.length} archived</span>
              </div>

              <div className="space-y-2">
                {backups.slice(0, 4).map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-lg bg-white/[0.02] border border-white/5 flex items-center justify-between text-xs"
                  >
                    <div className="space-y-0.5">
                      <span className="font-mono font-semibold text-white">{b.filename}</span>
                      <div className="flex items-center gap-2 text-[10px] text-white/40">
                        <span>{new Date(b.createdAt).toLocaleString()}</span>
                        <span>•</span>
                        <span>{(b.sizeBytes / 1024).toFixed(1)} KB</span>
                        <span>•</span>
                        <span className="text-emerald-400 font-mono">SHA256: {b.checksum.slice(0, 10)}...</span>
                      </div>
                    </div>
                    <button
                      onClick={() => alert(`Downloading verified backup ${b.filename}`)}
                      className="p-2 rounded bg-white/5 hover:bg-white/10 text-white/80 transition-colors"
                      title="Download Backup"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
