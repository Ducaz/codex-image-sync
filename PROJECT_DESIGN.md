# Codex Image Sync — Project Design

## Product context

Codex Image Sync is a Tauri desktop utility for reviewing and syncing Codex-generated images across local folders. Its primary user is a technical power user who needs to scan a source, narrow the result set, inspect files, and sync a deliberate selection without leaving the main workspace.

The interface must keep directory selection, filtering, file selection, preview, sync state, pagination, and operation feedback directly available. The existing React state, Tauri commands, archive/delete safeguards, sorting, selection modes, and English/Simplified Chinese behavior remain product requirements.

## Accepted direction: Studio Rail

Studio Rail is the accepted visual source of truth. The working draft is [Studio Rail v2](https://p.superdesign.dev/draft/967026bd-39eb-407f-b419-3470f1466638), on the [Superdesign canvas](https://superdesign.dev/teams/8fea240c-df1d-4cdd-9b84-9adb7878b5a5/projects/e6e70097-23a5-4032-91b3-60ed40f08dde).

The direction is a light, technical-paper workspace: quiet off-white canvas, white operational surfaces, forest-green actions, compact type, fine dividers, and little decorative depth. It should feel like a precise desktop tool rather than a dashboard or marketing page.

The shell is organized as:

1. A compact command header for identity, pending count, language, scan, and sync.
2. A fixed configuration rail for directories, filters, and sync strategy.
3. A flexible file table that owns most of the width.
4. A stable preview rail for the active image and metadata.
5. A thin footer for operation messages and aggregate counts.

## Visual system

- Canvas: `#F6F7F4`.
- Surface: `#FFFFFF`.
- Recessed controls and media stage: `#EEF1EC`.
- Selected row: `#E4F0E9`.
- Primary ink: `#18201C`; secondary ink: `#4F5B54`; muted ink: `#7E8982`.
- Hairline divider: `#D9DED9`; strong divider/control border: `#BFC8C1`.
- Primary action and focus: forest `#1B4A38`; hover `#123B2D`; supporting mint `#BFE3CE`.
- Success: `#287A55`; warning/pending: `#A66A1F`; destructive: `#C45145`.
- UI type: `Segoe UI Variable`, then `Segoe UI` and system sans-serif.
- Technical values: `Cascadia Mono`, then `Consolas` and monospace.
- Radii: 3–6px. Static surfaces do not use shadows; the date popover may use one restrained floating shadow.
- No ambient gradients, glows, glass blur, ornamental charts, decorative pills, or card-per-row styling.

## Component rules

### Header

The header is one compact row at desktop widths. Product identity stays at the left; the pending count and primary actions stay at the right. Sync is the only solid forest button. Secondary buttons remain white with a fine border.

### Configuration rail

The rail is 252px at the 1280px reference width and may tighten slightly at narrower desktop widths. Sections use dividers rather than separate cards. Labels are explicit and compact.

Directory controls show Source and Target as separate standard groups. Each group exposes a Choose button and an open-folder action without hiding the current path.

### Datetime filter

Created contains two direct native date-time fields: Start and End. Each field uses the platform picker and updates the filter immediately. Do not add a full calendar popover, separate time field, quick-range row, Clear action, or Done action; the shared Reset filters action clears both values.

### File-size filter

File size uses one compact compound control: a comparison select followed by a numeric field with an inline unit suffix. An empty value means no size filter; entering a value applies it immediately, and Reset filters clears it. Do not add an enable checkbox or a separate unit selector.

### Table and preview

The table uses a sticky recessed header, compact 38px rows, thin separators, tabular metadata, and a pale green selected state with a forest selection rail. Actions remain available and may scroll within their toolbar at constrained widths rather than forcing page-level overflow.

The preview uses a recessed media stage inside a stable right rail. File path, session, size, and status remain visible. Empty/browser preview states reuse existing product messages and icons.

### Footer

The footer is quiet and persistent. The operation message is left aligned; aggregate counts are right aligned at desktop widths. Semantic colors are reserved for readiness and state.

## Interaction and accessibility

- Interactive targets are at least 32px on desktop; the primary action is 36px.
- Buttons, inputs, and selects receive a solid two-pixel forest focus ring with offset.
- Native checkboxes use the forest accent and retain keyboard behavior.
- Disabled state is communicated through both native disabling and reduced opacity.
- Table rows preserve click, Ctrl/Cmd-click, and Shift-click selection behavior.
- Source deletion remains visually destructive and requires confirmation.
- Archive and delete operations continue to rely on backend source-boundary validation.
- All user-facing copy remains in `src/i18n.ts`, with aligned English and Simplified Chinese keys.

## Responsive behavior

- The Tauri window enforces a 1080px minimum width and 720px minimum height so the supported desktop experience never collapses below the three-column workspace.
- At 1280px and 1080px, use the three-column Studio Rail layout.
- Narrower browser-preview layouts may reflow for development convenience, but they are not supported desktop window sizes.
- The table may scroll horizontally inside its own region.
- Native date-time controls must remain legible and unclipped inside the rail.

## Implementation mapping

- `src/main.tsx`: application structure, standard filter markup, existing behavior, and accessible labels.
- `src/styles.css`: Studio Rail tokens, three-column layout, control styling, table/preview styling, and responsive states.
- `src/i18n.ts`: localized section and field labels plus all existing application messages.
- `.superdesign/design-system.md`: reusable visual-system handoff.
- `.superdesign/resume.json`: Superdesign project/draft continuity and source fingerprints.

No new runtime dependencies or image assets are required. Existing Lucide icons remain the component source.

## Verification criteria

- `npm run build` passes.
- `cargo test --manifest-path src-tauri/Cargo.toml` passes.
- English and Simplified Chinese are checked at 1280px and 1080px.
- The desktop window cannot be resized below 1080px wide or 720px high.
- The Start and End fields open the localized date popover; shortcuts appear only in that popover.
- File-size Condition, Value, and Unit are disabled before Enabled and usable after Enabled.
- Scan, sort, selection, preview, archive, delete, sync, pagination, status, and language controls remain wired.
- The rendered result matches Studio Rail in layout, palette, typography, density, dividers, control treatment, and semantic states.
