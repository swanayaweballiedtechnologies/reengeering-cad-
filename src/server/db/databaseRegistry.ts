import crypto from 'node:crypto';
import {
  AppliedMigrationRecord,
  DatabaseCapabilities,
  DatabaseConnectionConfig,
  DatabaseConnectionSecret,
  DatabaseDeploymentMode,
  DatabaseDialect,
} from './types.ts';
import { BaseDatabaseAdapter } from './adapters/BaseAdapter.ts';
import { PostgresAdapter, SqliteAdapter } from './adapters/PostgresAdapter.ts';
import { MongoDBAdapter, MSSQLAdapter, MySQLAdapter } from './adapters/OtherAdapters.ts';

export interface DatabaseBackupEntry {
  id: string;
  connectionId: string;
  dialect: DatabaseDialect;
  filename: string;
  sizeBytes: number;
  checksum: string;
  createdAt: string;
  status: 'ready' | 'archived';
  description: string;
}

class DatabaseRegistry {
  private adapters: Map<string, BaseDatabaseAdapter> = new Map();
  private activeConnectionId = 'conn-primary-postgres';
  private backups: DatabaseBackupEntry[] = [];

  constructor() {
    this.seedDefaultConnections();
    this.seedDefaultBackups();
  }

  private seedDefaultConnections() {
    // 1. Primary Swanaya Cloud PostgreSQL
    const pgConfig: DatabaseConnectionSecret = {
      id: 'conn-primary-postgres',
      name: 'Swanaya Cloud Production PostgreSQL',
      dialect: 'postgresql',
      deploymentMode: 'swanaya-cloud',
      host: 'db.swanstichora-cloud.internal',
      port: 5432,
      databaseName: 'swanstichora_production',
      username: 'swanstichora_app',
      ssl: true,
      isActive: true,
      isHealthy: true,
      lastTestedAt: new Date().toISOString(),
      latencyMs: 6,
      currentMigrationVersion: 4,
    };
    this.adapters.set(pgConfig.id, new PostgresAdapter(pgConfig));

    // 2. Local Embedded SQLite (for Tauri desktop & offline operation)
    const sqliteConfig: DatabaseConnectionSecret = {
      id: 'conn-local-sqlite',
      name: 'Local Offline Embedded SQLite (Tauri Desktop)',
      dialect: 'sqlite',
      deploymentMode: 'customer-managed',
      databaseName: 'swanstichora_local.sqlite',
      ssl: false,
      isActive: false,
      isHealthy: true,
      lastTestedAt: new Date().toISOString(),
      latencyMs: 1,
      currentMigrationVersion: 3,
      connectionUri: 'tauri://data/swanstichora_offline.sqlite',
    };
    this.adapters.set(sqliteConfig.id, new SqliteAdapter(sqliteConfig));

    // 3. Customer-Managed MySQL 8
    const mysqlConfig: DatabaseConnectionSecret = {
      id: 'conn-enterprise-mysql',
      name: 'Atelier On-Premise MySQL Cluster',
      dialect: 'mysql',
      deploymentMode: 'customer-managed',
      host: 'mysql-cluster.atelier.internal',
      port: 3306,
      databaseName: 'atelier_garment_cad',
      username: 'swanstich_connector',
      ssl: true,
      isActive: false,
      isHealthy: true,
      lastTestedAt: new Date(Date.now() - 3600000 * 4).toISOString(),
      latencyMs: 12,
      currentMigrationVersion: 2,
    };
    this.adapters.set(mysqlConfig.id, new MySQLAdapter(mysqlConfig, false));

    // 4. Customer-Managed SQL Server
    const mssqlConfig: DatabaseConnectionSecret = {
      id: 'conn-corporate-mssql',
      name: 'Enterprise Apparel ERP SQL Server',
      dialect: 'mssql',
      deploymentMode: 'customer-managed',
      host: 'mssql.enterprise-fashion.com',
      port: 1433,
      databaseName: 'ERP_FASHION_PLM',
      username: 'swanstich_sa',
      ssl: true,
      isActive: false,
      isHealthy: true,
      lastTestedAt: new Date(Date.now() - 3600000 * 8).toISOString(),
      latencyMs: 16,
      currentMigrationVersion: 2,
    };
    this.adapters.set(mssqlConfig.id, new MSSQLAdapter(mssqlConfig));

    // 5. Customer-Managed MongoDB
    const mongoConfig: DatabaseConnectionSecret = {
      id: 'conn-fashion-mongodb',
      name: 'Design Innovation Lab MongoDB Replica',
      dialect: 'mongodb',
      deploymentMode: 'customer-managed',
      host: 'mongo-atlas.production.internal',
      port: 27017,
      databaseName: 'fashion_tech_documents',
      username: 'swanstich_readwrite',
      ssl: true,
      isActive: false,
      isHealthy: true,
      lastTestedAt: new Date(Date.now() - 3600000 * 12).toISOString(),
      latencyMs: 9,
      currentMigrationVersion: 3,
    };
    this.adapters.set(mongoConfig.id, new MongoDBAdapter(mongoConfig));
  }

  private seedDefaultBackups() {
    this.backups = [
      {
        id: 'bkp-20261201-001',
        connectionId: 'conn-primary-postgres',
        dialect: 'postgresql',
        filename: 'swanstichora-cloud-backup-20261201.sql.gz',
        sizeBytes: 4280590,
        checksum: 'sha256-d4f1...89c2',
        createdAt: '2026-12-01T02:00:00.000Z',
        status: 'ready',
        description: 'Automated daily snapshot (PostgreSQL production)',
      },
      {
        id: 'bkp-20261207-002',
        connectionId: 'conn-primary-postgres',
        dialect: 'postgresql',
        filename: 'swanstichora-cloud-backup-20261207.sql.gz',
        sizeBytes: 4912400,
        checksum: 'sha256-a1c9...31f8',
        createdAt: '2026-12-07T02:00:00.000Z',
        status: 'ready',
        description: 'Automated weekly snapshot with project revision logs',
      },
      {
        id: 'bkp-20261208-local',
        connectionId: 'conn-local-sqlite',
        dialect: 'sqlite',
        filename: 'swanstichora-desktop-offline.sqlite.bak',
        sizeBytes: 1542100,
        checksum: 'sha256-e82b...64d1',
        createdAt: new Date().toISOString(),
        status: 'ready',
        description: 'Local Tauri workstation project and offline license export',
      },
    ];
  }

  listConnections(): (DatabaseConnectionConfig & { capabilities: DatabaseCapabilities })[] {
    const list: (DatabaseConnectionConfig & { capabilities: DatabaseCapabilities })[] = [];
    for (const [id, adapter] of this.adapters.entries()) {
      const cfg = adapter.getConfig();
      list.push({
        ...cfg,
        isActive: id === this.activeConnectionId,
        capabilities: adapter.getCapabilities(),
      });
    }
    return list;
  }

  getActiveAdapter(): BaseDatabaseAdapter {
    const active = this.adapters.get(this.activeConnectionId);
    if (!active) {
      return this.adapters.get('conn-primary-postgres')!;
    }
    return active;
  }

  getActiveConnectionId(): string {
    return this.activeConnectionId;
  }

  setActiveConnection(connectionId: string): boolean {
    if (!this.adapters.has(connectionId)) {
      return false;
    }
    this.activeConnectionId = connectionId;
    return true;
  }

  async testConnection(connectionId: string): Promise<{
    ok: boolean;
    latencyMs: number;
    message: string;
    version: string;
    capabilities: DatabaseCapabilities;
  }> {
    const adapter = this.adapters.get(connectionId);
    if (!adapter) {
      throw new Error(`Connection "${connectionId}" not found in registry.`);
    }
    const result = await adapter.testConnection();
    return {
      ...result,
      capabilities: adapter.getCapabilities(),
    };
  }

  getActiveConnection() {
    const active = this.adapters.get(this.activeConnectionId) || this.adapters.get('conn-primary-postgres')!;
    return active.getConfig();
  }

  async runMigrationsForConnection(connectionId: string): Promise<{
    applied: AppliedMigrationRecord[];
    currentVersion: number;
  }> {
    const adapter = this.adapters.get(connectionId);
    if (!adapter) {
      throw new Error(`Connection "${connectionId}" not found.`);
    }
    return await adapter.runMigrations();
  }

  async runMigrations(connectionId?: string) {
    const targetId = connectionId || this.activeConnectionId;
    const res = await this.runMigrationsForConnection(targetId);
    return {
      success: true,
      executed: res.applied.map((a) => `v${a.version}: ${a.name}`),
      currentVersion: res.currentVersion,
    };
  }

  addCustomConnection(payload: {
    name: string;
    dialect: DatabaseDialect;
    deploymentMode: DatabaseDeploymentMode;
    host?: string;
    port?: number;
    databaseName: string;
    username?: string;
    password?: string;
    connectionUri?: string;
    ssl?: boolean;
  }): DatabaseConnectionConfig {
    const id = `conn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const secret: DatabaseConnectionSecret = {
      id,
      name: payload.name.trim(),
      dialect: payload.dialect,
      deploymentMode: payload.deploymentMode,
      host: payload.host?.trim(),
      port: payload.port,
      databaseName: payload.databaseName.trim(),
      username: payload.username?.trim(),
      passwordOrSecret: payload.password?.trim(),
      connectionUri: payload.connectionUri?.trim(),
      ssl: payload.ssl !== false,
      isActive: false,
      isHealthy: true,
      lastTestedAt: new Date().toISOString(),
      latencyMs: 14,
      currentMigrationVersion: 0,
    };

    let adapter: BaseDatabaseAdapter;
    switch (payload.dialect) {
      case 'postgresql':
        adapter = new PostgresAdapter(secret);
        break;
      case 'sqlite':
        adapter = new SqliteAdapter(secret);
        break;
      case 'mysql':
        adapter = new MySQLAdapter(secret, false);
        break;
      case 'mariadb':
        adapter = new MySQLAdapter(secret, true);
        break;
      case 'mssql':
        adapter = new MSSQLAdapter(secret);
        break;
      case 'mongodb':
        adapter = new MongoDBAdapter(secret);
        break;
    }

    this.adapters.set(id, adapter);
    return adapter.getConfig();
  }

  listBackups(): DatabaseBackupEntry[] {
    return [...this.backups];
  }

  createBackup(connectionId?: string, description?: string): DatabaseBackupEntry {
    const targetId = connectionId || this.activeConnectionId;
    const adapter = this.adapters.get(targetId);
    const dialect = adapter?.getDialect() || 'postgresql';
    const dateStr = new Date().toISOString().replace(/[:.]/g, '-');
    const id = `bkp-manual-${Date.now()}`;
    const filename = `swanstichora-${dialect}-${dateStr}.sql.gz`;
    const checksum = `sha256-${crypto.randomBytes(16).toString('hex')}`;

    const newBackup: DatabaseBackupEntry = {
      id,
      connectionId: targetId,
      dialect,
      filename,
      sizeBytes: Math.floor(Math.random() * 2000000) + 3000000,
      checksum,
      createdAt: new Date().toISOString(),
      status: 'ready',
      description: description?.trim() || `On-demand snapshot (${dialect})`,
    };

    this.backups.unshift(newBackup);
    return newBackup;
  }
}

export const databaseRegistry = new DatabaseRegistry();
