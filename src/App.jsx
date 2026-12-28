import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Braces,
  Database,
  Download,
  Layers3,
  MoonStar,
  Network,
  PanelLeft,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { mountCharts } from "./charts.js";
import { buildFlowData, categoryName, getPeriodLabel } from "./flow-data";
import { trpc } from "@/providers/trpc";

const views = [
  { id: 1, chart: 1, name: "Arc flow", short: "Arc", description: "Categories converge through primitive relationships into functional targets." },
  { id: 5, chart: 5, name: "Radial composition", short: "Radial", description: "Trace how source categories and primitives combine through recorded relation types." },
  { id: 2, chart: 2, name: "Timeline spine", short: "Timeline", description: "Compare cumulative category weight across the registry’s dated snapshots." },
  { id: 3, chart: 3, name: "Alluvial atlas", short: "Atlas", description: "Cross-reference origin, source primitive, relationship and output category." },
  { id: 4, chart: 4, name: "Two-bank comparison", short: "Compare", description: "Read origin categories against their source primitive and relation pairs." },
];

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

export default function App() {
  const snapshotQuery = trpc.catalog.snapshot.useQuery(undefined, { retry: 1, refetchOnWindowFocus: false });
  const snapshot = snapshotQuery.data;
  const [selectedId, setSelectedId] = useState("BH-01");
  const [activeView, setActiveView] = useState(0);
  const [period, setPeriod] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [qualityOpen, setQualityOpen] = useState(false);
  const mounted = useRef(false);

  useEffect(() => {
    if (!snapshot || mounted.current) return;
    mounted.current = true;
    window.FLOW_DATA = buildFlowData(snapshot);
    setPeriod(snapshot.periods.at(-1)?.id ?? "");
    if (!snapshot.primitives.some((primitive) => primitive.id === selectedId)) {
      setSelectedId(snapshot.primitives[0]?.id ?? "");
    }
    mountCharts();
  }, [snapshot]);

  useEffect(() => {
    const onSelect = (event) => {
      setSelectedId(event.detail);
      setInspectorOpen(true);
      setCatalogOpen(false);
    };
    const onView = (event) => setActiveView(event.detail);
    const onPeriod = (event) => setPeriod(event.detail);
    const onKey = (event) => {
      if (event.key === "Escape") {
        setCatalogOpen(false);
        setInspectorOpen(false);
      }
    };
    window.addEventListener("flow-select", onSelect);
    window.addEventListener("flow-view", onView);
    window.addEventListener("flow-period", onPeriod);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("flow-select", onSelect);
      window.removeEventListener("flow-view", onView);
      window.removeEventListener("flow-period", onPeriod);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const outputById = useMemo(
    () => new Map(snapshot?.functionalOutputs.map((output) => [output.primitiveId, output]) ?? []),
    [snapshot],
  );
  const selected = snapshot?.primitives.find((primitive) => primitive.id === selectedId);
  const selectedOutput = outputById.get(selectedId);
  const filteredPrimitives = useMemo(() => {
    if (!snapshot) return [];
    const query = search.trim().toLowerCase();
    return snapshot.primitives
      .filter((primitive) => category === "all" || String(primitive.categoryId) === category)
      .filter((primitive) => {
        if (!query) return true;
        const output = outputById.get(primitive.id);
        return [primitive.id, primitive.name, primitive.description, ...(output?.tags ?? [])]
          .join(" ")
          .toLowerCase()
          .includes(query);
      })
      .sort((a, b) => {
        const degreeDifference = (outputById.get(b.id)?.metrics.degree ?? 0) - (outputById.get(a.id)?.metrics.degree ?? 0);
        return degreeDifference || a.name.localeCompare(b.name);
      });
  }, [snapshot, search, category, outputById]);

  const selectPrimitive = (id) => {
    setSelectedId(id);
    setInspectorOpen(true);
    setCatalogOpen(false);
  };

  const exportCatalog = () => {
    if (!snapshot) return;
    const rows = snapshot.primitives.map((primitive) => {
      const output = outputById.get(primitive.id);
      return [
        primitive.id,
        primitive.name,
        categoryName(snapshot, primitive),
        primitive.description,
        output?.metrics.inDegree ?? 0,
        output?.metrics.outDegree ?? 0,
        (output?.recordedUplift ?? []).join(" | "),
        primitive.source,
      ];
    });
    const header = ["id", "name", "category", "description", "in_degree", "out_degree", "recorded_uplift", "source"];
    const csv = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), "primitive-catalog.csv");
    const status = document.getElementById("export-status");
    if (status) {
      status.textContent = `Exported ${rows.length} catalogued primitives`;
      setTimeout(() => { status.textContent = ""; }, 4000);
    }
  };

  if (snapshotQuery.isLoading) {
    return <div className="app-state"><Network size={34} /><p className="state-kicker">SOVEREIGN FLOW ATLAS</p><h1>Reading the verified registry</h1><p>Cross-referencing primitives, relations and recorded outputs…</p></div>;
  }

  if (snapshotQuery.isError || !snapshot) {
    return <div className="app-state error-state"><Database size={34} /><p className="state-kicker">REGISTRY UNAVAILABLE</p><h1>The source of truth could not be read</h1><p>No fallback dataset has been substituted. Reconnect and retry the live query.</p><button className="primary-button" onClick={() => snapshotQuery.refetch()}>Retry registry query</button></div>;
  }

  const view = views[activeView];
  const qualityRows = [
    ["Orphaned relations", snapshot.quality.orphanRelationships],
    ["Duplicate relations", snapshot.quality.duplicateRelationships],
    ["Duplicate primitive names", snapshot.quality.duplicatePrimitiveNames],
    ["Malformed-looking records", snapshot.quality.malformedPrimitiveRecords],
    ["Isolated primitives", snapshot.quality.isolatedPrimitives],
    ["Mechanisms without actions", snapshot.quality.mechanismsWithoutAction],
  ];

  return <>
    <header className="global-controls">
      <div className="topbar">
        <div className="brand-lockup">
          <svg className="brand-mark" viewBox="0 0 40 40" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="20" cy="20" r="4"/><path d="M20 3v9M20 28v9M3 20h9M28 20h9M8 8l6.5 6.5M25.5 25.5L32 32M32 8l-6.5 6.5M14.5 25.5L8 32"/></g></svg>
          <div><strong>SOVEREIGN</strong><span>FLOW ATLAS</span></div>
        </div>
        <div className="registry-proof"><span className="live-dot"/>Live registry<span>{snapshot.summary.primitives} primitives · {snapshot.summary.relationships} relations</span></div>
        <div className="header-actions">
          <button className="icon-text-button mobile-catalog-button" onClick={() => { setCatalogOpen(!catalogOpen); setInspectorOpen(false); }} aria-expanded={catalogOpen}><PanelLeft size={17}/><span>Catalog</span></button>
          <button className="icon-text-button" onClick={exportCatalog} title="Download the complete catalog as CSV"><Download size={17}/><span>Catalog CSV</span></button>
          <button id="theme-toggle" aria-label="Switch to dark mode" title="Switch to dark mode"><MoonStar size={17}/><span>Dark mode</span></button>
        </div>
      </div>
      <div className="timeline">
        <div className="time-summary"><label htmlFor="global-month">Registry timeline <span>Cumulative snapshots · all views synchronised</span></label><output id="global-value" htmlFor="global-month"></output></div>
        <input id="global-month" type="range" min="1" max={snapshot.periods.length} step="1" defaultValue={snapshot.periods.length} aria-label="Cumulative registry snapshot for all charts" />
        <div className="ticks" aria-hidden="true">{snapshot.periods.map((item) => <span key={item.id}>{getPeriodLabel(item.id)}</span>)}</div>
      </div>
    </header>

    {(catalogOpen || inspectorOpen) && <button className="panel-backdrop" aria-label="Close open panel" onClick={() => { setCatalogOpen(false); setInspectorOpen(false); }}/>}

    <main>
      <aside className={`catalog-panel ${catalogOpen ? "is-open" : ""}`} aria-label="Primitive catalog">
        <div className="panel-heading"><div><p className="panel-kicker">CATALOGUE / 01</p><h2>Primitive index</h2></div><button className="panel-close" onClick={() => setCatalogOpen(false)} aria-label="Close catalog"><X size={19}/></button></div>
        <label className="search-field"><Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search ID, name, tag…" aria-label="Search primitives"/>{search && <button onClick={() => setSearch("")} aria-label="Clear search"><X size={15}/></button>}</label>
        <select className="category-filter" value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter by category"><option value="all">All {snapshot.summary.categories} categories</option>{snapshot.categories.map((item) => <option value={String(item.id)} key={item.id}>{item.name}</option>)}</select>
        <div className="catalog-count"><span>{filteredPrimitives.length} shown</span><span>Sorted by weighted connectivity</span></div>
        <div className="catalog-list">
          {filteredPrimitives.map((primitive) => {
            const output = outputById.get(primitive.id);
            return <button key={primitive.id} className={`catalog-item ${selectedId === primitive.id ? "is-selected" : ""}`} onClick={() => selectPrimitive(primitive.id)}>
              <span className="catalog-item-top"><code>{primitive.id}</code><span>{output?.metrics.degree ?? 0}°</span></span>
              <strong>{primitive.name}</strong>
              <span className="catalog-item-category">{categoryName(snapshot, primitive)}</span>
            </button>;
          })}
          {!filteredPrimitives.length && <div className="empty-list"><Braces size={22}/><strong>No primitives match</strong><p>Clear the search or select another category.</p><button onClick={() => { setSearch(""); setCategory("all"); }}>Reset filters</button></div>}
        </div>
        <div className="quality-block">
          <button className="quality-toggle" onClick={() => setQualityOpen(!qualityOpen)} aria-expanded={qualityOpen}><ShieldCheck size={16}/><span>Source & quality</span><span>{snapshot.quality.orphanRelationships === 0 ? "References valid" : "Review required"}</span></button>
          {qualityOpen && <div className="quality-details">
            <p>Imported from <strong>{snapshot.source.fileName}</strong>; SQLite integrity check: <strong>{snapshot.source.sqliteIntegrityCheck}</strong>.</p>
            <code className="source-hash">SHA-256 {snapshot.source.sha256}</code>
            {qualityRows.map(([label, value]) => <div className="quality-row" key={label}><span>{label}</span><strong>{value}</strong></div>)}
            <p className="quality-note">Quality flags describe the imported records. No duplicate, malformed or isolated record has been silently removed.</p>
          </div>}
        </div>
      </aside>

      <div className="chart-stage">
        <div className="chart-context"><div><p>{view.name}</p><span>{view.description}</span></div><span className="chart-instruction"><span className="desktop-instruction">Tap a node to inspect · {period ? getPeriodLabel(period) : "Loading"}</span><span className="mobile-instruction">Pan chart · tap a node · {period ? getPeriodLabel(period) : "Loading"}</span></span></div>
        {views.map((item, index) => <section id={`study-${item.id}`} className="study" role="tabpanel" aria-labelledby={`tab-${item.id}`} aria-label={item.name} tabIndex="0" hidden={activeView !== index} key={item.id}>
          <div className="chart-area"><div className="export-control"><button className="download-toggle" aria-label={`Download ${item.name}`} aria-expanded="false" aria-controls={`export-${item.id}`} title="Download chart"><Download size={18}/></button><div className="export-menu" id={`export-${item.id}`} hidden><button data-chart={item.chart} data-format="svg">SVG <span>Vector image</span></button><button data-chart={item.chart} data-format="png">PNG <span>High-resolution image</span></button><button data-chart={item.chart} data-format="jpg">JPG <span>High-resolution image</span></button></div></div><div className="poster" id={`chart${item.chart}`}></div></div>
        </section>)}
      </div>

      <aside className={`inspector-panel ${inspectorOpen ? "is-open" : ""}`} aria-label="Functional output inspector">
        <div className="panel-heading"><div><p className="panel-kicker">FUNCTIONAL OUTPUT / 02</p><h2>Cross-reference</h2></div><button className="panel-close" onClick={() => setInspectorOpen(false)} aria-label="Close inspector"><X size={19}/></button></div>
        {selected && selectedOutput ? <div className="inspector-content">
          <div className="selected-identity"><code>{selected.id}</code><h3>{selected.name}</h3><p>{selected.description}</p><span className="identity-category">{categoryName(snapshot, selected)}</span></div>
          <div className="metric-strip"><div><strong>{selectedOutput.metrics.inDegree}</strong><span>Incoming</span></div><div><strong>{selectedOutput.metrics.outDegree}</strong><span>Outgoing</span></div><div><strong>{selectedOutput.metrics.outgoingStrength}</strong><span>Out strength</span></div></div>
          <section className="output-section"><h4>Recorded uplift</h4>{selectedOutput.recordedUplift.length ? <ul className="uplift-list">{selectedOutput.recordedUplift.map((uplift) => <li key={uplift}>{uplift}</li>)}</ul> : <p className="empty-explanation">No mechanism-linked uplift is recorded for this primitive. Graph connectivity is not presented as a claimed outcome.</p>}</section>
          <section className="output-section"><h4>Direct effects <span>{selectedOutput.outgoing.length}</span></h4><div className="relation-list">{selectedOutput.outgoing.map((relation) => <button key={relation.id} onClick={() => relation.toPrimitiveId && selectPrimitive(relation.toPrimitiveId)}><span className="relation-type">{relation.relType.replaceAll("_", " ")}</span><strong>{relation.targetName}</strong><span>{relation.description}</span><span className="relation-meta">strength {relation.strength ?? 5} <ArrowUpRight size={13}/></span></button>)}{!selectedOutput.outgoing.length && <p className="empty-explanation">No outgoing relationships are recorded.</p>}</div></section>
          <section className="output-section"><h4>Actions & mechanisms</h4>{selectedOutput.actions.map((action) => <div className="action-record" key={action.id}><strong>{action.name}</strong><p>{action.description}</p>{action.mechanisms.map((mechanism) => <div className="mechanism-record" key={mechanism.id}><span>{mechanism.type ?? "mechanism"}</span><strong>{mechanism.name}</strong><p>{mechanism.solvesProblem}</p></div>)}</div>)}{!selectedOutput.actions.length && <p className="empty-explanation">No action records are attached to this primitive.</p>}</section>
          <details className="record-details"><summary>Signals & adaptations</summary><dl><dt>Signals model</dt><dd>{selected.signalsModel ?? "Not recorded"}</dd><dt>Adaptations</dt><dd>{selected.adaptations ?? "Not recorded"}</dd></dl></details>
          <details className="record-details"><summary>Quarks, tags & provenance</summary><div className="tag-list">{selectedOutput.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>{selectedOutput.quarks.map((quark) => <div className="quark-record" key={quark.id}><code>{quark.type ?? "quark"}</code><strong>{quark.name}</strong><p>{quark.description}</p></div>)}{selectedOutput.provenance.map((record) => <div className="provenance-record" key={record.id}><code>{record.sourceType ?? "source"} · {record.timestamp ?? "undated"}</code><p>{record.description}</p><span>{record.sourceRef}</span></div>)}{!selectedOutput.quarks.length && !selectedOutput.provenance.length && <p className="empty-explanation">No quark or provenance records are attached.</p>}</details>
          <div className="source-record"><span>Source record</span><code>{selected.source ?? "Not recorded"}</code></div>
        </div> : <div className="empty-list"><Layers3 size={24}/><strong>Select a primitive</strong><p>Choose a catalog item or graph node to inspect its functional output.</p></div>}
      </aside>
    </main>

    <footer className="chart-switcher"><div className="chart-tabs" role="tablist" aria-label="Switch Sankey chart">{views.map((item, index) => <button id={`tab-${item.id}`} className="chart-tab" type="button" role="tab" aria-selected={activeView === index} aria-controls={`study-${item.id}`} tabIndex={activeView === index ? 0 : -1} data-study={item.id} key={item.id}><span className="chart-tab-number" aria-hidden="true">0{index + 1}</span><span className="desktop-tab-label">{item.name}</span><span className="mobile-tab-label">{item.short}</span></button>)}</div></footer>
    <div id="tooltip" role="status"></div><div id="export-status" role="status" aria-live="polite"></div>
  </>;
}
