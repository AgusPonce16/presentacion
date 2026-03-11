# PILAY Frontend Builder - Persistent Memory

## CSS Architecture Notes

- `styles.css` = portal usuario (base_user.html). `.toast` uses slide-in from right via `.toast-container`.
- `superadmin.css` = admin + superadmin panels (base_admin.html, base_superadmin.html). `.toast` uses centered overlay pattern — this conflict with styles.css is intentional.
- Load order: styles.css → superadmin.css (superadmin.css wins on conflicts).

## Responsive / Mobile Navigation

### Portal Usuario (base_user.html + styles.css)
- Hamburger button: `#hamburgerBtn` (.hamburger-btn), visible at ≤1024px.
- Mobile menu panel: `#mobileNav` (.mobile-nav), positioned sticky top:68px.
- Toggle logic: `initHamburger()` in `static/js/app.js`.
- Classes toggled: `.open` on both button and panel.
- `.navbar-nav` is hidden via `display:none` at ≤1024px (CSS only, no JS needed).

### Admin / SuperAdmin (base_admin.html, base_superadmin.html + superadmin.css)
- Hamburger button: `#headerHamburgerBtn` (.header-hamburger-btn), visible at ≤992px (same breakpoint as `.header-nav { display:none }`).
- Mobile menu panel: `#headerMobileNav` (.header-mobile-nav), positioned sticky top:65px (header height in superadmin.css).
- Toggle logic: `initHeaderHamburger()` in `static/js/superadmin.js`.
- Classes toggled: `.open` on both button and panel.
- The hamburger button uses `margin-left:auto; margin-right:0.75rem` to push itself between the nav (hidden) and the `.header-user` dropdown.

## Template Patterns

- `base_user.html`: `{% block modals %}` at end of `{% block body %}`, before `{% block scripts %}`.
- `base_admin.html` / `base_superadmin.html`: `.header-mobile-nav` div lives OUTSIDE `.app-layout`, directly before `{% block modals %}`.
- Jinja2 blocks in bases: title, stylesheets, cdn_scripts, content, modals, page_scripts.

## JS Conventions

- `app.js`: handles session, fetch wrapper, initApp, toggleDropdown (user portal), initHamburger (user portal).
- `superadmin.js`: handles nav dropdowns (initDropdowns) and initHeaderHamburger for admin/superadmin header.
- Page JS files only contain page-specific logic.

## Known Inline Style Exceptions in Templates

- `base_user.html` footer uses inline style (pre-existing, not introduced by us). Do not touch.
- `lista-reclamos.html` modal form-group had inline styles (pre-existing, left as-is).
