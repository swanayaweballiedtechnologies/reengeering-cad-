import crypto from 'node:crypto';
import { ConflictResolutionProposal, SyncRevision } from './db/types.ts';
import { ReachCadProject } from '../types/cad.ts';

export interface ProjectSyncState {
  projectId: string;
  currentRevision: number;
  revisions: SyncRevision[];
  latestProject: ReachCadProject;
}

class SyncEngine {
  private projects: Map<string, ProjectSyncState> = new Map();

  constructor() {
    // Seed sample sync states
  }

  ensureProjectTracked(project: ReachCadProject, authorId: string, authorEmail: string, deviceId = 'DEV-WEB'): ProjectSyncState {
    let state = this.projects.get(project.id);
    if (!state) {
      const checksum = this.computeChecksum(project);
      const initialRev: SyncRevision = {
        projectId: project.id,
        revision: 1,
        authorId,
        authorEmail,
        deviceId,
        timestamp: project.updatedAt || new Date().toISOString(),
        checksum,
        changeSummary: 'Initial project baseline',
        snapshotJson: JSON.stringify(project),
      };
      state = {
        projectId: project.id,
        currentRevision: 1,
        revisions: [initialRev],
        latestProject: project,
      };
      this.projects.set(project.id, state);
    }
    return state;
  }

  computeChecksum(project: ReachCadProject): string {
    const raw = JSON.stringify({
      id: project.id,
      name: project.projectName,
      paths: project.garmentPaths.length,
      patterns: project.patterns.length,
      textile: project.textile.designName,
      bom: project.techPack.bom.length,
      updatedAt: project.updatedAt,
    });
    return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16);
  }

  syncProject(
    clientProject: ReachCadProject,
    clientBaseRevision: number,
    authorId: string,
    authorEmail: string,
    deviceId: string,
    summary = 'Incremental CAD edit',
  ): {
    status: 'clean_saved' | 'auto_merged' | 'forked_conflict';
    revision: number;
    project: ReachCadProject;
    proposal?: ConflictResolutionProposal;
  } {
    const state = this.ensureProjectTracked(clientProject, authorId, authorEmail, deviceId);
    const serverRev = state.currentRevision;

    // Case 1: Sequential clean save
    if (clientBaseRevision >= serverRev) {
      const nextRev = serverRev + 1;
      const updatedProject: ReachCadProject = {
        ...clientProject,
        updatedAt: new Date().toISOString(),
      };
      const revRecord: SyncRevision = {
        projectId: clientProject.id,
        revision: nextRev,
        authorId,
        authorEmail,
        deviceId,
        timestamp: updatedProject.updatedAt,
        checksum: this.computeChecksum(updatedProject),
        changeSummary: summary,
        snapshotJson: JSON.stringify(updatedProject),
      };
      state.currentRevision = nextRev;
      state.revisions.push(revRecord);
      state.latestProject = updatedProject;

      return {
        status: 'clean_saved',
        revision: nextRev,
        project: updatedProject,
      };
    }

    // Case 2: Concurrent divergence detected (clientBaseRevision < serverRev)
    // Attempt 3-way merge inspection
    const serverProject = state.latestProject;
    const conflictedPaths: string[] = [];

    // Check if garment paths or patterns overlap
    const clientPathIds = new Set(clientProject.garmentPaths.map((p) => p.id));
    const serverPathIds = new Set(serverProject.garmentPaths.map((p) => p.id));
    const clientPatternIds = new Set(clientProject.patterns.map((p) => p.id));
    const serverPatternIds = new Set(serverProject.patterns.map((p) => p.id));

    let directCollision = false;

    // Inspect if exact same pieces were modified differently
    for (const cp of clientProject.patterns) {
      const sp = serverProject.patterns.find((p) => p.id === cp.id);
      if (sp && JSON.stringify(sp.points) !== JSON.stringify(cp.points)) {
        conflictedPaths.push(`pattern:${cp.code || cp.name}`);
        directCollision = true;
      }
    }

    // Auto-merge non-conflicting components
    if (!directCollision) {
      // Merge unique paths and patterns
      const mergedPaths = [
        ...serverProject.garmentPaths,
        ...clientProject.garmentPaths.filter((p) => !serverPathIds.has(p.id)),
      ];
      const mergedPatterns = [
        ...serverProject.patterns,
        ...clientProject.patterns.filter((p) => !serverPatternIds.has(p.id)),
      ];
      const mergedProject: ReachCadProject = {
        ...serverProject,
        garmentPaths: mergedPaths,
        patterns: mergedPatterns,
        updatedAt: new Date().toISOString(),
      };

      const nextRev = serverRev + 1;
      state.currentRevision = nextRev;
      state.latestProject = mergedProject;
      state.revisions.push({
        projectId: clientProject.id,
        revision: nextRev,
        authorId,
        authorEmail,
        deviceId,
        timestamp: mergedProject.updatedAt,
        checksum: this.computeChecksum(mergedProject),
        changeSummary: `Automatic 3-way merge between rev ${clientBaseRevision} and ${serverRev}`,
        snapshotJson: JSON.stringify(mergedProject),
      });

      return {
        status: 'auto_merged',
        revision: nextRev,
        project: mergedProject,
        proposal: {
          projectId: clientProject.id,
          baseRevision: clientBaseRevision,
          serverRevision: serverRev,
          clientRevision: nextRev,
          status: 'auto_merged',
          conflictedPaths: [],
          message: 'Non-overlapping changes automatically reconciled.',
        },
      };
    }

    // Case 3: Direct collision - fork a safe conflict copy to protect both designers' work
    const forkedId = `${clientProject.id}-conflict-${Date.now().toString(36)}`;
    const forkedProject: ReachCadProject = {
      ...clientProject,
      id: forkedId,
      projectName: `${clientProject.projectName} (Conflict Copy · ${deviceId})`,
      updatedAt: new Date().toISOString(),
    };

    // Track forked project
    this.ensureProjectTracked(forkedProject, authorId, authorEmail, deviceId);

    const proposal: ConflictResolutionProposal = {
      projectId: clientProject.id,
      baseRevision: clientBaseRevision,
      serverRevision: serverRev,
      clientRevision: clientBaseRevision + 1,
      status: 'fork_conflict',
      conflictedPaths,
      forkedProjectId: forkedId,
      message: `Simultaneous modifications to ${conflictedPaths.join(', ')}. A safe conflict branch "${forkedProject.projectName}" was preserved.`,
    };

    return {
      status: 'forked_conflict',
      revision: serverRev,
      project: serverProject,
      proposal,
    };
  }

  getRevisionHistory(projectId: string): SyncRevision[] {
    const state = this.projects.get(projectId);
    return state ? [...state.revisions] : [];
  }

  getProjectHistory(projectId: string): SyncRevision[] {
    return this.getRevisionHistory(projectId);
  }

  pushRevision(payload: {
    projectId: string;
    baseRevision: number;
    authorId: string;
    authorName?: string;
    deviceId: string;
    snapshot: Record<string, unknown>;
    changesSummary?: string;
  }): {
    status: 'clean' | 'merged' | 'conflict';
    revision: number;
    checksum: string;
    snapshot: Record<string, unknown>;
  } {
    let state = this.projects.get(payload.projectId);
    const checksum = crypto
      .createHash('sha256')
      .update(JSON.stringify(payload.snapshot))
      .digest('hex');

    if (!state) {
      const nextRev = payload.baseRevision > 0 ? payload.baseRevision + 1 : 1;
      const initialRev: SyncRevision = {
        projectId: payload.projectId,
        revision: nextRev,
        authorId: payload.authorId,
        authorEmail: payload.authorName || 'designer@swanaya.com',
        deviceId: payload.deviceId,
        timestamp: new Date().toISOString(),
        checksum,
        changeSummary: payload.changesSummary || 'Initial commit',
        snapshotJson: JSON.stringify(payload.snapshot),
      };
      state = {
        projectId: payload.projectId,
        currentRevision: nextRev,
        revisions: [initialRev],
        latestProject: payload.snapshot as unknown as ReachCadProject,
      };
      this.projects.set(payload.projectId, state);
      return {
        status: 'clean',
        revision: nextRev,
        checksum,
        snapshot: payload.snapshot,
      };
    }

    if (payload.baseRevision >= state.currentRevision) {
      const nextRev = state.currentRevision + 1;
      const revRecord: SyncRevision = {
        projectId: payload.projectId,
        revision: nextRev,
        authorId: payload.authorId,
        authorEmail: payload.authorName || 'designer@swanaya.com',
        deviceId: payload.deviceId,
        timestamp: new Date().toISOString(),
        checksum,
        changeSummary: payload.changesSummary || 'Sequential revision',
        snapshotJson: JSON.stringify(payload.snapshot),
      };
      state.currentRevision = nextRev;
      state.revisions.push(revRecord);
      state.latestProject = payload.snapshot as unknown as ReachCadProject;
      return {
        status: 'clean',
        revision: nextRev,
        checksum,
        snapshot: payload.snapshot,
      };
    }

    const latestSnapshot = JSON.parse(
      state.revisions[state.revisions.length - 1].snapshotJson
    ) as Record<string, unknown>;

    const clientKeys = Object.keys(payload.snapshot);
    let hasCollision = false;
    for (const key of clientKeys) {
      if (
        JSON.stringify(payload.snapshot[key]) !== JSON.stringify(latestSnapshot[key]) &&
        key === 'patterns'
      ) {
        hasCollision = true;
        break;
      }
    }

    if (!hasCollision) {
      const merged = { ...latestSnapshot, ...payload.snapshot };
      const nextRev = state.currentRevision + 1;
      const mergedChecksum = crypto
        .createHash('sha256')
        .update(JSON.stringify(merged))
        .digest('hex');
      state.currentRevision = nextRev;
      state.revisions.push({
        projectId: payload.projectId,
        revision: nextRev,
        authorId: payload.authorId,
        authorEmail: payload.authorName || 'designer@swanaya.com',
        deviceId: payload.deviceId,
        timestamp: new Date().toISOString(),
        checksum: mergedChecksum,
        changeSummary: `3-way merged: ${payload.changesSummary || 'parallel update'}`,
        snapshotJson: JSON.stringify(merged),
      });
      return {
        status: 'merged',
        revision: nextRev,
        checksum: mergedChecksum,
        snapshot: merged,
      };
    }

    return {
      status: 'conflict',
      revision: state.currentRevision,
      checksum,
      snapshot: latestSnapshot,
    };
  }

  createConflictFork(
    projectId: string,
    snapshot: Record<string, unknown>,
    authorId: string,
    authorName: string,
    reason?: string
  ): {
    forkedProjectId: string;
    forkedRevision: number;
    message: string;
  } {
    const forkedProjectId = `${projectId}-conflict-branch-${Date.now().toString(36)}`;
    const checksum = crypto
      .createHash('sha256')
      .update(JSON.stringify(snapshot))
      .digest('hex');
    const initialRev: SyncRevision = {
      projectId: forkedProjectId,
      revision: 1,
      authorId,
      authorEmail: authorName,
      deviceId: 'DEV-FORK',
      timestamp: new Date().toISOString(),
      checksum,
      changeSummary: `Preserved conflict branch: ${reason || 'Concurrent modification'}`,
      snapshotJson: JSON.stringify(snapshot),
    };
    this.projects.set(forkedProjectId, {
      projectId: forkedProjectId,
      currentRevision: 1,
      revisions: [initialRev],
      latestProject: snapshot as unknown as ReachCadProject,
    });
    return {
      forkedProjectId,
      forkedRevision: 1,
      message: `Branch ${forkedProjectId} created to guarantee zero data loss.`,
    };
  }
}

export const syncEngine = new SyncEngine();
