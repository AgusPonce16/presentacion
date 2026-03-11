/**
 * PILAY - Sistema Post Entrega
 * JavaScript compartido para Admin/Super Administrador
 * Solo contiene: dropdowns de navegación y showToast global
 */

document.addEventListener('DOMContentLoaded', function() {
    initDropdowns();
    initHeaderHamburger();
});

/**
 * Inicializar dropdowns de navegación
 */
function initDropdowns() {
    const dropdowns = document.querySelectorAll('.nav-dropdown');

    dropdowns.forEach(dropdown => {
        const btn = dropdown.querySelector('.nav-btn, .user-btn');
        const menu = dropdown.querySelector('.dropdown-menu');

        if (btn && menu) {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                dropdowns.forEach(d => {
                    if (d !== dropdown) d.classList.remove('active');
                });
                dropdown.classList.toggle('active');
            });
        }
    });

    document.addEventListener('click', function() {
        dropdowns.forEach(d => d.classList.remove('active'));
    });
}

/**
 * Mostrar notificación toast (centrada con overlay)
 * Usado como fallback - cada página define su propio showToast con más opciones
 */
function showToast(message, type) {
    type = type || 'success';
    var toast = document.getElementById('toast');
    var toastMessage = toast ? (toast.querySelector('.toast-message') || document.getElementById('toastMessage')) : null;

    if (toast && toastMessage) {
        toastMessage.textContent = message;
        toast.classList.add('show');
        setTimeout(function() { toast.classList.remove('show'); }, 3000);
    }
}

window.showToast = showToast;

/**
 * Inicializa el botón hamburguesa del header admin/superadmin.
 * Toglea .open en #headerHamburgerBtn y #headerMobileNav.
 * Cierra el menú al hacer click en cualquier link del panel móvil.
 */
function initHeaderHamburger() {
    var btn = document.getElementById('headerHamburgerBtn');
    var nav = document.getElementById('headerMobileNav');
    if (!btn || !nav) return;

    btn.addEventListener('click', function(e) {
        e.stopPropagation();
        var isOpen = nav.classList.toggle('open');
        btn.classList.toggle('open', isOpen);
        btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    // Cerrar al hacer click en un link del menú
    nav.querySelectorAll('.header-mobile-nav-link').forEach(function(link) {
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
