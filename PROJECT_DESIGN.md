# Codex Image Sync — Project Design

## 1. Product Context

- Product: a Tauri desktop utility for reviewing and syncing Codex-generated images.
- Target user: a technical power user managing generated images across local folders.
- Target surface: desktop-first operational workspace, with browser preview support.
- Primary job-to-be-done: scan a source directory, isolate the right images, preview them, and sync the chosen set confidently.
- Success criteria: the next action is always obvious; dense file data remains easy to scan; source, destination, filters, selection, preview, and sync status are visible without navigation.
- Required data: paths, sessions, sizes, timestamps, sync status, selection, preview, pagination, summary counts, and operation feedback.
- Required interactions: directory selection/opening, scan, filtering, quick date ranges, sorting, single/multi selection, file/session archiving, confirmed source deletion, preview, sync, pagination, and language switching.
- Technical constraints: React 19, TypeScript, Tauri 2, existing `lucide-react` icons and `react-day-picker`; user-facing copy is centralized in `src/i18n.ts`; archive commands preserve relative paths and validate source boundaries.

## 2. Existing UI Read

- Current vocabulary: deep blue canvas, translucent rounded panels, cyan/blue accents, compact data table.
- Preserve: dark cool tone, two-pane list/preview workspace, real-time status footer, consistent English and Simplified Chinese terminology, existing icons and controls.
- Reuse: current state, helpers, Tauri calls, table model, date picker, and all remaining product behavior.
- Evolve: flatten the card stack, make the sync action dominant, group configuration by task, improve table hierarchy, and make status legible at a glance.
- Remove or avoid: decorative gradient blobs, uniform 22px radii, heavy blur on every surface, large marketing-style hero copy, excessive pills, and equal visual weight for every action.
- Accessibility: retain native form controls and disabled states; add strong `:focus-visible` rings, sufficient contrast, and 34–40px control targets.

## 3. Taste Direction

- Product identity: a precise local transfer console for generated visual assets.
- Direction: graphite precision workspace with restrained cyan-blue operational signals.
- Avoid: neon cyberpunk cockpit or generic glassmorphism dashboard.
- Utility gain: luminance and spacing encode hierarchy, so users can distinguish configuration, data, selection, and execution faster.
- Distinctive: a thin status rail, engineered path fields, crisp table selection, and a focused preview stage.
- Quiet: supporting filters, pagination, borders, secondary actions, and decorative atmosphere.

## 4. Selected References

### Linear

- Fits for its dark-native luminance hierarchy, compact typography, subtle borders, and disciplined accent use.
- Transfer: near-black graphite layers, quiet dividers, 6–10px functional radii, restrained indigo/cyan active states, dense data presentation.
- Do not transfer: brand violet, marketing-scale typography, proprietary identity details.
- Substitute: Codex Image Sync keeps its cool cyan signal color and Windows-native desktop density.
- Risk: overly faint contrast; strengthen table text and interactive boundaries when needed.

### Raycast

- Fits for its power-user tool character, tactile controls, compact command surfaces, and clear interaction feedback.
- Transfer: subtle inset highlights, cool-black canvas, purposeful icon buttons, readable dark-mode type, focused popovers.
- Do not transfer: red brand stripes, oversized pill CTAs, cinematic marketing spacing, macOS-specific ornament.
- Substitute: rectangular Windows-friendly controls and cyan focus rings.
- Risk: excessive shadow detail; reserve tactile depth for primary actions, inputs, popovers, and dialogs.

## 5. Visual Theme & Atmosphere

- Thesis: one continuous instrument panel, divided by precise lines and luminance rather than floating glass cards.
- Tone: calm, technical, controlled, quietly premium.
- Personality: confident utility with no decorative spectacle.
- First viewport: product identity and readiness on the left; scan and sync controls on the right; directories and work surface immediately below.
- Weight priority: sync action, selected/pending counts, file list, preview, paths, filters, then secondary settings.

## 6. Color Palette & Roles

- Canvas: `#080a0d`.
- Primary surface: `#0d1014`.
- Elevated surface: `#12161b`.
- Hover/selected surface: `#172029` / translucent cyan.
- Primary text: `#f1f4f7`; secondary: `#b4bdc8`; muted: `#717c89`.
- Accent/CTA: `#4cc9f0`; stronger action gradient may shift subtly to `#3b82f6`.
- Divider: `rgba(255,255,255,.07)`; strong border: `rgba(255,255,255,.12)`.
- Focus: `0 0 0 3px rgba(76,201,240,.18)` plus a solid cyan edge.
- Success: `#57d19a`; warning: `#f0b35a`; error/destructive: `#f27683`.
- Constraint: color communicates action or state only; no ambient gradient blobs.

## 7. Typography Rules

- UI: Inter when available, then `Segoe UI Variable`, `Segoe UI`, system sans-serif; enable `calt`, `kern`, and `ss03` where supported.
- Mono: `Cascadia Mono`, `SFMono-Regular`, `Consolas`, monospace for paths and technical values.
- App title: 20–22px, weight 600, tight tracking; no oversized hero.
- Section headings: 13–14px, weight 600.
- Body/control text: 13px, weight 450–500, 1.4 line height.
- Labels/captions: 11–12px, weight 500, muted; uppercase only for very short system labels.
- Table: 12.5–13px with tabular numerals for size, time, and counts.

## 8. Component Styling

- Shell: full-height grid with a compact command header, directory rail, filter strip, main split workspace, and status bar.
- Header: flat canvas, bottom divider, 12–16px padding; language selector stays compact; primary sync button receives the strongest fill and selected-count feedback.
- Paths: two compact inset fields with mono truncation, leading folder cue, and paired choose/open actions.
- Filters: one restrained surface; date and size controls grouped; switches aligned as secondary tools; changing result-affecting controls triggers a debounced scan.
- Buttons: 7px radius, fine border, subtle top inset highlight; hover brightens surface, active compresses by 1px, disabled loses contrast; focus-visible always explicit.
- Inputs: canvas-level background, 7px radius, visible label, cyan focus edge; native checkboxes use accent color.
- Table: sticky header, 36–40px rows, minimal horizontal separators, tabular metadata, quiet hover, cyan selection rail/check state; no card-per-row treatment.
- Status badges: compact tinted text with a small dot; color remains semantic.
- Preview: dark recessed stage with checker texture only inside the media area; metadata anchored below.
- Empty/loading/error: use existing product message area and preview placeholder; no invented illustrations.
- Popover: elevated graphite surface, 10–12px radius, strong border and focused shadow; the date popover keeps a spacious calendar and places 1/3/7/30-day shortcuts on the bottom action row.
- Icons: existing Lucide set at 14–18px, consistent 1.75–2px stroke; no decorative icons.

## 9. Layout Principles

- Spacing scale: 4, 6, 8, 12, 16, 20, 24px.
- Container: edge-to-edge desktop shell with 14–18px outer padding; no marketing max-width.
- Grid: table flexes; preview remains 300–420px and may use the existing configured width.
- Density: operationally compact, with whitespace between groups rather than around every control.
- Desktop priority: optimize 1080px+ width and 720px+ height.
- Narrow layout: below 960px stack preview beneath the table, allow toolbars to wrap, and avoid horizontal page overflow except within the table; English filter labels may move strategy controls to a second row below 1440px.

## 10. Depth, Motion, And Interaction

- Level 0: canvas; level 1: grouped surfaces; level 2: inputs/table stage; level 3: popovers/dialogs.
- Use luminance and borders before shadows; only floating layers receive an external shadow.
- Transitions: 120–180ms ease-out for color, border, opacity, and transform.
- No looping animation; scan/sync may rotate the existing refresh icon only while work is active if state supports it.
- Pointer targets: minimum 34px desktop; critical actions 38–40px.

## 11. Do's And Don'ts

### Do

- Keep all current workflows visible and fast.
- Use one cyan-blue interaction language consistently.
- Let the data table and preview dominate the screen.
- Make selection count and readiness clear before sync.
- Preserve native behavior and keyboard focus.
- Keep archiving reversible through the preserved `.codex/.archived_images` structure.
- Keep irreversible source deletion visually distinct and require confirmation.
- Verify both English and Simplified Chinese after changing layout or copy.

### Don't

- Add navigation, dashboards, fake analytics, illustrations, or new dependencies.
- Copy Linear violet or Raycast red identity.
- Use blur, glow, gradients, pills, or shadows as decoration.
- Hide operational controls behind menus solely for visual cleanliness.
- Bypass source-boundary validation for archive or delete operations.

## 12. Localization

- Supported locales: English (`en`) and Simplified Chinese (`zh-CN`); both are first-class product surfaces.
- Default: use the saved preference when present, otherwise resolve from the system/browser language; switching language updates the document language and persists locally.
- Source of truth: all user-facing strings and dynamic operation messages live in `src/i18n.ts`; locale objects keep the same keys and compatible formatter signatures.
- Consistency: do not mix languages within one locale. Product names, filesystem values, session identifiers, `KiB`/`MiB`, and platform names such as Rust or Tauri may remain language-neutral.
- Date behavior: month captions, weekdays, accessibility labels, time labels, quick ranges, and confirmation actions must follow the active locale.
- Layout resilience: English copy is often longer, so controls may move to a second row instead of shrinking, clipping, or overlapping; language changes must not alter workflow or saved scan configuration.
- Accessibility: localize visible labels, placeholders, titles, and `aria-label` text together; keep native select and keyboard behavior.

## 13. Implementation Mapping

- Change: `src/main.tsx` markup hierarchy and accessible labels where useful; `src/i18n.ts` localized copy and language resolution; `src/styles.css` visual system and responsive behavior.
- Reuse: all relevant helpers, state, commands, `PathField`, `DateTimeField`, `Sortable`, `PreviewPanel`, and Lucide icons.
- Extend: CSS custom properties for palette, spacing, radii, and interaction states.
- New components: none unless a tiny presentational extraction reduces repeated markup.
- Assets: none.
- Copy: keep English and Simplified Chinese keys aligned; brand names, file identifiers, and binary size units remain language-neutral.

## 14. Evaluation Plan

- Run `npm run build`.
- Launch browser preview and inspect the populated demo state.
- Capture and compare the main viewport at 1280px and 1080px in both supported languages.
- Check focus, hover, selected, disabled, localized date popover, quick ranges, archive actions, empty preview, language persistence, and status colors.
- Confirm all existing actions remain wired and the table remains readable.
- Reject any result that resembles a generic neon dashboard, adds ornamental cards, or makes scan/sync less obvious than before.
