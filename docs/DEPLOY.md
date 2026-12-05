# Shortcuts+ site layout

- `/` — home
- `/library/` — catalog (legacy `/library.html` forwards here)
- `/shortcut/{id}` — detail template served via the Cloudflare detail route
- `/full.html?shortcut={id}` and legacy index links remain compatible
- `/assets/` — shared UI assets
- `/data/shortcuts.json` — legacy index mapping

The production registry is accessed through `https://api.shortcuts.plus/v1/shortcuts` and `https://api.shortcuts.plus/v1/shortcuts/{id}`. The `shortcuts-registry-api` Worker uses a service binding to the existing `shortcuts-info` Worker; retain the original D1 database. The old registry hostname and static directory are retired. GitHub Pages hosts the main site; the Cloudflare detail route serves the template for arbitrary registered identifiers. Account endpoints remain on auth.shortcuts.plus. See https://docs.shortcuts.plus/ for the full API reference.

Run `node --test test/*.test.mjs` before publishing. The registry implementation in this repository is a test/reference implementation, not the currently deployed backend.
