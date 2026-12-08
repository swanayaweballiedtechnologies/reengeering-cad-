import { MigrationScript } from '../types.ts';

export const VERSIONED_MIGRATIONS: MigrationScript[] = [
  {
    version: 1,
    name: '001_core_apparel_schema',
    upSql: `
      CREATE TABLE IF NOT EXISTS organizations (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        segment VARCHAR(32) NOT NULL DEFAULT 'Professional',
        status VARCHAR(32) NOT NULL DEFAULT 'active',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(64) PRIMARY KEY,
        full_name VARCHAR(128) NOT NULL,
        email VARCHAR(160) NOT NULL UNIQUE,
        role VARCHAR(32) NOT NULL,
        organization_id VARCHAR(64) NOT NULL REFERENCES organizations(id),
        status VARCHAR(32) NOT NULL DEFAULT 'active',
        email_verified BOOLEAN NOT NULL DEFAULT FALSE,
        password_hash TEXT,
        two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
        totp_secret TEXT,
        google_linked BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        last_login_at TIMESTAMPTZ
      );

      CREATE TABLE IF NOT EXISTS projects (
        id VARCHAR(64) PRIMARY KEY,
        organization_id VARCHAR(64) NOT NULL REFERENCES organizations(id),
        owner_id VARCHAR(64) NOT NULL REFERENCES users(id),
        project_name VARCHAR(255) NOT NULL,
        season VARCHAR(32) NOT NULL DEFAULT 'SS27',
        category VARCHAR(64) NOT NULL DEFAULT 'Women''s Wear',
        current_revision INT NOT NULL DEFAULT 1,
        project_payload JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `,
    downSql: `
      DROP TABLE IF EXISTS projects;
      DROP TABLE IF EXISTS users;
      DROP TABLE IF EXISTS organizations;
    `,
  },
  {
    version: 2,
    name: '002_licensing_and_devices',
    upSql: `
      CREATE TABLE IF NOT EXISTS licenses (
        id VARCHAR(64) PRIMARY KEY,
        organization_id VARCHAR(64) NOT NULL REFERENCES organizations(id),
        customer_name VARCHAR(128) NOT NULL,
        customer_email VARCHAR(160) NOT NULL,
        organization_name VARCHAR(255) NOT NULL,
        segment VARCHAR(32) NOT NULL DEFAULT 'Professional',
        license_type VARCHAR(32) NOT NULL DEFAULT 'lifetime',
        status VARCHAR(32) NOT NULL DEFAULT 'active',
        device_limit INT NOT NULL DEFAULT 3,
        issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMPTZ
      );

      CREATE TABLE IF NOT EXISTS devices (
        id VARCHAR(64) PRIMARY KEY,
        license_id VARCHAR(64) NOT NULL REFERENCES licenses(id),
        device_name VARCHAR(128) NOT NULL,
        platform VARCHAR(32) NOT NULL,
        device_public_key TEXT NOT NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'active',
        activated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS device_transfers (
        id VARCHAR(64) PRIMARY KEY,
        license_id VARCHAR(64) NOT NULL REFERENCES licenses(id),
        from_device_id VARCHAR(64) NOT NULL,
        to_device_id VARCHAR(64) NOT NULL,
        initiated_by_user_id VARCHAR(64) NOT NULL REFERENCES users(id),
        status VARCHAR(32) NOT NULL DEFAULT 'approved',
        reason TEXT,
        transferred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `,
    downSql: `
      DROP TABLE IF EXISTS device_transfers;
      DROP TABLE IF EXISTS devices;
      DROP TABLE IF EXISTS licenses;
    `,
  },
  {
    version: 3,
    name: '003_conflict_sync_and_revisions',
    upSql: `
      CREATE TABLE IF NOT EXISTS project_revisions (
        id VARCHAR(64) PRIMARY KEY,
        project_id VARCHAR(64) NOT NULL REFERENCES projects(id),
        revision_number INT NOT NULL,
        author_id VARCHAR(64) NOT NULL REFERENCES users(id),
        device_id VARCHAR(64) NOT NULL,
        change_summary TEXT NOT NULL,
        checksum VARCHAR(64) NOT NULL,
        snapshot JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (project_id, revision_number)
      );

      CREATE TABLE IF NOT EXISTS sync_conflicts (
        id VARCHAR(64) PRIMARY KEY,
        project_id VARCHAR(64) NOT NULL REFERENCES projects(id),
        base_revision INT NOT NULL,
        server_revision INT NOT NULL,
        client_revision INT NOT NULL,
        conflicted_paths JSONB NOT NULL,
        resolution_status VARCHAR(32) NOT NULL DEFAULT 'pending',
        resolved_by_user_id VARCHAR(64) REFERENCES users(id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        resolved_at TIMESTAMPTZ
      );
    `,
    downSql: `
      DROP TABLE IF EXISTS sync_conflicts;
      DROP TABLE IF EXISTS project_revisions;
    `,
  },
  {
    version: 4,
    name: '004_modular_connectors_and_backups',
    upSql: `
      CREATE TABLE IF NOT EXISTS database_connections (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(128) NOT NULL,
        dialect VARCHAR(32) NOT NULL,
        deployment_mode VARCHAR(32) NOT NULL DEFAULT 'swanaya-cloud',
        host VARCHAR(255),
        port INT,
        database_name VARCHAR(128) NOT NULL,
        username VARCHAR(128),
        ssl_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        is_active BOOLEAN NOT NULL DEFAULT FALSE,
        encrypted_secret TEXT,
        last_tested_at TIMESTAMPTZ,
        latency_ms INT,
        capabilities JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS database_backups (
        id VARCHAR(64) PRIMARY KEY,
        connection_id VARCHAR(64) NOT NULL,
        backup_type VARCHAR(32) NOT NULL DEFAULT 'automated',
        filename VARCHAR(255) NOT NULL,
        file_size_bytes BIGINT NOT NULL,
        checksum VARCHAR(64) NOT NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'completed',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `,
    downSql: `
      DROP TABLE IF EXISTS database_backups;
      DROP TABLE IF EXISTS database_connections;
    `,
  },
  {
    version: 5,
    name: '005_swanova_website_cms_and_enquiries',
    upSql: `
      CREATE TABLE IF NOT EXISTS swanova_enquiries (
        id VARCHAR(64) PRIMARY KEY,
        full_name VARCHAR(120) NOT NULL,
        organization VARCHAR(160) NOT NULL,
        email VARCHAR(160) NOT NULL,
        whatsapp_number VARCHAR(40) NOT NULL,
        country VARCHAR(80) NOT NULL,
        category VARCHAR(64) NOT NULL,
        message TEXT NOT NULL,
        consent_accepted BOOLEAN NOT NULL DEFAULT TRUE,
        status VARCHAR(32) NOT NULL DEFAULT 'new',
        internal_notes TEXT DEFAULT '',
        email_dispatched BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS swanova_pricing_plans (
        id VARCHAR(32) PRIMARY KEY,
        name VARCHAR(64) NOT NULL,
        tagline VARCHAR(255) NOT NULL,
        badge_text VARCHAR(64) NOT NULL,
        device_limit INT NOT NULL DEFAULT 3,
        monthly_label VARCHAR(64) NOT NULL,
        annual_label VARCHAR(64) NOT NULL,
        perpetual_label VARCHAR(64) NOT NULL,
        features_json JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS swanova_releases (
        platform_id VARCHAR(32) PRIMARY KEY,
        platform_name VARCHAR(64) NOT NULL,
        architectures VARCHAR(64) NOT NULL,
        version VARCHAR(32) NOT NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'coming_soon',
        download_url TEXT DEFAULT '',
        requirements TEXT NOT NULL,
        release_notes TEXT NOT NULL,
        install_steps_json JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS swanova_site_config (
        id VARCHAR(32) PRIMARY KEY,
        hero_headline VARCHAR(160) NOT NULL,
        hero_subheadline TEXT NOT NULL,
        about_summary TEXT NOT NULL,
        contact_email VARCHAR(160) NOT NULL,
        whatsapp_number VARCHAR(40) NOT NULL,
        instagram_handle VARCHAR(64) NOT NULL,
        analytics_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `,
    downSql: `
      DROP TABLE IF EXISTS swanova_site_config;
      DROP TABLE IF EXISTS swanova_releases;
      DROP TABLE IF EXISTS swanova_pricing_plans;
      DROP TABLE IF EXISTS swanova_enquiries;
    `,
  },
];
