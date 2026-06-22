# Repository Guidelines

## Project Structure & Module Organization

This repository is a Tauri 2 desktop app with a React 19 frontend.

- `src/` contains the Vite frontend. `src/main.tsx` holds the app logic and React components; `src/styles.css` holds global styling.
- `src/assets/` stores images and static UI assets.
- `src-tauri/` contains the Rust backend, Tauri configuration, app capabilities, icons, and Cargo metadata.
- `public/` holds static files served by Vite.
- `dist/`, `node_modules/`, and `src-tauri/target/` are generated outputs and should not be edited by hand.

## Build, Test, and Development Commands

- `npm install` installs frontend dependencies and the Tauri CLI.
- `npm run dev` starts the browser Vite preview; Tauri-only APIs use demo data in this mode.
- `npm run build` runs TypeScript checks and builds the frontend into `dist/`.
- `npm run preview` serves the built frontend locally.
- `npm run tauri:dev` starts the full desktop app. Rust and Cargo must be installed.
- `npm run tauri:build` creates a production desktop build.

## Coding Style & Naming Conventions

Use TypeScript for frontend code and Rust 2021 for backend commands. Follow the existing style: two-space indentation in TSX/CSS-facing code, four-space indentation in Rust, double quotes in TypeScript, and `camelCase` for TypeScript fields. Rust structs use `snake_case` internally with `#[serde(rename_all = "camelCase")]` for frontend API compatibility. Keep Tauri command names in `snake_case`, such as `scan_images` and `sync_images`.

Prefer small, typed helpers for filtering, sorting, path handling, and data transformation. Use `lucide-react` icons for UI actions when available.

## Testing Guidelines

No dedicated test script is configured yet. Before submitting changes, run `npm run build` at minimum. For desktop behavior, also run `npm run tauri:dev` after installing Rust. If adding tests, colocate them near the code they cover or use a clearly named test directory. Prefer names such as `filterItems.test.ts`.

## Commit & Pull Request Guidelines

This checkout does not include Git history, so no project-specific commit convention can be inferred. Use concise, imperative commit messages, for example `Add ignore rule editor` or `Fix image scan sorting`.

Pull requests should include a short summary, verification steps, linked issues when relevant, and screenshots or recordings for UI changes. Call out changes to Tauri permissions, filesystem access, or config behavior.

## Security & Configuration Tips

Review `src-tauri/capabilities/default.json` when adding plugins or filesystem access. Keep user paths configurable through the app rather than hard-coded, and avoid committing generated build artifacts or machine-specific configuration.
