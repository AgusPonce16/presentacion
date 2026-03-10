"""
Blueprint de vistas - Renderiza templates Jinja2 con render_template.
Reemplaza el antiguo sistema de servir archivos estáticos con send_from_directory.
"""
from flask import Blueprint, render_template, redirect, url_for, abort

views_bp = Blueprint('views', __name__)

# Temas por plaza (colores CSS)
PLAZA_THEMES = {
    'par': {
        'nombre': 'Parana',
        'code': 'par',
        'primary': '#FFA800',
        'primary_light': '#FFB820',
        'primary_dark': '#E69500',
        'accent': '#FFD580',
        'background': '#FFFBF5',
        'bg_gradient_end': '#FFF5E6',
    },
    'sta': {
        'nombre': 'Santa Fe',
        'code': 'sta',
        'primary': '#00843E',
        'primary_light': '#00A94E',
        'primary_dark': '#006B32',
        'accent': '#80C4A0',
        'background': '#F5FFF9',
        'bg_gradient_end': '#E6FFF0',
    },
    'ros': {
        'nombre': 'Rosario',
        'code': 'ros',
        'primary': '#0048EE',
        'primary_light': '#2060FF',
        'primary_dark': '#003ACC',
        'accent': '#809FFF',
        'background': '#F5F8FF',
        'bg_gradient_end': '#E6EEFF',
    },
    'cba': {
        'nombre': 'Cordoba',
        'code': 'cba',
        'primary': '#6B7280',
        'primary_light': '#9CA3AF',
        'primary_dark': '#4B5563',
        'accent': '#D1D5DB',
        'background': '#F9FAFB',
        'bg_gradient_end': '#F3F4F6',
    },
}


# --- Landing ---
@views_bp.route('/')
def index():
    return redirect(url_for('views.landing'))


@views_bp.route('/post')
def landing():
    return render_template('shared/post.html')


# --- Login ---
@views_bp.route('/login/<plaza>')
def login(plaza):
    plaza = plaza.lower()
    if plaza not in PLAZA_THEMES:
        return redirect(url_for('views.login', plaza='par'))
    theme = PLAZA_THEMES[plaza]
    return render_template('auth/login.html', plaza=plaza, theme=theme)


# --- User portal ---
@views_bp.route('/user/<page>')
def user_page(page):
    valid = ['mis-reclamos', 'nuevo-reclamo', 'detalle-reclamo', 'mis-datos']
    if page not in valid:
        abort(404)
    return render_template(f'user/{page}.html', active_page=page)


# --- Admin ---
@views_bp.route('/admin/<page>')
def admin_page(page):
    valid = ['lista-reclamos', 'detalle-reclamo', 'proveedores']
    if page not in valid:
        abort(404)
    return render_template(f'admin/{page}.html', active_page=page)


# --- Super Admin ---
@views_bp.route('/superadmin/<page>')
def superadmin_page(page):
    valid = [
        'lista-reclamos', 'papelera', 'detalle-reclamo', 'estadisticas',
        'catalogos', 'edificios', 'grupos', 'usuarios', 'relevamiento'
    ]
    if page not in valid:
        abort(404)
    return render_template(f'superadmin/{page}.html', active_page=page)


# --- Redirects de compatibilidad (URLs antiguas) ---
@views_bp.route('/src/views/shared/post.html')
def compat_post():
    return redirect(url_for('views.landing'))


@views_bp.route('/src/views/auth/login-<plaza>.html')
def compat_login(plaza):
    return redirect(url_for('views.login', plaza=plaza))


@views_bp.route('/src/views/user/<page>.html')
def compat_user(page):
    return redirect(url_for('views.user_page', page=page))


@views_bp.route('/src/views/admin/<page>.html')
def compat_admin(page):
    return redirect(url_for('views.admin_page', page=page))


@views_bp.route('/src/views/superadmin/<page>.html')
def compat_superadmin(page):
    return redirect(url_for('views.superadmin_page', page=page))
