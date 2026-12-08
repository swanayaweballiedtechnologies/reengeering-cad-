export type DatabaseDialect =
  | 'postgresql'
  | 'sqlite'
  | 'mysql'
  | 'mariadb'
  | 'mssql'
  | 'mongodb';

export type DatabaseDeploymentMode = 'swanaya-cloud' | 'customer-managed';

export interface DatabaseCapabilities {
  supportsJsonb: boolean;
  supportsTransactions: boolean;
  supportsFullTextSearch: boolean;
  supportsVectorClocks: boolean;
  supportsForeignKeys: boolean;
  supportsContinuousReplication: boolean;
  maxRecommendedPoolSize: number;
  engineVersion: string;
  notes: string[];
}

export interface DatabaseConnectionConfig {
  id: string;
  name: string;
  dialect: DatabaseDialect;
  deploymentMode: DatabaseDeploymentMode;
  host?: string;
  port?: number;
  databaseName: string;
  username?: string;
  ssl: boolean;
  isActive: boolean;
  isHealthy: boolean;
  lastTestedAt?: string;
  latencyMs?: number;
  currentMigrationVersion: number;
  readOnly?: boolean;
}

export interface DatabaseConnectionSecret extends DatabaseConnectionConfig {
  passwordOrSecret?: string;
  connectionUri?: string;
}

export interface MigrationScript {
  version: number;
  name: string;
  upSql: string;
  downSql: string;
  dialectSpecificOverrides?: Partial<Record<DatabaseDialect, string>>;
}

export interface AppliedMigrationRecord {
  version: number;
  name: string;
  appliedAt: string;
  executionTimeMs: number;
  status: 'applied' | 'failed' | 'rolled_back';
  checksum: string;
}

export interface SyncRevision {
  projectId: string;
  revision: number;
  authorId: string;
  authorEmail: string;
  deviceId: string;
  timestamp: string;
  checksum: string;
  changeSummary: string;
  snapshotJson: string;
}

export interface ConflictResolutionProposal {
  projectId: string;
  baseRevision: number;
  serverRevision: number;
  clientRevision: number;
  status: 'auto_merged' | 'fork_conflict' | 'server_accepted';
  conflictedPaths: string[];
  resolvedSnapshotJson?: string;
  forkedProjectId?: string;
  message: string;
}
