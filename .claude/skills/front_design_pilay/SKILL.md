---
name: front_design_pilay
description: Build production-grade, responsive frontend interfaces using PILAY S.A.'s official design system. Use this skill whenever Agus asks to create, build, or improve any web interface, dashboard, landing page, form, report page, or UI component for PILAY. Triggers on: "haceme una página", "dashboard", "formulario", "landing", "panel", "interfaz", "front", "diseño web", "página responsive", or any request involving HTML/CSS/JS output for PILAY systems. Always use this skill when building frontend for PILAY — it contains the exact colors, typography, components, and patterns from the official Figma design system.
---

# PILAY Frontend Design System

Sistema de diseño oficial de PILAY S.A. para construir interfaces web profesionales, responsivas y coherentes con la identidad visual de la empresa.

## Stack Tecnológico

- **HTML5 + CSS3 + JavaScript vanilla** (preferido para frontend)
- **Bootstrap 5** para grillas y utilidades cuando se pida
- **Tailwind CSS** como alternativa si se solicita
- **Python + Flask** para páginas con backend dinámico (NUNCA PHP)
- Google Fonts: `Inter` (única tipografía del sistema)

---

## Colores — CSS Variables

Siempre declarar estas variables en `:root` al inicio del CSS:

```css
:root {
  /* Brand Primary */
  --color-primary-dark:   #001E61;  /* Azul marino — headers, navbar, cards title */
  --color-primary:        #004BEE;  /* Azul eléctrico — botones primarios, links activos */
  --color-primary-light:  #93D3B8;  /* Verde menta — accents, menu activo, badges */

  /* Brand Secondary */
  --color-secondary-bg:   #D7E3F9;  /* Azul muy claro — fondos de sección, hover suave */
  --color-secondary-bg2:  #F5F9FF;  /* Blanco azulado — fondo de página */
  --color-secondary-green:#00843E;  /* Verde oscuro — estado "Paga", éxito */
  --color-secondary-green2:#7FBB6D; /* Verde medio */
  --color-secondary-green3:#DBF2DB; /* Verde muy claro — fondo badge éxito */

  /* Greys */
  --color-white:    #FFFFFF;
  --color-grey-100: #F2F2F2;
  --color-grey-200: #D2D2D2;
  --color-grey-300: #8B8B8B;
  --color-grey-400: #414141;
  --color-grey-900: #222222;

  /* Alerts */
  --color-success: #06AB70;  /* Verde — éxito */
  --color-danger:  #F11212;  /* Rojo — error, "Impaga" */
  --color-warning: #FFAB00;  /* Amarillo — advertencia */

  /* Shadows */
  --shadow-card:    0 2px 8px rgba(0, 30, 97, 0.08);
  --shadow-button:  0 2px 6px rgba(0, 75, 238, 0.25);
  --shadow-header:  0 2px 12px rgba(0, 30, 97, 0.12);

  /* Border radius */
  --radius-sm:  4px;
  --radius-md:  8px;
  --radius-lg:  12px;
  --radius-btn: 6px;

  /* Spacing base */
  --space-xs:  4px;
  --space-sm:  8px;
  --space-md:  16px;
  --space-lg:  24px;
  --space-xl:  32px;
  --space-2xl: 48px;
}
```

---

## Tipografía

**Única fuente:** `Inter` (Google Fonts)

```html
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
```

```css
body {
  font-family: 'Inter', sans-serif;
  color: var(--color-grey-900);
  background: var(--color-secondary-bg2);
}

/* Headlines */
h1 { font-size: 24px; font-weight: 700; color: var(--color-primary-dark); }
h2 { font-size: 22px; font-weight: 600; color: var(--color-primary-dark); }

/* Titles */
.title-1    { font-size: 22px; font-weight: 600; }
.title-2    { font-size: 22px; font-weight: 500; }

/* Body */
.body-1     { font-size: 16px; font-weight: 700; }
.body-2     { font-size: 16px; font-weight: 400; }
.body-3     { font-size: 14px; font-weight: 500; }
.body-sm    { font-size: 14px; font-weight: 400; }

/* Caption */
.caption    { font-size: 12px; font-weight: 400; color: var(--color-grey-300); }
```

---

## Componentes

Ver `references/components.md` para código completo de cada componente.

### Resumen de componentes disponibles:
- **Buttons**: Primary, Secondary, Ghost, Link, con/sin dropdown, con íconos
- **Cards**: Básica, Accordion Card (contratos), Card con header azul marino
- **Tags/Badges**: Paga (verde), Impaga (rojo), estado genérico
- **Inputs**: Text field con label flotante, password toggle, error state
- **Dropdowns / Selects**: Con label, agrupados (Grupo + Número + Fecha)
- **Filters**: Panel de filtros con selects + botón Aplicar
- **Menu / Sidebar**: Botones de menú small y large, ítem activo en verde menta
- **Tables**: Con columnas, estado badge, botón Acciones
- **Survey/Rating**: Estrellas con label
- **Navbar / Header**: Fondo azul marino con logo PILAY blanco

---

## Layout y Estructura

```css
/* Página tipo dashboard */
.pilay-layout {
  display: grid;
  grid-template-columns: 240px 1fr;
  min-height: 100vh;
  background: var(--color-secondary-bg2);
}

/* Sidebar */
.pilay-sidebar {
  background: var(--color-white);
  border-right: 1px solid var(--color-grey-200);
  box-shadow: var(--shadow-header);
  padding: var(--space-lg) 0;
}

/* Main content */
.pilay-main {
  padding: var(--space-xl);
  overflow-y: auto;
}

/* Header/Navbar */
.pilay-navbar {
  background: var(--color-primary-dark);
  color: var(--color-white);
  padding: var(--space-md) var(--space-xl);
  box-shadow: var(--shadow-header);
}
```

---

## Responsive

- **Mobile-first** siempre
- Breakpoints: `sm: 576px`, `md: 768px`, `lg: 992px`, `xl: 1200px`
- En mobile: sidebar colapsa a hamburger menu
- Cards se apilan en columna única
- Tablas con scroll horizontal en mobile

---

## Reglas de Diseño PILAY

1. **Nunca** usar colores fuera de la paleta definida
2. **Siempre** usar Inter como fuente
3. Headers de sección y navbar: fondo `#001E61` (azul marino)
4. Botones primarios: `#004BEE` con hover a `#001E61`
5. Ítem de menú activo: fondo `#93D3B8` (verde menta claro), texto oscuro
6. Cards con sombra suave `var(--shadow-card)`, nunca borde pesado
7. Inputs con label flotante y borde `#004BEE` en focus
8. Badge "Paga" → verde `#06AB70` | Badge "Impaga" → rojo `#F11212`
9. Fondo general de página: `#F5F9FF` (blanco azulado muy suave)
10. Separadores de sección: `border-bottom: 1px solid var(--color-grey-200)`

---

## Proceso de Construcción

1. Leer este SKILL.md y `references/components.md`
2. Identificar qué tipo de interfaz se pide (dashboard / landing / formulario / reporte)
3. Declarar variables CSS al inicio
4. Importar Inter desde Google Fonts
5. Construir layout base (navbar + sidebar si aplica + main)
6. Agregar componentes según la funcionalidad pedida
7. Aplicar responsive con media queries
8. Revisar coherencia visual con la paleta PILAY

Para código de componentes específicos → leer `references/components.md`

