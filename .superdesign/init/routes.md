# Routes

The app uses a single Vite entry point and does not use a client-side router.

| URL | Entry | Layout |
| --- | --- | --- |
| `/` | `src/main.tsx` → `App` | Root shell in `App` |

The root screen renders the command header, source/target directory fields, filter strategy controls, sortable image table, preview panel, pagination, and status summary.

## Full entry HTML

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Codex Image Sync</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

