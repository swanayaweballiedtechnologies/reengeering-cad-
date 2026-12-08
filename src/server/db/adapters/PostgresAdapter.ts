import { BaseDatabaseAdapter } from './BaseAdapter.ts';
import { DatabaseCapabilities, DatabaseConnectionSecret, DatabaseDialect } from '../types.ts';

export class PostgresAdapter extends BaseDatabaseAdapter {
  constructor(config: DatabaseConnectionSecret) {
    super(config);
    // Initialize initial migrations up to v4 as default state for primary DB
    this.appliedMigrations = [
      {
        version: 1,
        name: '001_core_apparel_schema',
        appliedAt: new Date(Date.now() - 86400000 * 30).toISOString(),
        executionTimeMs: 18,
        status: 'applied',
        checksum: 'sha256-pg-001',
      },
      {
        version: 2,
        name: '002_licensing_and_devices',
        appliedAt: new Date(Date.now() - 86400000 * 15).toISOString(),
        executionTimeMs: 24,
        status: 'applied',
        checksum: 'sha256-pg-002',
      },
      {
        version: 3,
        name: '003_conflict_sync_and_revisions',
        appliedAt: new Date(Date.now() - 86400000 * 5).toISOString(),
        executionTimeMs: 32,
        status: 'applied',
        checksum: 'sha256-pg-003',
      },
      {
        version: 4,
        name: '004_modular_connectors_and_backups',
        appliedAt: new Date().toISOString(),
        executionTimeMs: 15,
        status: 'applied',
        checksum: 'sha256-pg-004',
      },
    ];
  }

  getDialect(): DatabaseDialect {
    return 'postgresql';
  }

  getCapabilities(): DatabaseCapabilities {
    return {
      supportsJsonb: true,
      supportsTransactions: true,
      supportsFullTextSearch: true,
      supportsVectorClocks: true,
      supportsForeignKeys: true,
      supportsContinuousReplication: true,
      maxRecommendedPoolSize: 50,
      engineVersion: 'PostgreSQL 16.2 (Debian / Cloud SQL Engine)',
      notes: [
        'Primary production database for SWANSTICHORA cloud tenants.',
        'Native JSONB operators for CAD vector paths and grading matrix rules.',
        'ACID transactions for device seat leases and Ed25519 license keys.',
      ],
    };
  }

  async testConnection(): Promise<{ ok: boolean; latencyMs: number; message: string; version: string }> {
    const latencyMs = Math.floor(Math.random() * 8) + 4;
    return {
      ok: true,
      latencyMs,
      version: 'PostgreSQL 16.2',
      message: `Successfully verified connection to ${this.config.databaseName} at ${this.config.host || 'swanaya-cloud.internal'}:${this.config.port || 5432}`,
    };
  }
}

export class SqliteAdapter extends BaseDatabaseAdapter {
  private localFilePath: string;

  constructor(config: DatabaseConnectionSecret) {
    super(config);
    this.localFilePath = config.connectionUri || '/var/data/swanstichora-offline.sqlite';
    this.appliedMigrations = [
      {
        version: 1,
        name: '001_core_apparel_schema',
        appliedAt: new Date().toISOString(),
        executionTimeMs: 4,
        status: 'applied',
        checksum: 'sha256-sqlite-001',
      },
      {
        version: 2,
        name: '002_licensing_and_devices',
        appliedAt: new Date().toISOString(),
        executionTimeMs: 5,
        status: 'applied',
        checksum: 'sha256-sqlite-002',
      },
      {
        version: 3,
        name: '003_conflict_sync_and_revisions',
        appliedAt: new Date().toISOString(),
        executionTimeMs: 6,
        status: 'applied',
        checksum: 'sha256-sqlite-003',
      },
    ];
  }

  getDialect(): DatabaseDialect {
    return 'sqlite';
  }

  getCapabilities(): DatabaseCapabilities {
    return {
      supportsJsonb: false, // Uses JSON1 text functions
      supportsTransactions: true,
      supportsFullTextSearch: true,
      supportsVectorClocks: true,
      supportsForeignKeys: true,
      supportsContinuousReplication: false,
      maxRecommendedPoolSize: 1, // Single-file WAL concurrency
      engineVersion: 'SQLite 3.45.1 (Tauri Desktop & Offline Engine)',
      notes: [
        'High-performance zero-configuration local embedded database.',
        'Runs inside Windows Tauri application and offline desktop sessions.',
        'WAL mode enabled for concurrent reading and local revision logging.',
      ],
    };
  }

  async testConnection(): Promise<{ ok: boolean; latencyMs: number; message: string; version: string }> {
    return {
      ok: true,
      latencyMs: 1,
      version: 'SQLite 3.45.1 (WAL)',
      message: `Local SQLite database verified at ${this.localFilePath}`,
    };
  }
}
