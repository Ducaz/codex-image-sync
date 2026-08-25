# Extractable Components

There are no multi-page shared layout components. The single-screen `App` shell is page-specific, so it should stay source context rather than be extracted as a reusable DraftComponent.

## PathField

- Source: `src/main.tsx`
- Category: basic
- Description: Source/target directory row with path display and actions.
- Extractable props: `label`, `value`, `onChoose`, `onOpen`
- Hardcoded: FolderOpen and ExternalLink icon choices, CSS class names.

## DateTimeField

- Source: `src/main.tsx`
- Category: basic
- Description: Localized date/time picker with quick ranges.
- Extractable props: `label`, `placeholder`, `date`, `time`, `open`, `language`
- Hardcoded: DayPicker structure, 1/3/7/30-day presets, icon-free field anatomy.

## PreviewPanel

- Source: `src/main.tsx`
- Category: basic
- Description: Preview stage with status and selected-file metadata.
- Extractable props: selected item and localized labels.
- Hardcoded: Eye and Image icon choices, status anatomy, checker-stage treatment.

## Sortable

- Source: `src/main.tsx`
- Category: basic
- Description: Sortable table heading.
- Extractable props: `label`, `column`, `sortKey`, `direction`
- Hardcoded: ChevronsUpDown icon and compact table-header styling.

