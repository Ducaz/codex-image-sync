# Dashboard Design Audit

Date: 2026-08-24

## Audit scope

Combined UX, visual-design, and accessibility review of the Codex Image Sync dashboard in Vite browser-preview mode. The user goal is to scan a source, narrow the image set, inspect a file, select deliberate work, and sync without leaving the main workspace. The accepted benchmark is the Studio Rail direction in `PROJECT_DESIGN.md`.

Captured states:

1. English default dashboard at 1280 x 900 — **Good, with an active-preview ambiguity**.
2. English Start date popover at 1280 x 900 — **Good, with undersized shortcut targets**.
3. English enabled file-size filter at 1280 x 900 — **Good**.
4. Simplified Chinese default dashboard at 1080 x 800 — **Needs adjustment to keep status visible**.
5. Simplified Chinese Start date popover at 1080 x 800 — **Good**.
6. Simplified Chinese stacked dashboard at 720 x 1000 — **Good reflow, but very long**.
7. English selected-image state at 1280 x 900 — **Strong visually; keyboard access is a blocker**.

## Evidence

### 1. English default dashboard, 1280px

![English default dashboard](01-dashboard-default-en-1280.png)

The three-rail hierarchy is immediately understandable, the palette and dividers match Studio Rail, and the green primary action is properly reserved for sync. The preview already shows the first row's metadata even though no row has a selected or active treatment. This makes it unclear whether the first file is merely previewed or actually selected for downstream actions.

### 2. English Start date popover, 1280px

![English Start date popover](02-start-date-popover-en-1280.png)

The popover stays inside the viewport, preserves the localized month/grid structure, and keeps shortcuts inside the popover as specified. Focus treatment is visible. The quick-range, Clear, and Done targets measure 30px high; calendar days are 32px high but roughly 31px wide, just below the project's 32px target.

### 3. Enabled file-size filter, 1280px

![Enabled file-size filter](03-file-size-enabled-en-1280.png)

The native checkbox and enabled fields communicate state clearly. Condition, value, and unit preserve familiar form structure and match the accepted visual system. The disabled-to-enabled transition is one of the strongest parts of the configuration rail.

### 4. Simplified Chinese dashboard, 1080px

![Simplified Chinese dashboard](04-dashboard-default-zh-1080.png)

Localization is complete and the three-column layout stays intact without page-level overflow. The table's initial horizontal position hides the Status column and clips Time. Since pending/synced state drives the primary task, status should remain visible without horizontal scrolling at this reference width.

### 5. Simplified Chinese date popover, 1080px

![Simplified Chinese date popover](05-start-date-popover-zh-1080.png)

The localized calendar, shortcuts, and actions fit cleanly and remain unclipped. Chinese labels improve shortcut compactness, but the same sub-32px target-size issue remains.

### 6. Stacked dashboard, 720px

![Stacked Simplified Chinese dashboard](06-dashboard-stacked-zh-720.png)

The header, configuration, table, preview, and footer stack correctly. The page width and document width both measured 720px, so there is no page-level horizontal overflow. The page becomes about 1955px tall, with configuration occupying most of the first screen; users must scroll a long distance before reaching images and again before reaching the preview.

### 7. Selected-image state, 1280px

![Selected image dashboard](07-image-selected-en-1280.png)

The green selection rail, tinted row, checkmark, action count, and solid sync button form a strong state-change chain. However, the row is a clickable `tr` with `tabIndex=-1`, no interactive role, and a decorative checkmark rather than a native checkbox. Keyboard users cannot reach or toggle the core selection control.

## Strengths

- Studio Rail is implemented faithfully: quiet technical-paper surfaces, disciplined green emphasis, compact density, and minimal decorative depth.
- The main task architecture is strong. Configuration, results, preview, actions, and feedback remain simultaneously available at desktop sizes.
- English and Simplified Chinese layouts remain coherent at the tested reference widths.
- Responsive reflow avoids page-level horizontal overflow at 720px.
- Native disabled controls, visible focus treatment, icon-plus-text status, and the selected-row treatment all provide useful redundant state cues.
- The production frontend build passes and the browser run produced no console warnings or errors.

## Highest-impact risks

1. **Keyboard-inaccessible table selection.** This blocks a core workflow for keyboard and assistive-technology users. Use a native checkbox in each row, or make the row an explicitly focusable selectable control with Space/Enter support and `aria-selected`. Preserve Shift/Ctrl behavior as an enhancement rather than the only advanced path.
2. **Preview and selection state are conflated.** Either show a true empty preview until the user selects a row, or add a distinct active-preview treatment to the row whose metadata appears in the preview. Keep “previewed” and “selected for sync” visually separate if both concepts remain.
3. **Targets are smaller than the accepted 32px minimum.** Toolbar buttons measure 24–28px high; date shortcuts measure 30px. Raise compact actions to at least 32px and let the toolbar scroll when necessary.
4. **Footer text is too faint and small.** The 10px muted footer text measures about 3.37:1 against the off-white canvas, below the usual 4.5:1 target for normal text. Use the secondary ink color and/or increase the size to 11–12px.
5. **Status disappears at 1080px.** Keep Status visible by moving it before Time, making it sticky at the table's right edge, or tightening lower-priority columns. Horizontal scrolling can remain for secondary metadata.

## Opportunity areas

- At 720px, make Configuration collapsible and show a short active-filter summary so the image list is reachable sooner.
- Consider a compact selected-count label next to Images; this would reinforce selection without relying only on the header button count.
- Keep the current sparse preview stage, but reduce its mobile height when no actual image can be shown.

## Evidence limits

- Browser-preview mode uses demo rows and cannot show local images, native directory pickers, Tauri dialogs, archive/delete confirmation, filesystem errors, or real sync progress.
- Screenshots do not prove full WCAG conformance. Screen-reader output, 200% zoom, high-contrast mode, reduced motion, and all keyboard sequences still need dedicated testing.
- The row focusability, target sizes, viewport overflow, and footer contrast noted above were checked from the live DOM during this audit; other accessibility statements remain visual risks rather than compliance claims.

