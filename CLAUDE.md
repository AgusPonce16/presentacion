# Sistema Post-Entrega PILAY S.A.

> **Memoria del Proyecto** - Este archivo contiene toda la información relevante para el desarrollo del sistema.

---

## Descripción General

Sistema de gestión post-entrega para **PILAY S.A.**, una empresa inmobiliaria con presencia en múltiples plazas de Argentina. El sistema permite gestionar reclamos, comunicación con propietarios, proveedores y seguimiento de garantías después de la entrega de departamentos.

---

## Plazas/Sucursales

| Código | Ciudad | Color Identidad | Base de Datos |
|--------|--------|-----------------|---------------|
| `PAR` | Paraná | Naranja `#F59E0B` | `parana_test` (local) / `s9000143_prn` (prod) |
| `STA` | Santa Fe | Verde `#00843E` | `s9000143_sfn` |
| `ROS` | Rosario | Azul `#0048EE` | `s9000143_rn` |
| `CBA` | Córdoba | Gris `#6B7280` | `s9000143_con` |

---

## Stack Tecnológico

| Capa | Tecnología |
|------|------------|
| **Frontend** | HTML5 + CSS3 + JavaScript Vanilla |
| **Templating** | Jinja2 (herencia de templates, bloques por sección) |
| **Backend** | Python 3 + Flask + Flask Blueprints |
| **Base de Datos** | MySQL 5.7 / MariaDB (4 BDs, una por plaza) via XAMPP |
| **Conexión BD** | PyMySQL + DBUtils PooledDB (pool de conexiones por plaza) |
| **Rate Limiting** | Flask-Limiter (10/min en login, 300/min general) |
| **Configuración** | python-dotenv (.env para credenciales) |
| **JSON** | CustomJSONProvider (timedelta, date, Decimal) |
| **Hosting** | Hosting compartido |

---

## Arquitectura Multi-Plaza

### Flujo de Conexión
1. Usuario entra a `login-{plaza}.html` → POST `/api/auth/login` con `{ username, password, plaza: "par" }`
2. Backend conecta a la BD de esa plaza, autentica, devuelve `{ ok, user, plaza, rol, ... }`
3. Frontend guarda `plaza` en `pilay_session` (localStorage)
4. **Todas las llamadas fetch** incluyen automáticamente header `X-Plaza: par` (wrapper en app.js)
5. Cada Blueprint lee `X-Plaza` → conecta a la BD correcta via `get_db_for_request()`

### Decorator `@require_plaza`
Todas las rutas (excepto login) usan `@require_plaza` que valida el header `X-Plaza`.

### Diferencias entre BDs
Las 4 BDs deberían tener esquema idéntico después de ejecutar `docs/migrations/migracion_universal.sql`.
- Columnas extra por plaza no rompen queries: Córdoba tiene `adm_nro`, `adm_dire`; Rosario tiene `pack_mejoras`
- **No hay código de fallback** para diferencias de esquema — todas las BDs deben estar migradas
- Para migrar STA/ROS/CBA: ejecutar `docs/migrations/migracion_universal.sql` en phpMyAdmin

---

## Estructura de Carpetas

```
post-entrega/
├── CLAUDE.md                    # Memoria del proyecto
├── requirements.txt             # flask, flask-cors, pymysql, python-dotenv, flask-limiter, DBUtils
├── server.py                    # Entry point (load_dotenv, CORS, rate limiter, blueprints)
├── .env                         # Credenciales locales (git-ignored)
├── .env.example                 # Template de variables de entorno (committed)
│
├── src/
│   ├── api/                     # Flask Blueprints API (11 módulos)
│   │   ├── __init__.py
│   │   ├── auth.py              # /api/auth/* (login, rate-limited 10/min)
│   │   ├── reclamos.py          # /api/reclamos/* (CRUD usuario)
│   │   ├── catalogos.py         # /api/catalogos/* (LRSI cascada + ABM)
│   │   ├── usuario.py           # /api/usuario/* (perfil/propiedades)
│   │   ├── admin_reclamos.py    # /api/admin/reclamos/* (lista/papelera/config)
│   │   ├── admin_edificios.py   # /api/admin/edificios/* + grupos
│   │   ├── admin_usuarios.py    # /api/admin/usuarios/* (ABM + carga Excel)
│   │   ├── admin_proveedores.py # /api/admin/categorias/* + proveedores/*
│   │   ├── admin_estadisticas.py # /api/admin/estadisticas (dashboard)
│   │   ├── boleta_proveedor.py  # Asignar proveedores a reclamos
│   │   └── archivos.py          # Evidencias/archivos de reclamos
│   │
│   ├── database/                # Capa de base de datos
│   │   ├── __init__.py
│   │   ├── config.py            # PLAZA_DB_CONFIGS (4 plazas, valores desde .env)
│   │   └── connection.py        # PooledDB por plaza, get_db(), @require_plaza
│   │
│   ├── helpers/                 # Utilidades compartidas
│   │   ├── __init__.py
│   │   ├── json_provider.py     # CustomJSONProvider
│   │   ├── auth_helpers.py      # check_password(), get_iniciales()
│   │   └── extensions.py        # Flask-Limiter instance (evita imports circulares)
│   │
│   └── views/
│       └── routes.py            # Blueprint de vistas Jinja2 (todas las URLs de páginas)
│
├── templates/                   # Jinja2 templates (herencia de base_*.html)
│   ├── base.html                # Root: <html>, <head>, Google Fonts, meta
│   ├── base_auth.html           # Login layout
│   ├── base_user.html           # Navbar usuario + styles.css
│   ├── base_admin.html          # Header admin + styles.css + superadmin.css
│   ├── base_superadmin.html     # Header SA (con dropdowns) + styles.css + superadmin.css
│   ├── auth/
│   │   └── login.html           # Login único parametrizado (reemplaza los 4 login-*.html)
│   ├── user/
│   │   ├── mis-reclamos.html
│   │   ├── nuevo-reclamo.html
│   │   ├── detalle-reclamo.html
│   │   └── mis-datos.html
│   ├── admin/
│   │   ├── lista-reclamos.html
│   │   ├── papelera.html
│   │   ├── detalle-reclamo.html
│   │   └── proveedores.html
│   ├── superadmin/
│   │   ├── lista-reclamos.html
│   │   ├── papelera.html
│   │   ├── detalle-reclamo.html
│   │   ├── estadisticas.html
│   │   ├── catalogos.html
│   │   ├── edificios.html
│   │   ├── grupos.html
│   │   └── usuarios.html
│   └── shared/
│       └── post.html            # Landing page
│
├── static/                      # Assets estáticos
│   ├── css/
│   │   ├── styles.css           # CSS base y portal usuario
│   │   ├── superadmin.css       # CSS admin/superadmin
│   │   ├── login.css            # CSS login
│   │   ├── post.css             # CSS landing
│   │   ├── user-mis-datos.css
│   │   ├── user-detalle-reclamo.css
│   │   ├── sa-estadisticas.css
│   │   ├── sa-catalogos.css
│   │   ├── sa-edificios.css
│   │   ├── sa-grupos.css
│   │   └── sa-usuarios.css
│   ├── js/
│   │   ├── app.js               # Global: fetch wrapper, sesión, getSession(), initApp()
│   │   ├── superadmin.js        # Dropdowns SA + showToast
│   │   └── pages/
│   │       ├── login.js
│   │       ├── user-mis-reclamos.js
│   │       ├── user-nuevo-reclamo.js
│   │       ├── user-detalle-reclamo.js
│   │       ├── user-mis-datos.js
│   │       ├── sa-estadisticas.js
│   │       ├── sa-papelera.js
│   │       ├── sa-lista-reclamos.js
│   │       ├── sa-detalle-reclamo.js
│   │       ├── sa-catalogos.js
│   │       ├── sa-edificios.js
│   │       ├── sa-grupos.js
│   │       ├── sa-usuarios.js
│   │       ├── admin-lista-reclamos.js
│   │       ├── admin-papelera.js
│   │       ├── admin-detalle-reclamo.js
│   │       └── admin-proveedores.js
│   └── img/
│       └── LOGO2.png
│
├── uploads/                     # Archivos subidos (fotos, docs)
│   └── .gitkeep
├── .gitignore
└── docs/
    ├── migrations/              # Scripts SQL de migración
    │   ├── migracion_universal.sql   # Migración completa idempotente (STA/ROS/CBA/PAR)
    │   ├── create_test_users.sql     # Usuarios de prueba (superadmin/constructora/testuser)
    │   ├── migracion_parana.sql      # Migración original Paraná (referencia)
    │   ├── migracion_cordoba.sql     # Migración Córdoba (referencia)
    │   ├── migracion_v2_estados.sql  # Tabla estados (referencia)
    │   ├── migracion_v3_tipo_vinculo.sql # Tipo vínculo (referencia)
    │   ├── normalizacion_adm_level.sql   # adm_level VARCHAR→INT (referencia)
    │   ├── add_lrsi_tracking.sql     # Tracking LRSI (referencia)
    │   └── run_migration.py          # Script Python para ejecutar migraciones
    ├── schemas/
    │   ├── s9000143_prn (1).sql # Schema Paraná (referencia)
    │   ├── s9000143_sfn.sql     # Schema Santa Fe (referencia)
    │   ├── s9000143_rn.sql      # Schema Rosario (referencia)
    │   └── s9000143_con.sql     # Schema Córdoba (referencia)
    └── reference/               # Documentos de referencia del negocio
```

### URLs de Páginas

| URL | Template | Descripción |
|-----|----------|-------------|
| `/post` | `shared/post.html` | Landing page |
| `/login/<plaza>` | `auth/login.html` | Login parametrizado (par/sta/ros/cba) |
| `/user/mis-reclamos` | `user/mis-reclamos.html` | Portal usuario |
| `/user/nuevo-reclamo` | `user/nuevo-reclamo.html` | |
| `/user/detalle-reclamo` | `user/detalle-reclamo.html` | |
| `/user/mis-datos` | `user/mis-datos.html` | |
| `/admin/lista-reclamos` | `admin/lista-reclamos.html` | Panel admin |
| `/admin/papelera` | `admin/papelera.html` | |
| `/admin/detalle-reclamo` | `admin/detalle-reclamo.html` | |
| `/admin/proveedores` | `admin/proveedores.html` | |
| `/superadmin/lista-reclamos` | `superadmin/lista-reclamos.html` | Panel SA |
| `/superadmin/papelera` | `superadmin/papelera.html` | |
| `/superadmin/detalle-reclamo` | `superadmin/detalle-reclamo.html` | |
| `/superadmin/estadisticas` | `superadmin/estadisticas.html` | |
| `/superadmin/catalogos` | `superadmin/catalogos.html` | |
| `/superadmin/edificios` | `superadmin/edificios.html` | |
| `/superadmin/grupos` | `superadmin/grupos.html` | |
| `/superadmin/usuarios` | `superadmin/usuarios.html` | |

---

## Tipos de Usuario

| Rol | `adm_level_id` | `level_nombre` | Descripción |
|-----|----------------|----------------|-------------|
| **Usuario** | 3 | `User` | Propietario - Portal de reclamos |
| **Admin** | 2 | `Admin` | Administrador por plaza |
| **Super Admin** | 1 | `SuperAdmin` | Control total del sistema |

Todos los usuarios están en la tabla `admin` con el campo `adm_level_id` (FK a tabla `adm_level`).

---

## Base de Datos

### Configuración Local (XAMPP)
- **Motor:** MySQL 5.7
- **Host:** localhost:3306
- **User:** root (sin contraseña)
- **BD activa:** `parana_test`

### Tablas Principales

| Tabla | Uso |
|-------|-----|
| `admin` | Todos los usuarios (user, admin, SA) con auditoría |
| `adm_level` | Niveles de usuario (1=SuperAdmin, 2=Admin, 3=User) |
| `problema` | Reclamos/tickets |
| `chat` | Mensajes de reclamos |
| `rubro` | Catálogo rubros (17 rubros) |
| `lugar` | Catálogo lugares: Espacios comunes, Departamento, Cochera, Local comercial (4 registros) |
| `sector` | Catálogo sectores (ex-lugar, renombrado; 21 sectores: Cocina, Baño, Dormitorio, etc.) |
| `item` | Catálogo items (57 items) |
| `lrsi` | Tabla de combinaciones válidas Lugar→Rubro→Sector→Item (194 registros) con auditoría |
| `edificio` | Edificios con auditoría (7 campos obligatorios) |
| `grupo` | Grupos de administración |
| `proveedor` | Proveedores |
| `prove_cat` | Categorías de proveedores |
| `boleta_proveedor` | Asignación proveedor↔reclamo |
| `archivos` | Evidencias/fotos/documentos |
| `rechazado` | Reclamos en papelera (re_id, re_pro_id, re_fecha, re_usuario, re_motivo) |

### Columnas renombradas / migradas
- `proveedor.prove_rubro_id` → `prove_cat_id` (referencia a prove_cat, no a rubro)
- Tabla `lugar` renombrada a `sector` (columnas: `sector_id`, `sector_nombre`; se eliminó `lugar_rubro`)
- Nueva tabla `lugar` creada (4 registros: Espacios comunes, Departamento, Cochera, Local comercial)
- `problema.pro_lugar` → `problema.pro_sector` (apunta a tabla sector)
- Nueva columna `problema.pro_lugar` (apunta a tabla lugar)
- Se eliminó `rubro.opcion_rubro` y `item.item_lugar`
- Nueva tabla `lrsi` (lrsi_id, lrsi_lugar, lrsi_rubro, lrsi_sector, lrsi_item, lrsi_fecha_creacion, lrsi_creado_por) con 194 combinaciones válidas
- `admin.adm_level` (VARCHAR) → `admin.adm_level_id` (INT FK) - Normalización a tabla `adm_level`
  - Migración: 'SA' → 1, 'Administrador' → 2, 'user' → 3

### Auditoría agregada
- `admin`: adm_fecha_creacion, adm_creado_por
- `edificio`: edi_fecha_creacion, edi_creado_por, edi_fecha_modificacion, edi_modificado_por
- `lrsi`: lrsi_fecha_creacion, lrsi_creado_por (ya implementado)

### Cascada de Selects (Nuevo Reclamo)
```
Lugar (4 opciones) → Rubro (filtrado via LRSI) → Sector (filtrado via LRSI) → Item (filtrado via LRSI)
```
Los datos de la tabla LRSI fueron cargados desde `docs/tabla combos.xlsx`.

---

## API Endpoints

### Autenticación (`src/api/auth.py`)
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login (recibe plaza en body) |

### Reclamos Usuario (`src/api/reclamos.py`)
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/reclamos?user_id=X` | Listar reclamos del usuario |
| POST | `/api/reclamos` | Crear reclamo (multipart) |
| GET | `/api/reclamos/:id` | Detalle + mensajes chat |
| POST | `/api/reclamos/:id/mensaje` | Enviar mensaje chat |

### Catálogos (`src/api/catalogos.py`) - Cascada 4 niveles via LRSI
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/catalogos/lugares` | Listar lugares (4 fijos) |
| GET | `/api/catalogos/rubros/:lugarId` | Rubros por lugar (via LRSI) |
| GET | `/api/catalogos/sectores/:lugarId/:rubroId` | Sectores por lugar+rubro (via LRSI) |
| GET | `/api/catalogos/items/:lugarId/:rubroId/:sectorId` | Items por lugar+rubro+sector (via LRSI) |
| **CRUD ABM (Super Admin)** | | |
| POST | `/api/catalogos/lugares` | Crear nuevo lugar |
| PUT | `/api/catalogos/lugares/:id` | Editar lugar |
| POST | `/api/catalogos/rubros` | Crear rubro + LRSI |
| PUT | `/api/catalogos/rubros/:id` | Editar rubro |
| POST | `/api/catalogos/sectores` | Crear sector + LRSI (modo single/multiple) |
| PUT | `/api/catalogos/sectores/:id` | Editar sector |
| POST | `/api/catalogos/items` | Crear item + LRSI (modo single/multiple) |
| PUT | `/api/catalogos/items/:id` | Editar item |
| **Master Tables + Associate** | | |
| GET | `/api/catalogos/rubros/all` | Todos los rubros (master table) |
| GET | `/api/catalogos/sectores/all` | Todos los sectores (master table) |
| GET | `/api/catalogos/items/all` | Todos los items (master table) |
| POST | `/api/catalogos/rubros/associate` | Asociar rubros existentes con lugar |
| POST | `/api/catalogos/sectores/associate` | Asociar sectores existentes con lugar+rubro |
| POST | `/api/catalogos/items/associate` | Asociar items existentes con lugar+rubro+sector |

### Perfil Usuario (`src/api/usuario.py`)
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/usuario/perfil?user_id=X` | Obtener perfil |
| PUT | `/api/usuario/perfil` | Actualizar perfil |
| GET | `/api/usuario/propiedades?user_id=X` | Listar propiedades |

### Admin Reclamos (`src/api/admin_reclamos.py`)
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/admin/reclamos` | Lista con filtros y paginación |
| GET | `/api/admin/reclamos/papelera` | Reclamos eliminados |
| POST | `/api/admin/reclamos/:id/eliminar` | Enviar a papelera |
| POST | `/api/admin/reclamos/:id/restaurar` | Restaurar de papelera |
| PUT | `/api/admin/reclamos/:id/config` | Estado/prioridad/garantía |
| POST | `/api/admin/reclamos/:id/derivar` | Derivar a grupo |
| PUT | `/api/admin/reclamos/:id/certificacion` | Certificación |

### Admin Edificios (`src/api/admin_edificios.py`)
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/admin/edificios` | Lista edificios (todos los campos + auditoría) |
| POST | `/api/admin/edificios` | Crear edificio (con auditoría) |
| PUT | `/api/admin/edificios/:id` | Actualizar edificio (con auditoría) |
| GET | `/api/admin/edificios/:id/usuarios` | Usuarios del edificio |
| GET | `/api/admin/grupos` | Lista grupos admin |
| POST | `/api/admin/grupos` | Crear grupo |
| PUT | `/api/admin/grupos/:id` | Editar grupo (actualiza adm_grupo en admin automáticamente) |
| DELETE | `/api/admin/grupos/:id` | Eliminar grupo (solo si no tiene admins asignados) |

### Proveedores (`src/api/admin_proveedores.py`)
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET/POST | `/api/admin/categorias` | CRUD categorías |
| PUT/DELETE | `/api/admin/categorias/:id` | Editar/eliminar categoría |
| GET/POST | `/api/admin/proveedores` | CRUD proveedores |
| PUT/DELETE | `/api/admin/proveedores/:id` | Editar/eliminar proveedor |

### Boleta Proveedor (`src/api/boleta_proveedor.py`)
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/reclamos/:id/proveedores` | Proveedores asignados |
| POST | `/api/reclamos/:id/proveedores` | Asignar proveedor |
| DELETE | `/api/boleta-proveedor/:id` | Desasignar proveedor |

### Estadísticas (`src/api/admin_estadisticas.py`)
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/admin/estadisticas` | Dashboard stats con filtros |
| GET | `/api/admin/estadisticas/edificios` | Lista edificios para filtro |

### Archivos (`src/api/archivos.py`)
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/reclamos/:id/archivos` | Lista evidencias |
| POST | `/api/reclamos/:id/archivos` | Subir archivo (multipart) |
| DELETE | `/api/archivos/:id` | Eliminar archivo |

### Catálogos ABM (`src/api/catalogos.py`) - Super Admin
| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/catalogos/lugares` | Listar lugares (4 fijos) |
| POST | `/api/catalogos/lugares` | Crear nuevo lugar |
| PUT | `/api/catalogos/lugares/:id` | Editar lugar |
| DELETE | `/api/catalogos/lugares/:id` | Eliminar lugar |
| POST | `/api/catalogos/rubros` | Crear rubro y asociar a lugar via LRSI |
| PUT | `/api/catalogos/rubros/:id` | Editar rubro |
| DELETE | `/api/catalogos/rubros/:id` | Eliminar rubro y sus LRSI |
| POST | `/api/catalogos/sectores` | Crear sector + LRSI (single o multiple rubros) |
| PUT | `/api/catalogos/sectores/:id` | Editar sector |
| DELETE | `/api/catalogos/sectores/:id` | Eliminar sector y sus LRSI |
| POST | `/api/catalogos/items` | Crear item + LRSI (single o multiple sectores) |
| PUT | `/api/catalogos/items/:id` | Editar item |
| DELETE | `/api/catalogos/items/:id` | Eliminar item y sus LRSI |

---

## Lecciones Aprendidas / Buenas Prácticas

### 1. Toast/Notificaciones
- **SIEMPRE** usar formato toast centrado con `.toast-overlay` y blur
- Incluir botón "Aceptar" para cerrar manualmente
- Tipos: `success`, `error`, `warning`, `info`

### 2. Navegación Admin vs Super Admin
- **Admin NO tiene papelera** → "Reclamos" es link directo
- **Super Admin SÍ tiene papelera** → "Reclamos" es dropdown

### 3. Upload de Fotos/Documentos
- Previews compactas: mínimo 160x120px
- Incluir botón eliminar visible en cada preview
- Validar límite ANTES del loop (no dentro de FileReader.onload)

### 4. Modales y Diálogos
- **SIEMPRE** usar `.toast-overlay` + `.toast` centrado con blur
- **NUNCA** usar `.modal` antigua
- **NUNCA** usar `confirm()`, `alert()`, ni `prompt()` del navegador (muestran "localhost dice")
- Todas las confirmaciones deben ser modales propios con botones Cancelar/Confirmar

### 5. CSS entre styles.css y superadmin.css
- `superadmin.css` debe anular `flex-direction: column` del `.toast` de `styles.css`
- Orden de carga: styles.css → superadmin.css

### 6. Serialización JSON en Flask
- MySQL TIME → timedelta → CustomJSONProvider convierte a "HH:MM:SS"
- Sin esto, el endpoint falla silenciosamente al tener mensajes chat

### 7. Multi-Plaza
- El header `X-Plaza` se inyecta automáticamente via wrapper en app.js
- El header `X-Username` se inyecta automáticamente para tracking de LRSI
- Login es la única ruta que recibe plaza en el body (no hay sesión aún)
- `@require_plaza` decorator protege todas las demás rutas

### 8. Tabla rechazado
- Columnas: `re_id`, `re_pro_id`, `re_fecha`, `re_usuario` (VARCHAR), `re_motivo`
- La columna antigua `re_pro_admin` (INT) fue migrada a `re_usuario` (VARCHAR)

### 9. Contraseñas
- **NO hashear** contraseñas - se almacenan en texto plano en `adm_pass`
- `check_password()` en `auth_helpers.py` soporta: texto plano, MD5, SHA1
- werkzeug `generate_password_hash` NO es compatible con el login existente

### 10. Extracción de JS/CSS inline
- Todo el JS vive en `static/js/pages/`
- Todo el CSS específico de página vive en `static/css/`
- Las páginas HTML solo cargan: `app.js` → `superadmin.js` → `pages/{pagina}.js`
- **NUNCA** escribir JS o CSS inline en templates HTML

### 15. Jinja2 Templates
- Todos los templates heredan de `base_*.html` via `{% extends %}`
- Bloques disponibles: `title`, `stylesheets`, `extra_css`, `cdn_scripts`, `content`, `modals`, `page_scripts`
- `{{ url_for('static', filename='...') }}` para referenciar assets
- `{{ url_for('views.nombre_ruta') }}` para links entre páginas
- El login usa variable `plaza` del contexto: `{{ plaza.nombre }}`, `{{ plaza.color }}`

### 16. Seguridad
- Rate limiting: 10 req/min en login, 300 req/min general (Flask-Limiter con storage en memoria)
- Conexiones BD via PooledDB (DBUtils): pool por plaza, `conn.close()` devuelve al pool (no cierra)
- Variables de entorno en `.env` (git-ignored); template en `.env.example`
- `SECRET_KEY` obligatorio en producción
- CORS restringido vía env var `CORS_ORIGINS`
- No hay fallback de esquema — todas las BDs deben estar migradas con `migracion_universal.sql`

### 11. Filtros de reclamos
- Filtros "Mensaje S/L" e "Informe S/L" fueron eliminados (no estaban conectados al backend)
- El filtro Estado duplicado (`selectEstadoFiltro`) fue eliminado de lista-reclamos (solo persiste en estadisticas donde sí funciona)
- Años de filtro generados dinámicamente desde 2014 hasta el año actual (no hardcodeados)
- Campo de fecha consistente: `COALESCE(pro_dia_creado, pro_dia_ini)` en backend

### 12. Excel export
- El parámetro `?export=true` en `/api/admin/reclamos` omite LIMIT/OFFSET y devuelve todos los resultados
- El frontend pasa todos los filtros activos junto con `export=true` para exportar solo lo filtrado
- Admin agrega también `&grupo=` al export

### 13. Sorting de tablas
- Sorting es client-side sobre el array `allReclamos`
- Mapeo de atributo HTML `data-sort` a campo del objeto reclamo en `sortFieldMap`
- Prioridad se ordena por peso numérico: alta=3, media=2, baja=1 (no alfabético)
- Estado visual: clases `sorted-asc` / `sorted-desc` en `<th>` con ícono rotado via CSS

### 14. ABM Catálogos (LRSI)
- **NO hay botones eliminar** - La eliminación puede romper relaciones LRSI y reclamos existentes
- **Dos modos de agregar:**  - "Nuevo": Crea nueva entidad en master table (lugar/rubro/sector/item) + entrada LRSI
  - "Asociar": Crea entrada LRSI con entidad existente de master table (permite reutilizar sectores/items en múltiples combinaciones)
- **Selección múltiple:** Sector puede asociarse a múltiples rubros, Item a múltiples sectores (mismo nombre, diferentes LRSI)
- **Endpoints `/all`:** Devuelven todas las entidades de master tables (no filtradas por LRSI)
- **Endpoints `/associate`:** Crean solo entradas LRSI sin duplicar entidades
- **Modal checkboxes:** Para selección múltiple tanto en "Asociar" como en "Agregar a Múltiples"
- **Tracking:** Cada entrada LRSI guarda `lrsi_fecha_creacion` (DATETIME) y `lrsi_creado_por` (VARCHAR) automáticamente

---

## Cómo Ejecutar

```bash
# 1. Instalar dependencias
pip install -r requirements.txt

# 2. Copiar template de configuración y ajustar credenciales
cp .env.example .env
# Editar .env con los valores correctos (BD, SECRET_KEY, etc.)

# 3. Asegurar que XAMPP MySQL esté corriendo en puerto 3306

# 4. (Primera vez) Ejecutar migracion_universal.sql en las 4 BDs via phpMyAdmin
#    Luego: docs/migrations/create_test_users.sql para usuarios de prueba

# 5. Ejecutar
python server.py

# El servidor estará en http://localhost:5000
# Login: http://localhost:5000/login/par
```

---

## Historial de Cambios

| Fecha | Descripción |
|-------|-------------|
| 2026-02-02 | Creación inicial, análisis BD, estructura carpetas |
| 2026-02-02 | Logins por plaza, decisiones técnicas, CSS framework |
| 2026-02-02 | **FASE 1 completada:** Portal usuario (4 pantallas + API) |
| 2026-02-03 | **FASE 2:** Super Admin completo (lista, papelera, detalle, fecha entrega) |
| 2026-02-04 | **Admin Panel:** Lista reclamos, detalle, ABM proveedores |
| 2026-02-05 | Fix modales, upload fotos, motivo eliminación |
| 2026-02-10 | Fix chat (JOIN adm_level), CustomJSONProvider (timedelta) |
| 2026-02-10 | Evidencias conectadas a tabla `archivos` (GET/POST/DELETE) |
| 2026-02-10 | Fix eliminar reclamo (`re_pro_admin` → `re_usuario`) |
| 2026-02-10 | Proveedores: cargar categorías/empresas desde BD, asignar via `boleta_proveedor` |
| 2026-02-10 | Rename `prove_rubro_id` → `prove_cat_id` en BD y código |
| 2026-02-10 | **REORGANIZACIÓN MAYOR:** server.py split en 9 Blueprints |
| 2026-02-10 | **MULTI-PLAZA:** Soporte 4 BDs, wrapper fetch X-Plaza |
| 2026-02-10 | Fix: app.js faltaba en páginas admin/superadmin (error "Plaza no especificada") |
| 2026-02-10 | Estadísticas: reemplazo estadisticas.php por Flask API + HTML/Chart.js |
| 2026-02-10 | Admin: filtro por grupo (`adm_grupo`) - admin ve solo su grupo, SA ve todo |
| 2026-02-10 | **REESTRUCTURA BD:** lugar→sector, nueva tabla lugar, tabla LRSI (194 combos) |
| 2026-02-10 | Cascada 4 niveles: Lugar→Rubro→Sector→Item (desde tabla combos.xlsx) |
| 2026-02-11 | Marcar mensajes como leidos: endpoint + fix conteo mensajes_no_leidos (username vs ID) |
| 2026-02-11 | Fix nuevo-reclamo: validación condicional por lugar (Cochera/Local=solo lugar, Espacios=lugar+rubro, Depto=todo) |
| 2026-02-11 | **ABM Catálogos:** Panel superadmin para gestionar LRSI (4 columnas: Lugar/Rubro/Sector/Item) |
| 2026-02-11 | **ABM Catálogos mejorado:** Removidos botones eliminar, agregados botones "Asociar" (crear LRSI con entidades existentes de master tables), modal checkboxes para selección múltiple, endpoints `/all` y `/associate` para rubro/sector/item |
| 2026-02-11 | **Tracking LRSI:** Agregadas columnas `lrsi_fecha_creacion` y `lrsi_creado_por` a tabla LRSI, wrapper fetch inyecta header `X-Username` automáticamente, todos los endpoints POST de catálogos guardan usuario creador |
| 2026-02-11 | **Normalización adm_level:** Creada tabla `adm_level` (1=SuperAdmin, 2=Admin, 3=User), migración de datos de VARCHAR a INT con FK, actualizado todo el código Python para usar `adm_level_id` en lugar de `adm_level` |
| 2026-02-11 | **Auditoría:** Agregadas columnas de tracking a tablas `admin` y `edificio` (`fecha_creacion`, `creado_por`, `fecha_modificacion`, `modificado_por`) |
| 2026-02-11 | **UI Catálogos:** Reemplazado prompt() por modal elegante en "Agregar a Múltiples" - ahora usa modal con input de texto, validación y soporte para tecla Enter |
| 2026-02-11 | **ABM Edificios:** Panel superadmin para gestionar edificios (crear/editar, sin eliminar) con auditoría completa, formulario arriba + tabla listado abajo, endpoints POST y PUT en `admin_edificios.py`, link agregado al navbar de todas las páginas superadmin |
| 2026-02-11 | **ABM Usuarios:** Panel superadmin con layout dual - izquierda: carga masiva Excel con previsualización y validación, derecha: alta individual con campos condicionales (Admin→Grupo, User→Edificio), endpoints POST en `admin_usuarios.py`, auditoría completa, SheetJS para parsear Excel, link agregado al navbar |
| 2026-02-12 | **Fix Excel upload:** Normalización de keys a minúscula para soportar cualquier formato de columnas, agregada columna Contraseña en preview, contraseñas en texto plano (sin hash), reemplazado `confirm()` por modal propio |
| 2026-02-18 | **Sorting + Excel export:** Sorting client-side con flechas en tablas SA y admin lista-reclamos, SheetJS export con `?export=true` para descargar todos los registros filtrados |
| 2026-02-18 | **Fix filtro año:** Generación dinámica 2014→año actual, filtro backend usa `COALESCE(pro_dia_creado, pro_dia_ini)` para consistencia |
| 2026-02-18 | **Limpieza general:** Eliminados docs/mockups/ (27 PNGs), uploads/ test files, src/views/helpers/ (duplicado), __pycache__/, login-superadmin-ros.html; creados .gitignore y uploads/.gitkeep |
| 2026-02-18 | **superadmin.js:** Reducido de 280 a ~53 líneas, solo mantiene initDropdowns() y showToast() |
| 2026-02-18 | **Limpieza UI:** Eliminados filtros "Mensaje S/L" e "Informe S/L" (no funcionales), eliminado select Estado duplicado en lista-reclamos SA y admin |
| 2026-02-18 | **URLs navbar:** Todas las páginas superadmin usan URLs relativas (lista-reclamos.html, papelera.html, etc.) en lugar de absolutas |
| 2026-02-18 | **Loading states:** Botones "Eliminar" y "Descargar Excel" muestran estado de carga para evitar doble click |
| 2026-02-18 | **CSS .toast:** Documentado que el conflicto entre styles.css y superadmin.css es intencional (patrones diferentes: bottom-right slide-in vs centrado con blur) |
| 2026-02-18 | **Extracción JS:** Todo el JS inline de 11 páginas admin/superadmin extraído a src/assets/js/pages/ (11 archivos, ~3200 líneas en total) |
| 2026-02-19 | **Limpieza datos hardcodeados:** Eliminadas filas mockup de tbodies y paginaciones estáticas en SA lista-reclamos, SA papelera, admin lista-reclamos, admin papelera |
| 2026-02-19 | **ABM Grupos:** Nueva página `superadmin/grupos.html` + `sa-grupos.js` + endpoints POST/PUT/DELETE en `admin_edificios.py`; GET actualizado con conteo de admins; DELETE bloquea si hay admins asignados; PUT actualiza `adm_grupo` en tabla admin cuando cambia el nombre; link "Grupos" agregado al navbar de las 8 páginas superadmin |
| 2026-02-19 | **Fix bulk upload UI:** Errores de duplicados/validación ya no se silencian en console.warn; se muestran en toast warning con lista de filas omitidas; también recarga tabla de usuarios al terminar |
| 2026-02-23 | **Multi-plaza catalogos:** `get_lugares` devuelve 4 lugares hardcodeados para CBA/STA/ROS; `get_rubros`/`get_sectores`/`get_items` usan fallback a tablas directas para non-PAR (sin LRSI) |
| 2026-02-23 | **Fix Espacios comunes global:** Nivel 3 no puede ver Espacios comunes en ninguna plaza (antes solo PAR/STA/ROS); nivel 4 (Encargado) sí puede |
| 2026-02-23 | **Fix detalle reclamo multi-plaza:** `get_reclamo_detalle` y `marcar_leidos` usan `SHOW COLUMNS` para detectar `adm_level_id`, con fallback a `adm_level` para BDs sin migración |
| 2026-02-25 | **Jinja2 Templating:** Creados 5 base templates + 18 páginas Jinja2 en `templates/`; CSS/JS inline extraído a `static/`; rutas de vistas en `src/views/routes.py`; URLs limpias `/login/<plaza>`, `/user/*`, `/admin/*`, `/superadmin/*` |
| 2026-02-25 | **Seguridad:** Rate limiting (Flask-Limiter: 10/min login, 300/min global); connection pooling (DBUtils PooledDB: pool por plaza, lazy-init con double-checked locking); CORS y SECRET_KEY vía .env |
| 2026-02-25 | **Migración universal:** `docs/migrations/migracion_universal.sql` idempotente que normaliza STA/ROS/CBA al mismo esquema que PAR; `create_test_users.sql` con 3 usuarios de prueba |
| 2026-02-25 | **Limpieza fallback:** Eliminados `has_new_schema()`, `nueva_bd` branches, `adm_level` VARCHAR fallback en auth.py; todas las queries asumen esquema normalizado |
