# CHANGELOG.md

## 1.0.0 — 2026-12-26

### Source and persistence

- Verified the uploaded SQLite registry with an integrity check and SHA-256 receipt.
- Imported all 13 tables and 262 rows into a canonical JSON snapshot and MySQL/Drizzle schema.
- Added transactional canonical reinitialization and lazy live database access.
- Added an explicit missing-database guard so the production shell can start during provisioning.

### Functional catalogue

- Added a live tRPC catalogue snapshot with no mock-data fallback.
- Catalogued all 71 primitives with search, category filters, source details, and quality disclosures.
- Cross-referenced incoming/outgoing relationships, actions, mechanisms, recorded uplift, quarks, tags, clusters, metadata, and provenance.
- Kept malformed-looking, duplicate, and isolated source records visible as registry facts.

### Visualization and export

- Adapted Arc, Radial, Timeline, Atlas, and Comparison renderers to real registry paths.
- Added cumulative real-date snapshots synchronized across all five layouts.
- Added pointer, touch, Enter, and Space chart-node selection.
- Preserved theme switching, geometric transitions, bottom tabs, and SVG/PNG/JPG image export.
- Added complete-catalogue CSV export.
- Corrected dense Atlas spacing, empty timeline segments, tab-to-renderer mapping, and chart panel stacking.

### Responsive and installable shell

- Added desktop docked panels and mobile fixed catalogue/inspector overlays.
- Added safe-area padding, internal mobile chart panning, Escape dismissal, reduced-motion support, and visible focus states.
- Enforced 44px minimum HTML UI controls, retained keyboard-operable chart marks with equivalent 96px catalogue buttons, and added the mobile theme icon.
- Added standalone PWA metadata, application icons, and a service worker that never caches API or HTML responses.

### Reliability and security

- Added correlated API access/error telemetry and browser error collection through the backend scaffold.
- Updated Hono Node server to 2.1.3, Vite to 6.4.6, and source-map-js to 1.2.2 using targeted non-forced changes.
- Reduced the production dependency audit to zero vulnerabilities; removed all high and critical development findings.
- Verified typecheck, production build, cold start, live read-back, no-database behavior, PWA control, chart geometry, exports, keyboard flows, and 375/768/1024/1440px layouts.
