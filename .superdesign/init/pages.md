# Page Dependency Trees

## / (Image Sync Workspace)

Entry: `src/main.tsx`

Dependencies:

- `src/main.tsx`
  - `src/i18n.ts`
  - `src/styles.css`
  - `react-day-picker/style.css` (package stylesheet)
  - `public/favicon.svg` (document icon via `index.html`)

The page is self-contained in `src/main.tsx`; all presentational components are colocated in that file.

