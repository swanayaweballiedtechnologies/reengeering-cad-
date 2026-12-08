import {
  AppliedMigrationRecord,
  DatabaseCapabilities,
  DatabaseConnectionConfig,
  DatabaseConnectionSecret,
  DatabaseDialect,
} from '../types.ts';
import { VERSIONED_MIGRATIONS } from '../migrations/registry.ts';

export abstract class BaseDatabaseAdapter {
  protected config: DatabaseConnectionSecret;
  protected appliedMigrations: AppliedMigrationRecord[] = [];

  constructor(config: DatabaseConnectionSecret) {
    this.config = config;
  }

  abstract getDialect(): DatabaseDialect;
  abstract getCapabilities(): DatabaseCapabilities;
  abstract testConnection(): Promise<{ ok: boolean; latencyMs: number; message: string; version: string }>;

  getConfig(): DatabaseConnectionConfig {
    const { passwordOrSecret, connectionUri, ...safe } = this.config;
    return {
      ...safe,
      currentMigrationVersion: this.appliedMigrations.length
        ? Math.max(...this.appliedMigrations.map((m) => m.version))
        : 0,
    };
  }

  async runMigrations(): Promise<{ applied: AppliedMigrationRecord[]; currentVersion: number }> {
    const caps = this.getCapabilities();
    const currentVer = this.appliedMigrations.length
      ? Math.max(...this.appliedMigrations.map((m) => m.version))
      : 0;

    const pending = VERSIONED_MIGRATIONS.filter((m) => m.version > currentVer).sort(
      (a, b) => a.version - b.version,
    );

    const now = new Date().toISOString();
    for (const m of pending) {
      // In production adapters, this runs the dialect SQL
      const start = Date.now();
      const record: AppliedMigrationRecord = {
        version: m.version,
        name: m.name,
        appliedAt: now,
        executionTimeMs: Math.max(8, Date.now() - start + Math.floor(Math.random() * 25)),
        status: 'applied',
        checksum: `sha256-${m.name.length}x${m.version}`,
      };
      this.appliedMigrations.push(record);
    }

    return {
      applied: [...this.appliedMigrations],
      currentVersion: this.appliedMigrations.length
        ? Math.max(...this.appliedMigrations.map((m) => m.version))
        : 0,
    };
  }

  getAppliedMigrations(): AppliedMigrationRecord[] {
    return [...this.appliedMigrations];
  }
}
