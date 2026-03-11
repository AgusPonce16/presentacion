/**
 * PILAY - Sistema Post Entrega
 * Archivo principal de la aplicación
 */

// ==========================================
// Wrapper Fetch: inyecta headers X-Plaza y X-Username automáticamente
// ==========================================
(function() {
    var _originalFetch = window.fetch;
    window.fetch = function(url, options) {
        options = options || {};
        var session = localStorage.getItem('pilay_session');
        if (session) {
            try {
                var s = JSON.parse(session);
                options.headers = options.headers || {};

                // Inyectar X-Plaza
                if (s.plaza) {
                    if (options.headers instanceof Headers) {
                        options.headers.set('X-Plaza', s.plaza);
                    } else {
                        options.headers['X-Plaza'] = s.plaza;
                    }
                }

                // Inyectar X-Username (para tracking de LRSI)
                if (s.user) {
                    if (options.headers instanceof Headers) {
                        options.headers.set('X-Username', s.user);
                    } else {
                        options.headers['X-Username'] = s.user;
                    }
                }
            } catch(e) {}
        }
        return _originalFetch(url, options);
    };
})();

// ==========================================
// Configuración de Plazas
// ==========================================
const PLAZAS = {
    sta: { codigo: 'STA', nombre: 'Santa Fe', color: '#00843E' },
    par: { codigo: 'PAR', nombre: 'Paraná', color: '#F59E0B' },
    ros: { codigo: 'ROS', nombre: 'Rosario', color: '#0048EE' },
    cba: { codigo: 'CBA', nombre: 'Córdoba', color: '#6B7280' }
};

// ==========================================
// Gestión de Usuario y Sesión
// ==========================================

/**
 * Obtiene la sesión completa desde localStorage (pilay_session)
 */
function getSession() {
    try { return JSON.parse(localStorage.getItem('pilay_session')); } catch(e) { return null; }
}

/**
 * Obtiene los datos del usuario desde localStorage
 * Compatible con el formato de login: pilay_session
 */
function getUsuario() {
    // Primero intentar leer de pilay_session (formato del login)
    const sessionData = localStorage.getItem('pilay_session');
    if (sessionData) {
        try {
            const session = JSON.parse(sessionData);
            // Convertir al formato esperado
            return {
                id: session.user,
                nombre: session.nombre?.split(' ')[0] || 'Usuario',
                apellido: session.nombre?.split(' ')[1] || '',
                plaza: session.plaza || 'sta',
                iniciales: session.iniciales || 'US'
            };
        } catch (e) {
            console.error('Error al parsear datos de sesión:', e);
        }
    }

    // Fallback: intentar leer de usuario (formato API)
    const userData = localStorage.getItem('usuario');
    if (userData) {
        try {
            return JSON.parse(userData);
        } catch (e) {
            console.error('Error al parsear datos de usuario:', e);
            return null;
        }
    }
    return null;
}

/**
 * Obtiene el token JWT
 */
function getToken() {
    return localStorage.getItem('token');
}

/**
 * Verifica si el usuario está autenticado
 */
function isAuthenticated() {
    const session = localStorage.getItem('pilay_session');
    if (session) {
        try {
            const data = JSON.parse(session);
            return data.logged === true;
        } catch (e) {
            return false;
        }
    }
    return false;
}

/**
 * Cierra la sesión del usuario
 */
function cerrarSesion() {
    const usuario = getUsuario();
    const plaza = usuario?.plaza || 'sta';

    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    localStorage.removeItem('pilay_session');

    window.location.href = `/login/${plaza}`;
}

// ==========================================
// Inicialización de la Aplicación
// ==========================================

/**
 * Inicializa la aplicación con los datos del usuario
 */
function initApp() {
    const usuario = getUsuario();

    // Si no hay usuario logueado, usar plaza por defecto
    // (el usuario verá la página pero sin datos personalizados)
    const plaza = usuario?.plaza || 'sta';
    const plazaInfo = PLAZAS[plaza] || PLAZAS.sta;

    // 1. Actualizar data-plaza en el HTML
    document.documentElement.setAttribute('data-plaza', plaza);

    // 2. Actualizar badge del navbar con nombre de ciudad
    const navbarBadge = document.querySelector('.navbar-badge');
    if (navbarBadge) {
        navbarBadge.textContent = plazaInfo.nombre;
    }

    // 3. Actualizar datos del usuario en el navbar
    const userAvatar = document.querySelector('.user-avatar');
    const userName = document.querySelector('.user-name');

    if (usuario) {
        if (userAvatar) {
            // Usar iniciales si existen, si no calcularlas
            const iniciales = usuario.iniciales ||
                ((usuario.nombre?.charAt(0) || '') + (usuario.apellido?.charAt(0) || '')).toUpperCase() ||
                'US';
            userAvatar.textContent = iniciales;
        }

        if (userName) {
            const nombreCompleto = usuario.apellido
                ? `${usuario.nombre} ${usuario.apellido}`
                : usuario.nombre || 'Usuario';
            userName.textContent = nombreCompleto;
        }
    }

    // 4. Actualizar link de cerrar sesión
    const logoutLinks = document.querySelectorAll('a[href*="login-"]');
    logoutLinks.forEach(link => {
        if (link.classList.contains('dropdown-item-danger')) {
            link.href = `/login/${plaza}`;
            link.onclick = function(e) {
                e.preventDefault();
                cerrarSesion();
            };
        }
    });
}

// ==========================================
// Funciones de UI compartidas
// ==========================================

/**
 * Toggle del dropdown de usuario
 */
function toggleDropdown() {
    const dropdown = document.getElementById('userDropdown');
    if (dropdown) {
        dropdown.classList.toggle('open');
    }
}

/**
 * Muestra una notificación toast
 */
function showToast(message, type = 'success') {
    let container = document.getElementById('toastContainer');

    // Crear container si no existe
    if (!container) {
        container = document.createElement('div');
        container.id = 'toastContainer';
        container.className = 'toast-container';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    const icon = type === 'success'
        ? '<svg class="toast-icon" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>'
        : '<svg class="toast-icon" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>';

    toast.innerHTML = `${icon}<span class="toast-message">${message}</span>`;
    container.appendChild(toast);

    // Animar entrada
    setTimeout(() => toast.classList.add('show'), 10);

    // Remover después de 3 segundos
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 400);
    }, 3000);
}

/**
 * Escapa HTML para prevenir XSS
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * Formatea una fecha en español
 */
function formatDate(date) {
    const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const months = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

    const dayName = days[date.getDay()];
    const day = date.getDate();
    const month = months[date.getMonth()];
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');

    return `${dayName} ${day} de ${month} de ${year} a las ${hours}:${minutes}:${seconds}hs`;
}

// ==========================================
// Event Listeners Globales
// ==========================================

// Cerrar dropdown al hacer click fuera
document.addEventListener('click', function(e) {
    const dropdown = document.getElementById('userDropdown');
    if (dropdown && !dropdown.contains(e.target)) {
        dropdown.classList.remove('open');
    }
});

// ==========================================
// Hamburguesa - Menú Móvil (Portal Usuario)
// ==========================================

/**
 * Inicializa el botón hamburguesa del portal de usuario.
 * Toglea .open en #hamburgerBtn y #mobileNav.
 * Cierra el menú al hacer click en cualquier link del menú móvil.
 */
function initHamburger() {
    const btn = document.getElementById('hamburgerBtn');
    const nav = document.getElementById('mobileNav');
    if (!btn || !nav) return;

    btn.addEventListener('click', function(e) {
        e.stopPropagation();
        var isOpen = nav.classList.toggle('open');
        btn.classList.toggle('open', isOpen);
        btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    // Cerrar al hacer click en un link del menú
    nav.querySelectorAll('.mobile-nav-link').forEach(function(link) {
        link.addEventListener('click', function() {
            nav.classList.remove('open');
            btn.classList.remove('open');
            btn.setAttribute('aria-expanded', 'false');
        });
    });

    // Cerrar al hacer click fuera del menú y del botón
    document.addEventListener('click', function(e) {
        if (!nav.contains(e.target) && !btn.contains(e.target)) {
            nav.classList.remove('open');
            btn.classList.remove('open');
            btn.setAttribute('aria-expanded', 'false');
        }
    });
}

// Inicializar la aplicación cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    initApp();
    initHamburger();
});
