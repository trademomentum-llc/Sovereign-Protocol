# DESIGN.md

## Experience architecture

The primary workflow is **catalogue → primitive → functional output → visual context → export**.

- **Catalogue:** connectivity-sorted primitive rows with text search and category filtering. Selecting a row updates the inspector and chart selection.
- **Shared timeline:** real registry creation periods control cumulative graph state across every chart.
- **Chart workspace:** five template layouts remain separate pages selected by bottom tabs. The active chart exports independently.
- **Functional-output inspector:** incoming/outgoing relations, linked actions and mechanisms, recorded uplift, quarks, tags, clusters, metadata, and provenance.
- **Source disclosure:** import receipt and data-quality counts explain the limits of the registry.

The desktop layout docks catalogue, chart, and inspector where width permits. At narrower desktop widths the inspector becomes an overlay; on mobile both catalogue and inspector become fixed overlays. This keeps the chart available instead of compressing three columns into unreadable strips.

## Graph semantics

Each source relationship becomes a complete weighted path:

```text
Origin category → Source primitive → Relationship type → Target primitive → Output category
```

The recorded `strength` is the path value. Node IDs include their stage and stable source ID so identical primitive names cannot collapse distinct records. Duplicate relationships remain distinct paths. Missing endpoints are counted as quality issues rather than assigned fictional replacements.

The five renderers emphasize different questions:

1. **Arc:** directional connectivity between grouped primitive stages.
2. **Radial:** compact composition around a circular layout.
3. **Timeline:** period-by-period registry additions along a spine.
4. **Atlas:** dense alluvial comparison across all five stages.
5. **Comparison:** two-bank source/target comparison.

Chart selection emits a primitive ID to the application; it does not independently mutate application state. React owns the selected primitive, active tab, visible chart, filters, overlays, and theme.

## Time model

Primitive periods come from source creation dates. A relationship period is the later of its two endpoint dates, preventing an edge from appearing before either endpoint exists. Arc, Radial, Atlas, and Comparison include all relationships whose period is at or before the selected period. The Timeline renderer additionally retains per-period increments so registry growth remains visible.

The timeline label reports cumulative relationship count and cumulative strength, not a forecast or sampled metric.

## Functional-output semantics

For each primitive the API joins:

- outgoing and incoming relationship records;
- primitive actions and their linked mechanisms;
- non-empty mechanism `generates_uplift` values, deduplicated as recorded uplift;
- quarks, tags, cluster membership, metadata, and primitive provenance;
- in/out degree and incoming/outgoing strength totals.

If no mechanism-linked uplift exists, the inspector says so. Connectivity, total strength, and recorded uplift are visually and conceptually separate.

## Visual system

The interface uses a compact registry-instrument aesthetic: self-hosted sans-serif typography, tinted surfaces, cyan selection accents, and category-derived cyan/green/yellow/red/neutral series. Light and dark themes share the same semantic tokens. Geometry transitions are short and disabled or minimized for reduced-motion users.

On narrow screens the chart pans internally rather than widening the document. The mobile cue reads “Pan chart · tap a node.” Dense SVG marks remain keyboard-operable, and every primitive has an equivalent 96px catalogue button to avoid ambiguous overlapping hit areas. Fixed panels respect backdrop dismissal and Escape; bottom navigation accounts for device safe-area insets.

## Export and offline behavior

SVG export preserves vector geometry. PNG and JPG exports rasterize the active chart at export time. CSV export contains the complete catalogue, not only filtered rows, with columns for identity, category, degree, recorded uplift, and source.

The service worker immediately activates but does not cache HTML or API responses. This prevents stale registry facts or an offline shell from masquerading as current persistent data. Static build assets are cacheable because Vite content hashes identify their versions.

## Error and empty states

Loading, API failure with retry, empty search results, absent relationships, absent uplift, and missing database configuration are distinct states. No fallback dataset is substituted when the live registry cannot be read.
