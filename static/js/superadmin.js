/**
 * PILAY - Sistema Post Entrega
 * JavaScript compartido para Admin/Super Administrador
 * Solo contiene: dropdowns de navegación y showToast global
 */

document.addEventListener('DOMContentLoaded', function() {
    initDropdowns();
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
