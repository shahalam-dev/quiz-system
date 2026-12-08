# Project: SvelteKit SQLite Quiz Platform

## Stack & Invariants
- Frontend & Backend: SvelteKit (Runes mode `svelte@5`), TypeScript (Strict).
- Database: SQLite via `better-sqlite3` and Drizzle ORM.
- Schema Validation: Zod.
- Testing: Vitest for unit/schema tests, Playwright for E2E.

## Architectural Rules
1. Never execute raw SQL queries; use Drizzle ORM schemas in `src/lib/server/db/schema.ts`.
2. All incoming quiz payloads must pass `QuizImportSchema` before being persisted.
3. Keep server-only operations strictly in `+page.server.ts` or `src/lib/server/`.
4. Runes only: Do not use legacy Svelte 4 reactivity syntax (`let:`, `$:`, `export let`).

## Feedback & Verification Commands
- Lint & Typecheck: `pnpm check`
- Fast Unit Tests: `pnpm test:unit`
- Database Migrations: `pnpm drizzle-kit generate && pnpm drizzle-kit push`