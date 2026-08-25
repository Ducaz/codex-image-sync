# Theme

## Part 1 — Compact token summary

### Stack

- CSS approach: global vanilla CSS in `src/styles.css`; no Tailwind or CSS Modules.
- Color mode: dark only via `color-scheme: dark`.
- UI font: `Inter, "Segoe UI Variable", "Segoe UI", system-ui, sans-serif`.
- Mono font: `"Cascadia Mono", "SFMono-Regular", Consolas, monospace`.
- Icon library: `lucide-react`, primarily 14–18px strokes.
- Calendar: `react-day-picker` with localized `enUS` / `zhCN` locales.

### Color palette

| Token | Value | Role |
| --- | --- | --- |
| `--canvas` | `#080a0d` | App background |
| `--surface` | `#0d1014` | Primary grouped surface |
| `--surface-raised` | `#12161b` | Popovers/elevated surface |
| `--surface-hover` | `#171c22` | Hover state |
| `--surface-active` | `#17232c` | Active/selected surface |
| `--text` | `#f1f4f7` | Primary text |
| `--text-secondary` | `#b4bdc8` | Supporting text/controls |
| `--text-muted` | `#717c89` | Labels/metadata |
| `--accent` | `#4cc9f0` | Primary action/selection |
| `--accent-strong` | `#3188f4` | Stronger action blue |
| `--success` | `#57d19a` | Synced/ready |
| `--warning` | `#f0b35a` | Warning |
| `--danger` | `#f27683` | Destructive actions |
| `--border` | `rgba(255,255,255,.07)` | Quiet divider |
| `--border-strong` | `rgba(255,255,255,.12)` | Interactive/elevated border |

### Type scale

- App title: 20px / 620 / 1.1.
- Section and panel titles: 12px / 580–600.
- Body and table rows: 12px.
- Labels and sort headings: 10–10.5px / 650.
- Metadata: 10–11.5px with tabular numerals where relevant.

### Geometry and spacing

- Base radius: `--radius: 8px`; most controls use 7px; popovers use 10px.
- Spacing increments in use: 4, 7, 8, 10, 11, 12, 14, 16px.
- Desktop shell padding: 14px 16px 10px; 10px gaps.
- Controls: 34px minimum; compact table toolbar controls 29px.
- Table rows: 38px; sticky header: 34px.
- Preview width: `minmax(300px, 32%)`.

### Elevation and motion

- Surfaces rely on 1px translucent borders and inset highlights.
- Primary action: 6px/18px blue shadow; popover: 18px/50px black shadow.
- Transitions: 100–140ms for color, border, background, opacity, and transform.
- `prefers-reduced-motion` collapses transition duration.

### Breakpoints

- 1440px: English strategy row wraps.
- 1240px: filters become two columns and strategy spans the row.
- 960px: page becomes scrollable; paths/filter groups stack; preview moves below table.
- 680px: header actions wrap; compact mobile path/date/status treatment.

## Part 2 — Raw source dumps

### `src/styles.css`

```css
:root {
  font-family: Inter, "Segoe UI Variable", "Segoe UI", system-ui, sans-serif;
  font-feature-settings: "calt", "kern", "ss03";
  color: #f1f4f7;
  background: #080a0d;
  color-scheme: dark;
  --canvas: #080a0d;
  --surface: #0d1014;
  --surface-raised: #12161b;
  --surface-hover: #171c22;
  --surface-active: #17232c;
  --text: #f1f4f7;
  --text-secondary: #b4bdc8;
  --text-muted: #717c89;
  --accent: #4cc9f0;
  --accent-strong: #3188f4;
  --success: #57d19a;
  --warning: #f0b35a;
  --danger: #f27683;
  --border: rgba(255, 255, 255, .07);
  --border-strong: rgba(255, 255, 255, .12);
  --radius: 8px;
}

* { box-sizing: border-box; }

html,
body,
#app { min-height: 100%; }

body {
  margin: 0;
  min-width: 720px;
  min-height: 720px;
  overflow: hidden;
  background: var(--canvas);
}

button,
input,
select { font: inherit; }

button {
  display: inline-flex;
  min-height: 34px;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 0 11px;
  color: var(--text-secondary);
  border: 1px solid var(--border);
  border-radius: 7px;
  background: rgba(255, 255, 255, .035);
  box-shadow: inset 0 1px rgba(255, 255, 255, .035);
  cursor: pointer;
  transition: color 140ms ease, background 140ms ease, border-color 140ms ease, transform 100ms ease;
}

button:hover:not(:disabled) {
  color: var(--text);
  border-color: var(--border-strong);
  background: rgba(255, 255, 255, .065);
}

button:active:not(:disabled) { transform: translateY(1px); }

button:focus-visible,
input:focus-visible,
select:focus-visible {
  outline: 1px solid var(--accent);
  outline-offset: 1px;
  box-shadow: 0 0 0 3px rgba(76, 201, 240, .14);
}

button:disabled {
  cursor: default;
  opacity: .38;
}

button.primary {
  min-width: 126px;
  color: #061117;
  border-color: rgba(130, 219, 255, .72);
  background: linear-gradient(135deg, #64d7f7, #4cb5f5 58%, #448cf1);
  box-shadow: inset 0 1px rgba(255, 255, 255, .35), 0 6px 18px rgba(49, 136, 244, .17);
  font-weight: 650;
}

button.primary:hover:not(:disabled) {
  color: #030c11;
  border-color: #9be7ff;
  background: linear-gradient(135deg, #78def9, #5dbef7 58%, #5399f4);
}

button.primary:disabled {
  color: var(--text-muted);
  border-color: var(--border);
  background: rgba(255, 255, 255, .035);
  box-shadow: inset 0 1px rgba(255, 255, 255, .025);
}

button.ghost { background: transparent; }

button.danger-action { color: var(--danger); }

button.danger-action:hover:not(:disabled) {
  color: #ff9da7;
  border-color: rgba(242, 118, 131, .35);
  background: rgba(242, 118, 131, .08);
}

.app-shell {
  display: grid;
  grid-template-rows: auto auto auto minmax(300px, 1fr) auto;
  gap: 10px;
  width: 100%;
  height: 100vh;
  min-height: 720px;
  padding: 14px 16px 10px;
  overflow: hidden;
  background:
    linear-gradient(rgba(255, 255, 255, .018) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, .014) 1px, transparent 1px),
    var(--canvas);
  background-size: 48px 48px;
}

.command-header {
  display: grid;
  grid-template-columns: auto minmax(220px, 1fr) auto auto;
  align-items: center;
  gap: 12px;
  min-height: 58px;
  padding: 7px 8px 12px;
  border-bottom: 1px solid var(--border);
}

.product-mark {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  color: var(--accent);
  border: 1px solid rgba(76, 201, 240, .28);
  border-radius: 9px;
  background: rgba(76, 201, 240, .07);
  box-shadow: inset 0 1px rgba(255, 255, 255, .06);
}

.product-copy { min-width: 0; }

.brand-row {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-muted);
  font-size: 10px;
  font-weight: 650;
  letter-spacing: .11em;
  line-height: 1;
  text-transform: uppercase;
}

.runtime-badge {
  padding: 2px 5px;
  color: #8fdff7;
  border: 1px solid rgba(76, 201, 240, .18);
  border-radius: 4px;
  background: rgba(76, 201, 240, .05);
  font-size: 8px;
  letter-spacing: .08em;
}

h1 {
  margin: 4px 0 0;
  color: var(--text);
  font-size: 20px;
  font-weight: 620;
  letter-spacing: -.025em;
  line-height: 1.1;
}

p { margin: 0; }

.header-status {
  display: flex;
  align-items: baseline;
  gap: 7px;
  min-height: 34px;
  padding: 7px 12px;
  border-left: 1px solid var(--border);
  color: var(--text-muted);
  font-size: 11px;
}

.header-status strong {
  color: var(--accent);
  font-size: 18px;
  font-variant-numeric: tabular-nums;
  font-weight: 620;
}

.hero-actions,
.toolbar-actions,
.datetime-actions {
  display: flex;
  align-items: center;
  gap: 7px;
}

.language-switcher {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-muted);
}

.language-switcher select {
  min-height: 34px;
  width: 108px;
}

.action-count {
  display: inline-grid;
  min-width: 18px;
  height: 18px;
  place-items: center;
  padding: 0 4px;
  color: #dff8ff;
  border-radius: 4px;
  background: rgba(3, 12, 17, .28);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
}

.path-grid,
.control-panel,
.table-panel,
.preview-panel {
  border: 1px solid var(--border);
  background: rgba(13, 16, 20, .94);
  box-shadow: inset 0 1px rgba(255, 255, 255, .018);
}

.path-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  border-radius: var(--radius);
  overflow: hidden;
}

.path-field {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 8px 10px;
}

.path-field + .path-field { border-left: 1px solid var(--border); }

.path-label,
.group-label {
  color: var(--text-muted);
  font-size: 10px;
  font-weight: 650;
  letter-spacing: .08em;
  text-transform: uppercase;
}

.path-field code {
  min-width: 0;
  overflow: hidden;
  padding: 8px 10px;
  color: #c9d3de;
  border: 1px solid rgba(255, 255, 255, .055);
  border-radius: 6px;
  background: #090c0f;
  font-family: "Cascadia Mono", "SFMono-Regular", Consolas, monospace;
  font-size: 11.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.icon-button {
  width: 34px;
  padding: 0;
}

.control-panel {
  position: relative;
  z-index: 5;
  border-radius: var(--radius);
}

.control-heading {
  display: flex;
  min-height: 36px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 10px;
  border-bottom: 1px solid var(--border);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 580;
}

.control-heading > div {
  display: flex;
  align-items: center;
  gap: 7px;
}

.control-heading svg { color: var(--text-muted); }

button.quiet-button {
  min-height: 27px;
  padding: 0 7px;
  color: var(--text-muted);
  border-color: transparent;
  background: transparent;
  font-size: 11px;
}

.control-content {
  display: grid;
  grid-template-columns: minmax(430px, 1.4fr) minmax(310px, .9fr) auto;
  align-items: stretch;
}

.filter-group {
  display: flex;
  min-width: 0;
  min-height: 52px;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
}

.filter-group + .filter-group { border-left: 1px solid var(--border); }
.filter-group .group-label { margin-right: 3px; white-space: nowrap; }

.datetime-field {
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(118px, 1fr);
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.datetime-field > span {
  color: var(--text-muted);
  font-size: 11px;
}

input,
select {
  min-height: 34px;
  color: var(--text-secondary);
  border: 1px solid var(--border);
  border-radius: 7px;
  outline: none;
  background: #090c0f;
}

input { padding: 0 9px; }
select { padding: 0 28px 0 9px; }
input::placeholder { color: #4f5964; }

.datetime-display {
  width: 100%;
  min-width: 118px;
  cursor: pointer;
  font-family: "Cascadia Mono", Consolas, monospace;
  font-size: 11px;
}

.datetime-popover {
  position: absolute;
  z-index: 50;
  top: calc(100% + 9px);
  left: 31px;
  display: grid;
  width: 472px;
  gap: 12px;
  padding: 14px;
  color: var(--text-secondary);
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  background: #12161b;
  box-shadow: 0 18px 50px rgba(0, 0, 0, .5), inset 0 1px rgba(255, 255, 255, .04);
}

.datetime-calendar {
  width: min-content;
}

.datetime-popover .rdp-root {
  --rdp-accent-color: var(--accent);
  --rdp-accent-background-color: rgba(76, 201, 240, .12);
  --rdp-day-height: 46px;
  --rdp-day-width: 46px;
  --rdp-day_button-height: 42px;
  --rdp-day_button-width: 42px;
  --rdp-day_button-border-radius: 6px;
  --rdp-selected-border: 1px solid rgba(76, 201, 240, .75);
  margin: 0;
}

.datetime-popover .rdp-month_caption,
.datetime-popover .rdp-weekday { color: var(--text-secondary); }

.datetime-popover .rdp-button_next,
.datetime-popover .rdp-button_previous,
.datetime-popover .rdp-day_button { color: var(--text-secondary); }

.datetime-popover .rdp-day_button:hover { background: var(--surface-hover); }

.datetime-popover .rdp-month_grid { width: 322px; }

.quick-ranges {
  display: flex;
  gap: 5px;
}

.quick-ranges button {
  min-height: 32px;
  padding-inline: 7px;
  color: var(--text-secondary);
  background: #0b0e12;
  font-size: 11px;
  white-space: nowrap;
}

.time-input {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 10px;
  color: var(--text-muted);
  font-size: 11px;
}

.time-input input { width: 100%; min-width: 0; }

.datetime-actions {
  justify-content: space-between;
  padding-top: 10px;
  border-top: 1px solid var(--border);
}

.datetime-confirm { display: flex; gap: 7px; }

.toggle {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--text-secondary);
  font-size: 12px;
  white-space: nowrap;
  user-select: none;
}

.toggle input {
  width: 15px;
  height: 15px;
  min-height: 0;
  margin: 0;
  accent-color: var(--accent);
}

.size-filter { gap: 10px; }

.size-filter-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  user-select: none;
}

.size-filter-switch {
  appearance: none;
  width: 31px;
  height: 18px;
  min-height: 0;
  flex: 0 0 auto;
  margin: 0;
  padding: 0;
  border: 1px solid var(--border-strong);
  border-radius: 999px;
  background: radial-gradient(circle at 7px 50%, var(--text-muted) 0 5px, transparent 5.5px), #090c0f;
  transition: border-color 140ms ease, background 140ms ease;
}

.size-filter-switch:checked {
  border-color: rgba(76, 201, 240, .55);
  background: radial-gradient(circle at 23px 50%, var(--accent) 0 5px, transparent 5.5px), rgba(76, 201, 240, .18);
}

.size-filter-switch:focus-visible {
  outline: 1px solid var(--accent);
  outline-offset: 2px;
  box-shadow: 0 0 0 3px rgba(76, 201, 240, .14);
}

.size-filter-control {
  display: grid;
  grid-template-columns: minmax(102px, 1fr) minmax(66px, .65fr) 70px;
  min-width: 248px;
  flex: 1;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: #090c0f;
  opacity: .58;
  transition: opacity 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
}

.size-filter-control.active,
.size-filter-control:focus-within { opacity: 1; }

.size-filter-control:focus-within {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px rgba(76, 201, 240, .14);
}

.size-filter-control input,
.size-filter-control select {
  width: 100%;
  min-width: 0;
  min-height: 34px;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

.size-filter-control input,
.size-filter-control input + select { border-left: 1px solid var(--border); }
.size-filter-control input:focus-visible,
.size-filter-control select:focus-visible { outline: 0; box-shadow: none; }
.switches { padding-right: 11px; }

.workspace {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 32%);
  gap: 10px;
  min-height: 0;
}

.table-panel,
.preview-panel {
  min-height: 0;
  border-radius: var(--radius);
  overflow: hidden;
}

.table-panel {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
}

.table-toolbar,
.preview-head {
  display: flex;
  min-height: 46px;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 0 11px;
  border-bottom: 1px solid var(--border);
}

.panel-title,
.preview-head > div {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.panel-title svg,
.preview-head svg { color: var(--text-muted); }

.result-count {
  display: inline-grid;
  min-width: 20px;
  height: 20px;
  place-items: center;
  padding: 0 5px;
  color: #92a1b1;
  border: 1px solid var(--border);
  border-radius: 5px;
  background: rgba(255, 255, 255, .025);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
}

.toolbar-actions {
  min-width: 0;
  justify-content: flex-end;
}

.toolbar-actions button {
  min-height: 29px;
  padding: 0 8px;
  font-size: 11px;
}

.toolbar-divider {
  width: 1px;
  height: 20px;
  margin: 0 2px;
  background: var(--border);
}

.segmented {
  display: inline-flex;
  align-items: center;
  padding: 2px;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: #090c0f;
}

.segmented button {
  min-height: 25px;
  color: var(--text-muted);
  border: 0;
  background: transparent;
  box-shadow: none;
}

.segmented button.active {
  color: #dff7ff;
  background: rgba(76, 201, 240, .12);
  box-shadow: inset 0 0 0 1px rgba(76, 201, 240, .12);
}

.table-scroll {
  min-height: 0;
  overflow: auto;
  background: rgba(8, 10, 13, .48);
  scrollbar-color: #2a323b transparent;
  scrollbar-width: thin;
}

.table-scroll table {
  width: 100%;
  min-width: 820px;
  border-collapse: collapse;
  table-layout: fixed;
}

.table-scroll th,
.table-scroll td {
  height: 38px;
  padding: 0 10px;
  overflow: hidden;
  border-bottom: 1px solid rgba(255, 255, 255, .045);
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.table-scroll th {
  position: sticky;
  z-index: 2;
  top: 0;
  height: 34px;
  padding: 0;
  background: #0e1216;
}

.table-scroll th:nth-child(2) { width: 39%; }
.table-scroll th:nth-child(3) { width: 19%; }
.table-scroll th:nth-child(4) { width: 10%; }
.table-scroll th:nth-child(5) { width: 18%; }
.table-scroll th:nth-child(6) { width: 11%; }

.sort-button {
  width: 100%;
  min-height: 34px;
  justify-content: flex-start;
  padding: 0 10px;
  color: var(--text-muted);
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  font-size: 10.5px;
  font-weight: 650;
  letter-spacing: .045em;
}

.sort-button svg { opacity: .35; }
.sort-button .active-sort { color: var(--accent); opacity: 1; }

.table-scroll tbody tr {
  position: relative;
  color: #aeb9c5;
  cursor: pointer;
  font-size: 12px;
  transition: color 120ms ease, background 120ms ease;
}

.table-scroll tbody tr:hover { color: #dce3ea; background: rgba(255, 255, 255, .025); }
.table-scroll tbody tr.selected { color: #e8f7fc; background: rgba(76, 201, 240, .075); }
.table-scroll tbody tr.selected td:first-child { box-shadow: inset 2px 0 var(--accent); }

.table-scroll td:nth-child(4),
.table-scroll td:nth-child(5) {
  color: #85919e;
  font-family: "Cascadia Mono", Consolas, monospace;
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
}

.check-col { width: 38px; }

.check {
  display: inline-flex;
  width: 16px;
  height: 16px;
  align-items: center;
  justify-content: center;
  color: #071219;
  border: 1px solid rgba(255, 255, 255, .16);
  border-radius: 4px;
  background: rgba(255, 255, 255, .02);
}

.table-scroll tr.selected .check {
  border-color: var(--accent);
  background: var(--accent);
}

.path-cell {
  direction: rtl;
  color: #d4dce5;
  text-align: left;
}

.status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-muted);
  font-size: 10.5px;
  white-space: nowrap;
}

.status::before {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 0 3px color-mix(in srgb, currentColor 10%, transparent);
  content: "";
}

.status.pending { color: var(--accent); }
.status.synced { color: var(--success); }

.empty-row { cursor: default; }
.empty-row td {
  height: 160px;
  color: var(--text-muted);
  text-align: center;
}
.empty-row td > * { vertical-align: middle; }
.empty-row svg { margin-right: 8px; }

.pager {
  display: flex;
  min-height: 42px;
  align-items: center;
  justify-content: flex-end;
  gap: 7px;
  padding: 0 10px;
  color: var(--text-muted);
  border-top: 1px solid var(--border);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.pager select { min-width: 104px; }
.pager button { min-height: 29px; font-size: 11px; }

.preview-panel {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
}

.preview-box {
  display: grid;
  min-width: 0;
  min-height: 0;
  margin: 10px;
  place-items: center;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, .045);
  border-radius: 7px;
  background-color: #090b0e;
  background-image:
    linear-gradient(45deg, rgba(255, 255, 255, .025) 25%, transparent 25%),
    linear-gradient(-45deg, rgba(255, 255, 255, .025) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, rgba(255, 255, 255, .025) 75%),
    linear-gradient(-45deg, transparent 75%, rgba(255, 255, 255, .025) 75%);
  background-position: 0 0, 0 8px, 8px -8px, -8px 0;
  background-size: 16px 16px;
  box-shadow: inset 0 10px 34px rgba(0, 0, 0, .3);
}

.preview-box img {
  display: block;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  object-fit: contain;
}

.preview-placeholder {
  display: grid;
  place-items: center;
  gap: 8px;
  color: var(--text-muted);
  font-size: 12px;
  text-align: center;
}

.preview-placeholder svg {
  width: 32px;
  height: 32px;
  color: #485461;
  stroke-width: 1.4;
}

.preview-placeholder small { color: #4e5965; font-size: 10px; }

.preview-meta {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 3px 12px;
  padding: 10px 12px;
  border-top: 1px solid var(--border);
  font-size: 10.5px;
}

.preview-meta p {
  grid-column: 1 / -1;
  overflow: hidden;
  color: #cbd4de;
  font-family: "Cascadia Mono", Consolas, monospace;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.preview-meta span { overflow: hidden; color: var(--text-muted); text-overflow: ellipsis; white-space: nowrap; }
.preview-meta strong { color: #8d99a6; font-variant-numeric: tabular-nums; font-weight: 500; }

.status-footer {
  display: flex;
  min-height: 27px;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 0 4px;
  color: var(--text-muted);
  font-size: 10.5px;
}

.status-message {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 7px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status-pulse {
  width: 6px;
  height: 6px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: var(--success);
  box-shadow: 0 0 0 3px rgba(87, 209, 154, .09);
}

.mini-stats {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 13px;
  white-space: nowrap;
}

.stat {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  color: var(--text-muted);
}

.stat strong { color: #9aa6b3; font-size: 11px; font-variant-numeric: tabular-nums; font-weight: 580; }
.stat.accent strong { color: var(--accent); }

@media (max-width: 1440px) {
  html[lang="en"] .control-content { grid-template-columns: minmax(420px, 1.2fr) minmax(310px, .9fr); }
  html[lang="en"] .switches { grid-column: 1 / -1; border-top: 1px solid var(--border); border-left: 0; }
}

@media (max-width: 1240px) {
  .control-content { grid-template-columns: minmax(420px, 1.2fr) minmax(300px, .9fr); }
  .switches { grid-column: 1 / -1; border-top: 1px solid var(--border); border-left: 0 !important; }
  .workspace { grid-template-columns: minmax(0, 1fr) minmax(280px, 30%); }
  .toolbar-actions button { padding-inline: 7px; }
}

@media (max-width: 960px) {
  body { min-width: 0; overflow: auto; }
  .app-shell { height: auto; min-height: 100vh; overflow: visible; }
  .command-header { grid-template-columns: auto minmax(0, 1fr) auto; }
  .header-status { display: none; }
  .path-grid { grid-template-columns: 1fr; }
  .path-field + .path-field { border-top: 1px solid var(--border); border-left: 0; }
  .control-content { grid-template-columns: 1fr; }
  .filter-group + .filter-group { border-top: 1px solid var(--border); border-left: 0; }
  .switches { grid-column: auto; }
  .workspace { grid-template-columns: 1fr; }
  .table-panel { min-height: 510px; }
  .preview-panel { min-height: 420px; }
  .table-toolbar { align-items: flex-start; flex-direction: column; padding-block: 9px; }
  .toolbar-actions { width: 100%; justify-content: flex-start; flex-wrap: wrap; }
}

@media (max-width: 680px) {
  .app-shell { padding-inline: 10px; }
  .command-header { grid-template-columns: auto 1fr; }
  .hero-actions { grid-column: 1 / -1; }
  .language-switcher { flex: 1; }
  .language-switcher select { width: 100%; }
  .hero-actions button { flex: 1; }
  .path-field { grid-template-columns: auto minmax(0, 1fr) auto; }
  .path-field .icon-button { display: none; }
  .time-grid { align-items: stretch; flex-direction: column; }
  .datetime-field { grid-template-columns: 36px minmax(0, 1fr); width: 100%; }
  .datetime-popover { left: 0; width: min(472px, calc(100vw - 40px)); }
  .filter-group { flex-wrap: wrap; }
  .filter-group .group-label { width: 100%; }
  .status-footer { align-items: flex-start; flex-direction: column; padding-block: 4px; }
  .mini-stats { justify-content: flex-start; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { scroll-behavior: auto !important; transition-duration: .01ms !important; }
}

```

