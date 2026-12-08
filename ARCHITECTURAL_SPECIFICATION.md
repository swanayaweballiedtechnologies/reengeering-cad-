# SWANOVA — Architecture & Technical Specifications
**Swanaya Media Enterprises** | Commercial Fashion CAD and Design Engineering Platform

## 1. Executive Summary & Architecture
SWANOVA is a commercial-grade, multi-platform fashion CAD and garment engineering platform engineered by Swanaya Media Enterprises. It provides parametric 2D pattern drafting, precise millimeter-based geometry transformations, multi-size nesting and grading, textile weave repetition, 3D garment draping, AI-powered design assistance, and conflict-aware offline/cloud synchronization.

## 2. Monorepo & Package Structure
- `apps/web`: React 19 + TypeScript Vite Single Page Application featuring glass vector UI aesthetics, 6 CAD studios, Sandbox branch promotion, and the Swanova Website / Admin CMS.
- `apps/desktop`: Tauri v2 desktop container targeting Windows (MSI/EXE/ZIP), macOS (Universal DMG/PKG), and Linux (Debian `.deb`, Fedora `.rpm`, AppImage) with native SQLite offline vaults.
- `apps/mobile`: Companion mobile architecture for iOS/iPadOS (`.ipa`, `.mobileconfig`) and Android (`.apk`, `.aab`) supporting fitting notes and measurement capture.
- `engines/cad-core-rust`: Rust geometric primitives (Point, Line, Arc, Circle, Bézier Curve, Spline, Polygon, Open/Closed Path) and operations (Transform, Trim, Mirror, Offset, Intersect, Split, Join) compiled via WebAssembly for sub-millisecond browser computation.
- `services/api`: Node.js Express REST API (`server.ts`) with Argon2id hashing, rotating JWT refresh tokens, rate limiting, and audit logging.
- `packages/project-format`: `.swanova` (.rcf) versioned project manifest and schema validation.
- `database/migrations`: Versioned relational schema migrations for PostgreSQL, SQLite, MySQL, MariaDB, and SQL Server.

## 3. Geometric Precision & CAD Bridge
The internal coordinate system operates strictly in millimeters with deterministic floating-point precision. The TypeScript-to-Rust CAD bridge ensures that every drawing tool (pen, curve handle, dart pivot, seam allowance offset) directly mutates immutable CAD geometry structures with full undo/redo state history and Sandbox branch segregation.

## 4. Compliance & Security
- **Authentication**: Secure email/password with Argon2id hashing, TOTP 2FA, and short-lived rotating JWT access tokens.
- **Licensing**: Ed25519 signed offline `.lic` certificates supporting strict 3-device seat enforcement and verified device transfer.
- **Data Sovereignty**: Supports Swanaya Cloud (PostgreSQL), Customer-Hosted DBs, and Air-Gapped Offline Desktop SQLite.
