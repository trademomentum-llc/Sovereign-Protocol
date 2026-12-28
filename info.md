# Sankey Studio

**Display priority**: this template is a PC-first (wide-viewport) showcase. When previewing or demoing it to the user, present it in a wide (desktop-width) viewport first; switch to a narrow viewport only when the mobile layout needs to be shown.

## Usage conventions
Choose the interface language from the user's query. This is a static Vite + React app: build dist/index.html; no boot.js is needed for static hosting. A full-stack extension must bundle dist/boot.js and all server dependencies, support nodejs20, default PORT to 3000 and start without DATABASE_URL.

## Before editing
Use ask_user to ask whether the user needs a full-stack app (persistent database storage available after refresh and across devices), their business data, palette and default month. If unanswered, load defaults. If they only want to view it, load it directly. This static example needs no backend; when adapting it as a dashboard, use backend-building unless the user explicitly requests a static site. Real backend integrations must work and isolate each user's data.

## Content and files
Five Sankey layouts show fictional orders with synced month controls, geometric transitions, themes, one chart per page with bottom tabs and image exports. Adapt for attribution, energy or financial flows. New data requires matching nodes, stages and complete paths, not just replacement labels. Dollar ranges are illustrative US-market buckets, not currency conversion or reported sales.
- src/App.jsx: interface
- src/charts.js: geometry, interaction, animation and export
- src/content.js: editable copy and localization
- public/data.js: fictional records
- public/fonts/: self-hosted fonts
- source.html: build input; index.html: directly serveable build output
- scripts/: development and build entry points

## Technical notes
React mounts the interface; SVG draws weighted ribbons and concentric arcs. requestAnimationFrame interpolates geometry. Theme preferences persist locally; order records are bundled. Run npm install and npm run build; develop with npm run dev -- --host 0.0.0.0 --port 3000. Read the layout functions before changing data. Tags: Purpose/data visualization; Domain/retail analytics; Category/dashboard; Stack/React, Vite, SVG; Features/themes, synced timeline, image export.
