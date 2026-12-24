# MiraLabs Engineering Rules & Boundaries (AGENTS.md)

## 1. Core Mandate & Architecture Overview
* Project Name: `laundromat-ops` | Monorepo Package Scope: `@laundro/*`
* Architecture: Modular Monolith using Hexagonal Architecture (Ports and Adapters).
* Workspace: Monorepo managed via `pnpm` and `Turborepo`.
* Core Stack: Next.js (App Router), Drizzle ORM, Supabase (PostgreSQL, Auth, Storage).
* Design Principle: High cohesion within modules, loose coupling between modules, and strict boundary isolation.

## 2. Strict Dependency Boundaries (Non-Negotiable)
1. Domain Layer Isolation:
   * Files in `packages/modules/*/domain/**` (and `packages/modules/*/src/domain/**`) MUST NEVER import Next.js, React, Drizzle, `@supabase/*`, or third-party I/O SDKs.
   * Allowed dependencies: `@laundro/kernel` and `zod` only. Pure business rules, domain entities, and domain errors reside here.
2. Application Layer Isolation:
   * Files in `packages/modules/*/application/**` (and `packages/modules/*/src/application/**`) MUST ONLY depend on its own `domain/`, `@laundro/kernel`, and `@laundro/ports`.
   * Application use-cases MUST NEVER import from `packages/adapters/*` or any external infrastructure library.
3. Cross-Module Boundaries:
   * Module-to-module communication MUST go exclusively through the target module's public entry point (`packages/modules/<name>/index.ts` or `packages/modules/<name>/src/index.ts`) or via the `EventBusPort`.
   * NEVER deep-import internal files from another module (e.g., importing from `../other-module/domain/entity` is prohibited).
4. Composition Root Exclusivity:
   * All concrete adapter instantiations and dependency injection wiring MUST reside exclusively inside `apps/web/lib/container.ts`.

## 3. Multi-Tenant & Financial Integrity Rules
1. Multi-Tenant Isolation:
   * Every database query (read or write) on tenant-owned resources MUST accept `TenantContext { orgId, userId, role }` and enforce `.where(eq(table.orgId, orgId))`.
   * Never trust client-supplied tenant identifiers without contextual verification.
2. Monetary Values (Satang Standard):
   * NEVER use `float`, `double`, or `numeric` floating strings in application or domain layers.
   * Money values MUST always be stored and calculated as integer satang (`amount_satang: integer` / `bigint`, 1 THB = 100 satang).
   * Formatting to decimal THB strings (e.g., `฿1,250.00`) is strictly reserved for the presentation layer (UI).
3. Error Masking & Boundary Encapsulation:
   * Infrastructure-level exceptions (e.g., Supabase `PostgrestError`, S3 failures, network timeouts) MUST NEVER leak into the application or UI layers.
   * Adapters MUST catch low-level errors and transform them into semantic `AppError` subclasses defined in `@laundro/kernel`.

## 4. Media & PWA Rules
1. Client-Side Image Pre-Processing:
   * Images MUST be compressed client-side before calling `StoragePort.upload()`.
   * Standard: `browser-image-compression` to WebP format, maximum dimension width 1280px, target size <= 200KB.
2. Storage Key Hierarchy:
   * All assets MUST be stored in the private bucket `shop-media` following this exact key template:
     `{orgId}/{branchId}/{module}/{yyyy-mm}/{uuid}.webp`
3. Hardware & Platform Abstraction:
   * Hardware access (Camera, QR Scanner, Geolocation) MUST be executed via the `DevicePort` interface.
   * Direct invocation of browser `navigator.mediaDevices` or `navigator.geolocation` inside React UI components is forbidden, preserving pluggability for LINE LIFF SDK or native shells.
