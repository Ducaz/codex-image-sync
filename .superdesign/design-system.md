# Codex Image Sync — Technical Paper Workspace

## Product context

Codex Image Sync is a Tauri 2 desktop utility for technical users who review and synchronize generated images between local directories. The only screen must support an end-to-end operational loop without navigation: confirm source and destination, refine the image set, review rows and preview, select one or many images, then sync or archive confidently.

Preserve every current capability:

- Source and target directory choose/open actions.
- Manual rescan and the primary sync-selected action.
- English and Simplified Chinese switching.
- Start/end date filtering with localized DayPicker, time input, and 1/3/7/30-day shortcuts.
- Optional size filtering with greater/less, value, and KiB/MiB.
- Force overwrite and show processed settings.
- Single/multiple selection, select-all, invert, clear, archive file/session, confirmed source deletion.
- Sortable file/session/size/time/status columns, paging, selected preview, feedback message, and summary totals.

The redesign must make this a coherent desktop tool, not a marketing site, analytics dashboard, gallery grid, or generic admin template.

## Design thesis

Use a light “Technical Minimalist” visual language adapted from high-end architectural workstations and technical blueprints. The screen should feel like a precisely laid-out studio desk: paper-white planes, exact hairlines, calm forest-green actions, restrained typography, and deliberate negative space.

This is a complete departure from the current dark glassy console. Do not carry over the black canvas, ambient grid texture, blue glow, gradient CTA, translucent cards, or repeated rounded panels.

## Visual character

- Theme paradigm: light architectural workspace.
- Background character: clean paper-white with very subtle cool-neutral tint; no decorative texture.
- Density: compact and information-rich, but visibly grouped through alignment and whitespace.
- Container model: one continuous application frame divided into rails, bands, a file table, and a preview stage. Avoid card grids and nested floating panels.
- Signature motifs: 1px technical hairlines, small square status marks, monospace path rails, and a confident forest-green primary action.
- Personality: composed, exact, contemporary, quietly premium.
- Creativity level: 7/10, expressed through structure and typography rather than ornament.

## Palette

- Canvas / paper: `#F6F7F4`.
- Main surface: `#FFFFFF`.
- Recessed surface: `#EEF1EC`.
- Active/selected wash: `#E4F0E9`.
- Ink: `#18201C`.
- Secondary ink: `#4F5B54`.
- Muted ink: `#7E8982`.
- Hairline: `#D9DED9`.
- Strong border: `#BFC8C1`.
- Primary forest: `#1B4A38`.
- Primary hover: `#123B2D`.
- Soft mint: `#BFE3CE`.
- Success: `#287A55`.
- Warning: `#A66A1F`.
- Destructive coral: `#C45145`.
- Focus ring: `rgba(27, 74, 56, .20)`.

Color communicates hierarchy, state, or risk. Do not introduce cyan, purple, neon, multicolor gradients, or atmospheric glows.

## Typography

Use locally available fonts only; do not add a network font dependency.

- Display and section UI: `"Segoe UI Variable Display", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif`.
- Body and controls: `"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif`.
- Technical labels, paths, timestamps, file sizes, counts: `"Cascadia Mono", "SFMono-Regular", Consolas, monospace`.
- App title: 22–24px, weight 650, tight tracking, no hero-scale heading.
- Section titles: 13–14px, weight 650.
- Body/control text: 12.5–13px, weight 450–550.
- Technical labels: 10–11px, uppercase only when very short, tracking .07–.10em.
- Table: 12–12.5px with tabular numerals.
- Both English and Simplified Chinese must remain readable without truncating essential actions.

## Layout architecture

At 1280px and above:

1. A 64px top command bar spans the window.
   - Left: exact product identity and runtime context.
   - Center or center-right: compact pending/readiness signal.
   - Right: language, rescan, and a filled forest sync action with selected count.
2. The main working region uses three purposeful zones:
   - A narrow left configuration rail (approximately 250–280px) for directories, time, size, and strategy controls.
   - A flexible center file workspace with selection toolbar, sortable table, and pager.
   - A right preview inspector (approximately 300–360px) with preview stage and metadata.
3. A thin bottom status bar shows operation feedback on the left and summary counts on the right.

The filter rail should give each group a clear title and vertical rhythm without wrapping the entire group in separate cards. The center table must remain the largest surface. The preview is an inspector, not a decorative gallery.

At widths below roughly 1050px:

- Preserve the header and configuration rail.
- Move the preview below the file workspace.
- Let filters become a horizontal band or a full-width rail above the table.
- Permit the table itself to scroll horizontally, never the page.
- Keep all primary actions reachable and avoid clipped Chinese or English labels.

## Component rules

### Header and product identity

- Use the existing Lucide `Sparkles` product glyph in the header brand position. Treat `public/favicon.svg` as a document icon, not as a required in-app logo.
- Show “Codex Image Sync” and the localized workspace name without a decorative eyebrow.
- Runtime information is a quiet text treatment, not a colorful pill.
- The sync button is the only solid high-emphasis control in the header.

### Directory rails

- Stack source and target in the configuration rail.
- Use a short label, a long monospace path, and separate choose/open actions for each.
- Paths sit on a recessed neutral surface with precise truncation.
- Use Lucide FolderOpen and ExternalLink icons exactly as in the source.

### Filters

- Arrange start/end date fields vertically in the left rail. Keep quick ranges inside the date popover rather than exposing shortcut buttons in the rail.
- Place size filtering under a native Enabled checkbox. Follow it with a labeled full-width Condition select, then a labeled Value input and compact Unit select on one row. Disable those three fields until Enabled is checked.
- Put force-overwrite and show-processed below a hairline divider.
- Reset is a quiet text control aligned with the filter heading.
- Date popovers use a white raised plane, 1px strong border, 4–6px radius, and a restrained shadow only because they float.

### Buttons and inputs

- Geometry: 4–6px radius; avoid pill-shaped controls.
- Standard controls: 34–36px high; primary action: 38–40px.
- Secondary buttons: white or transparent with 1px border.
- Primary button: solid forest fill, white text, no gradient or glow.
- Destructive control: coral text/border; do not compete with sync.
- Inputs: white or recessed neutral fill, 1px hairline, clearly visible label.
- Focus-visible: 2px forest edge plus a soft focus ring.
- Hover and pressed states must be visible but quiet.

### Table

- Use a flat continuous table, not file cards.
- Header: sticky, pale-neutral surface, 10–11px technical labels.
- Rows: 38–42px, fine horizontal separators, quiet hover.
- Selected row: mint wash plus a forest selection rail/check.
- Preserve current columns and sortable controls.
- Keep paths readable with ellipsis and title tooltips; timestamps and sizes use monospace/tabular numerals.
- Selection and archive tools form a compact command strip above the table. Use hairline separators between selection, archive, and delete groups.

### Preview inspector

- Use a light neutral checkerboard only inside the media stage.
- The stage has a 1px border and at most 6px radius.
- Status sits in the inspector header with a square or small circular semantic marker.
- File path, session, and size align in a simple metadata footer; no additional invented analytics.

### Status and feedback

- Footer status begins with a small square success/readiness mark.
- Summary totals are compact inline values with the pending total in forest.
- Avoid large numeric cards or decorative dashboards.

### Icons

- Keep the existing Lucide metaphors: Archive, Check, ChevronsUpDown, Copy, Eye, ExternalLink, FolderOpen, Image, Languages, RefreshCw, Search, Settings2, Trash2, X.
- Use 14–18px icons with consistent 1.75–2px strokes.
- Do not add decorative iconography or substitute text glyphs.

## Spacing and geometry

- Spacing scale: 4, 6, 8, 12, 16, 20, 24px.
- Outer window padding: 14–18px where the layout does not meet the edge.
- Section gaps: use 12–16px between zones; 1px hairlines inside zones.
- Radius scale: 0, 4, 6, 8px. Reserve 8px for popovers or the outer app frame only.
- Shadows: none for static surfaces. One subtle shadow for popovers/dialogs only.
- No blur, glassmorphism, ambient gradients, mosaic background illustration, large rounded cards, or bento grids.

## Motion

- 120–160ms ease-out for color, border, opacity, and small transform changes.
- Primary button may compress by 1px when pressed.
- Sort direction and selection should update without layout movement.
- No looping motion or decorative animation.
- Honor `prefers-reduced-motion`.

## Accessibility and localization

- Maintain native form semantics, disabled states, keyboard access, and clear `:focus-visible` treatment.
- Critical pointer targets are at least 38px; compact desktop controls are at least 34px.
- Maintain sufficient contrast on the paper palette.
- Pass the active locale to DayPicker.
- All visible and accessible copy remains sourced from `src/i18n.ts`.
- English and Simplified Chinese are equal design targets.

## Hard constraints for generated drafts

- Reproduce the actual information architecture and all controls from `src/main.tsx`.
- Use ONLY this palette, local font stack, spacing, geometry, and component language.
- Do not add navigation, marketing copy, hero sections, statistics cards, charts, onboarding, side menus, breadcrumbs, fake folders, or new workflow steps.
- Do not remove archive, deletion, selection, filtering, pagination, language, preview, or summary functionality.
- Do not use fonts, colors, gradients, glows, large pills, or visual styles outside this system.
- Make the first 1280×800 desktop viewport feel complete and usable without page scrolling.
