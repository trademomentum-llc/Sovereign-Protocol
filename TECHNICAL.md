# TECHNICAL.md

## Runtime and stack

- React 19, TypeScript 5.9, Vite 6.4.6, and Tailwind-compatible utility foundations with project-specific CSS.
- Hono on `@hono/node-server` 2.1.3.
- tRPC 11.8 with SuperJSON and TanStack React Query.
- Drizzle ORM with MySQL/mysql2 in `planetscale` relation mode.
- SVG geometry and `requestAnimationFrame` transitions adapted from the selected Sankey Studio template.
- Production bundle: `dist/public` for browser assets and `dist/boot.js` for the server; Node.js 20+.

## Project map

```text
api/
  boot.ts                 Hono entry, tRPC, logging, static production serving
  queries/catalog.ts      Registry reads and functional-output derivation
  queries/connection.ts   Lazy Drizzle connection and missing-DB guard
  router.ts               Public ping and catalogue snapshot procedures
contracts/source.ts      Immutable source import receipt
db/schema.ts             Thirteen registry tables
db/seed-data.json        Canonical 262-row source snapshot
db/seed.ts               Transactional registry reinitialization
src/App.jsx              Application workflow and responsive panels
src/flow-data.ts         Registry-to-five-stage graph transformation
src/charts.js            Five SVG renderers, timeline, selection, image export
src/providers/trpc.tsx   Typed API client
src/style.css            Responsive visual system and accessibility states
public/                  Manifest, icons, service worker, self-hosted font assets
```

## Source import receipt

| Field | Value |
| --- | --- |
| Source | `primitives.db` |
| Bytes | 249856 |
| SHA-256 | `4e05d44f34771d3176500d26e249f932d4dad15275df7acb63299d2124ed6b9f` |
| SQLite integrity | `ok` |
| Imported tables | 13 |
| Imported rows | 262 |

The source was profiled read-only. Canonical JSON uses schema-aligned property names while preserving the original records. Source timestamps remain strings because their original precision and format vary.

## Persistence model

Tables: `categories`, `primitives`, `relationships`, `quarks`, `actions`, `mechanisms`, `mechanism_actions`, `clusters`, `cluster_members`, `tags`, `primitive_tags`, `primitive_metadata`, and `provenance`.

Runtime reads use Drizzle select APIs. Link tables use composite primary keys. `db/seed.ts` deletes existing registry rows in dependency-safe order and inserts the canonical snapshot in a transaction; it is an administrative reset, not a user-facing mutation API.

The production server can start before `DATABASE_URL` is provisioned. The static shell and ping remain available; `getDb()` throws an explicit configuration error only when data is requested. `APP_ID` and `APP_SECRET` remain platform-required production environment values.

## API and derivation

`catalog.snapshot` reads all registry tables once and returns source receipt, summary, quality counts, periods, categories, primitives, relationships, mechanisms, actions, and one functional-output object per primitive.

Derivation is performed with maps keyed by stable source IDs. Recorded uplift is the deduplicated set of non-empty `generates_uplift` values reachable through:

```text
primitive → action → mechanism_action → mechanism → generates_uplift
```

Quality checks include unresolved relationship endpoints, isolated primitives, duplicate excess counts, malformed-looking serialized primitive rows, and missing action/mechanism links. No record is silently removed by these checks.

## Browser data transformation

`buildFlowData` creates stage-qualified node IDs and one complete path per relationship. Relationship period is `max(source.createdAt, target.createdAt)` by date. The cumulative filter is `relationship.period <= selectedPeriod`.

Atlas node spacing is bounded by the largest column size, preventing negative scale or negative rectangle dimensions. Empty timeline segments are skipped to avoid non-numeric geometry. Displayed tab indices are mapped explicitly to renderer indices because their orders differ.

## PWA and caching

Production registers `/sw.js`; development does not. Navigations and `/api/` requests use network-only handling. Hashed static assets and stable icons/fonts may be cached. The manifest uses standalone display and includes 192px and 512px icons.

## Commands and environment

```bash
npm install
npx tsx db/seed.ts        # destructive canonical registry reinitialization
npm run dev -- --host 0.0.0.0 --port 3000
npm run check
npm run build
PORT=3000 npm start
```

Required for live catalogue reads: `DATABASE_URL`. Platform values are documented in `.env.example`; real `.env` files are excluded from source snapshots. Do not commit credentials.

## Telemetry

Every non-log API request receives a UUID in `X-Request-ID`. Access logs record method, path, response status, and duration. Unhandled request errors are logged with stack traces server-side while callers receive a generic response. Browser errors can be posted to the size-limited `/api/log` route. Sandbox logs are written to `/tmp/kimi-logs/app.log`.

## Verification record — 2026-12-26

- `npm run check`: passed.
- `npm run build`: passed; Vite production assets and bundled `dist/boot.js` generated.
- Production cold start: passed; ping and catalogue read-back returned 200.
- Production read-back: 71 primitives, 31 relationships, 71 functional outputs, 4 periods, strength 213.
- Missing-database start: shell 200, ping 200, explicit catalogue error, process still running.
- PWA: manifest/service worker/icons returned 200; service worker active and controlling a reloaded production page.
- Chart geometry across five views: no NaN attributes or negative dimensions; one selected tab; no document overflow.
- Clean 375px chart: 109 visible paths, document width 375, no faint-flow artifact after settled render.
- Responsive target audit at 375/768/1024/1440px: zero visible HTML UI controls below 44px; dense SVG marks retain keyboard operation and equivalent 96px catalogue buttons.
- Exports: CSV 72 rows × 8 columns; valid non-empty SVG, PNG, and JPG.
- Production dependency audit: 0 vulnerabilities.

## Residual development-only advisories

The full audit reports seven moderate findings in development tooling: the Hono development server's transitive Node 1.x/minimatch chain and drizzle-kit's legacy esbuild-kit/esbuild chain. No high or critical findings remain. The production audit is clean. Do not use `npm audit fix --force`: its proposed breaking downgrades/upgrades are not an acceptable automatic remediation. Reassess compatible upstream releases during maintenance.
