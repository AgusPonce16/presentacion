# AuditoriaPagos — Persistent Agent Memory

## Project Identity
- Sistema de Auditoría de Pagos — PILAY S.A.
- Compara transacciones Payway (Decidir) vs MySQL (`importacion_pago_detalle`)
- Stack: Python + Flask backend, Bootstrap 5 + DataTables + vanilla JS frontend
- Entry point: `app.py` (runs on port 8080, debug=True)

## Canonical File Structure (CONFIRMED)
```
AuditoriaPagos/
├── app.py
├── requirements.txt
├── static/
│   ├── css/
│   │   ├── variables.css      # :root tokens only — loaded FIRST always
│   │   ├── base.css           # reset, html/body shared base
│   │   └── pages/
│   │       ├── login.css      # login page styles
│   │       └── index.css      # dashboard styles
│   └── js/
│       └── pages/
│           ├── login.js       # togglePassword()
│           └── index.js       # full dashboard logic (fmt, BADGES, consultar, renderTable, etc.)
└── templates/
    ├── login.html
    └── index.html
```

## Design Token Conventions (variables.css)
- Colors: `--color-primary`, `--color-primary-dark`, `--color-primary-light`
- Secondary BGs: `--color-secondary-bg`, `--color-secondary-bg2`
- Greens: `--color-secondary-green`, `--color-secondary-green2`, `--color-secondary-green3`
- Greys: `--color-grey-100` through `--color-grey-900`
- States: `--color-success`, `--color-danger`, `--color-warning`
- Extended palette: `--color-error-text/bg/dark`, `--color-amber-*`, `--color-violet*`, `--color-red-bg/border`, `--color-yellow-bg/border`
- Shadows: `--shadow-card`, `--shadow-button`, `--shadow-header`
- Radii: `--radius-sm/md/lg/btn`
- Spacing: `--space-xs/sm/md/lg/xl/2xl`

## CSS Class Conventions
- `cell-unidad` / `cell-email`: max-width constraints for truncated table cells (replaced inline styles)
- `diff-ok` / `diff-err`: colored difference values in DataTable (replaced inline styles)
- `badge-impaga`: warning-colored badge for BD state (replaced inline style)
- `last-refresh-text` / `row-count-text`: grey 12px helper text (replaced inline styles)
- `imp-item-bordered`: border-right separator for import summary columns (replaced inline styles)
- `loading-text`: loading paragraph style (replaced inline style)

## Flask Routes
- `GET/POST /login` → renders `login.html` (arg: `error`)
- `GET /logout` → clears session, redirects to login
- `GET /` → renders `index.html` (arg: `user`, requires login)
- `POST /api/audit` → JSON body `{fecha}` → returns `{results, summary, db_errors}`

## JS Architecture Notes
- No ES modules — plain scripts, loaded after CDN dependencies
- `index.js` is self-contained: globals `dt`, `allData`, `autoOn`, `autoTimer`
- `fetch('/api/audit')` is the only HTTP call — lives in `consultar()` inside `index.js`
- DataTables custom filter uses `$.fn.dataTable.ext.search.push()`
- `#tablePagos` requires `width:100% !important` in CSS (DataTables needs it)

## Anti-patterns Found and Fixed (2026-03-04)
- Both templates had full `<style>` blocks (216 and 451 lines respectively)
- login.html had `style="display:none"` on `#iconEyeOff` — fixed via `#iconEyeOff { display:none }` in login.css
- index.html had 9 inline `style=` attributes — all replaced with CSS classes
- index.html DataTable `<table>` had `style="width:100%"` — moved to `#tablePagos` rule in index.css
- No `static/` directory existed before this refactor
