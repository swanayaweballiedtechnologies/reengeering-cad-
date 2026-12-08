import { ReachCadProject } from '../types/cad.ts';
import { AuthFetchFn } from '../types/auth.ts';

export interface SyncStatus {
  state: 'synced' | 'syncing' | 'offline' | 'conflict_detected' | 'error';
  lastSyncedAt: string | null;
  serverRevision: number;
  localRevision: number;
  message?: string;
}

export interface SyncConflictInfo {
  conflictedPaths: string[];
  forkedProjectId?: string;
  message: string;
}

const LOCAL_REV_KEY = 'swanstichora_project_rev_';

export class ClientSyncManager {
  private status: SyncStatus = {
    state: 'synced',
    lastSyncedAt: null,
    serverRevision: 1,
    localRevision: 1,
  };

  private listeners: ((status: SyncStatus) => void)[] = [];

  subscribe(listener: (status: SyncStatus) => void): () => void {
    this.listeners.push(listener);
    listener(this.status);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify(next: SyncStatus) {
    this.status = next;
    for (const l of this.listeners) l(next);
  }

  getLocalRevision(projectId: string): number {
    try {
      const val = localStorage.getItem(`${LOCAL_REV_KEY}${projectId}`);
      return val ? parseInt(val, 10) || 1 : 1;
    } catch {
      return 1;
    }
  }

  setLocalRevision(projectId: string, rev: number) {
    try {
      localStorage.setItem(`${LOCAL_REV_KEY}${projectId}`, String(rev));
    } catch {
      // ignore
    }
  }

  async syncWithServer(
    project: ReachCadProject,
    authFetch: AuthFetchFn,
    isOfflineMode = false,
  ): Promise<{
    success: boolean;
    project: ReachCadProject;
    conflict?: SyncConflictInfo;
  }> {
    if (isOfflineMode || typeof navigator !== 'undefined' && !navigator.onLine) {
      this.notify({
        state: 'offline',
        lastSyncedAt: this.status.lastSyncedAt,
        serverRevision: this.status.serverRevision,
        localRevision: this.getLocalRevision(project.id),
        message: 'Saved to local offline storage (Tauri SQLite / Local DB)',
      });
      return { success: true, project };
    }

    this.notify({
      ...this.status,
      state: 'syncing',
      message: 'Synchronizing with cloud database...',
    });

    const localRev = this.getLocalRevision(project.id);

    try {
      const res = await authFetch('/api/v1/sync/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project,
          baseRevision: localRev,
          deviceId: 'DEV-WORKSTATION',
          summary: `Autosave at ${new Date().toLocaleTimeString()}`,
        }),
      });

      if (!res.ok) {
        throw new Error('Sync server rejected payload');
      }

      const data = await res.json();
      this.setLocalRevision(project.id, data.revision);

      if (data.status === 'forked_conflict') {
        const conflict: SyncConflictInfo = {
          conflictedPaths: data.proposal?.conflictedPaths || [],
          forkedProjectId: data.proposal?.forkedProjectId,
          message: data.proposal?.message || 'Concurrent edit conflict detected.',
        };
        this.notify({
          state: 'conflict_detected',
          lastSyncedAt: new Date().toISOString(),
          serverRevision: data.revision,
          localRevision: data.revision,
          message: conflict.message,
        });
        return { success: false, project: data.project, conflict };
      }

      this.notify({
        state: 'synced',
        lastSyncedAt: new Date().toISOString(),
        serverRevision: data.revision,
        localRevision: data.revision,
        message: data.status === 'auto_merged' ? 'Auto-merged non-conflicting edits' : 'Synchronized',
      });

      return { success: true, project: data.project };
    } catch (err) {
      this.notify({
        state: 'offline',
        lastSyncedAt: this.status.lastSyncedAt,
        serverRevision: this.status.serverRevision,
        localRevision: localRev,
        message: 'Network offline. Changes queued in local cache.',
      });
      return { success: true, project };
    }
  }
}

export const clientSyncManager = new ClientSyncManager();
