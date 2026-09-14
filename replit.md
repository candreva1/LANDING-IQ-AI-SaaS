# LANDING IQ AI

Arabic RTL SaaS platform for Algerian merchants to create AI-powered landing pages and online stores.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/landing-iq-ai` — deployable React/Vite marketing site and first product surface.
- `artifacts/api-server` — shared API service reserved for merchant/admin functionality.
- `lib/api-spec/openapi.yaml` — API contract source of truth when backend features are added.
- `lib/db/src/schema` — Drizzle schema source of truth when persistence is added.

## Architecture decisions

- The marketing site is a standalone React/Vite artifact at the root preview path.
- Arabic copy and RTL layout are first-class product requirements, not a later localization pass.
- The supplied LANDING IQ AI reference image is the visual source of truth for the marketing surface.
- Backend, merchant dashboard, and admin dashboard remain separate concerns for later implementation.
- Implement the platform one approved phase at a time. Test and report each phase before starting the next.
- The first existing account bootstraps the initial `ADMIN` role only when no administrator exists; all newly provisioned accounts default to `USER`.

## Product

- The first release surface introduces LANDING IQ AI to Algerian merchants with AI landing-page generation, store creation, templates, publishing, and wallet-based pricing.
- The initial web slice includes the Arabic marketing landing page, feature positioning, workflow explanation, pricing direction, and responsive CTA interactions.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
