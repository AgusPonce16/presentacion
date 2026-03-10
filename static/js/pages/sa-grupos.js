document.addEventListener('DOMContentLoaded', function() {
    var session = JSON.parse(localStorage.getItem('pilay_session') || '{}');
    if (!session.logged || session.rol !== 'superadmin') {
        window.location.href = '/post'; return;
    }
    document.querySelector('.user-name').textContent = session.nombre || 'Super Administrador';

    var toastOverlay = document.getElementById('toastOverlay');
    var allGrupos = [];
    var GRUPOS_OCULTOS = ['Desestimado', 'Finalizado', 'Sin asignar'];

    // ── Toast ──────────────────────────────────────────────────────────────────
    function showToast(title, message, type) {
        type = type || 'success';
        var icons = {
            success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22,4 12,14.01 9,11.01"/></svg>',
            error:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
            warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>'
        };
        var icon = document.getElementById('toastIcon');
        icon.innerHTML = icons[type] || icons.success;
        icon.className = 'toast-icon' + (type !== 'success' ? ' toast-icon-' + type : '');
        document.getElementById('toastTitle').textContent = title;
        document.getElementById('toastMessage').textContent = message;
        toastOverlay.classList.add('show');
    }
    document.getElementById('toastClose').addEventListener('click', function() { toastOverlay.classList.remove('show'); });
    toastOverlay.addEventListener('click', function(e) { if (e.target === toastOverlay) toastOverlay.classList.remove('show'); });

    // ── Collapsibles ───────────────────────────────────────────────────────────
    window.toggleGruposList = function() {
        var body = document.getElementById('gruposListBody');
        var arrow = document.getElementById('gruposListArrow');
        var hidden = body.style.display === 'none';
        body.style.display = hidden ? '' : 'none';
        arrow.classList.toggle('collapsed', !hidden);
    };
    window.toggleNuevoGrupoForm = function() {
        var body = document.getElementById('nuevoGrupoBody');
        var arrow = document.getElementById('nuevoGrupoArrow');
        var hidden = body.style.display === 'none';
        body.style.display = hidden ? 'block' : 'none';
        arrow.classList.toggle('collapsed', !hidden);
    };

    // ── Cargar y filtrar ───────────────────────────────────────────────────────
    window.loadGrupos = function() {
        fetch('/api/admin/grupos')
            .then(function(r) { return r.json(); })
            .then(function(data) {
                if (!data.ok) { showToast('Error', data.error || 'Error al cargar', 'error'); return; }
                allGrupos = (data.grupos || []).filter(function(g) {
                    return GRUPOS_OCULTOS.indexOf(g.grupo_nombre) === -1;
                });
                filterGrupos(document.getElementById('searchGrupos').value);
            })
            .catch(function() { showToast('Error', 'Error de conexión', 'error'); });
    };

    window.filterGrupos = function(q) {
        q = (q || '').toLowerCase().trim();
        var filtered = q
            ? allGrupos.filter(function(g) {
                return (g.grupo_nombre || '').toLowerCase().indexOf(q) >= 0 ||
                       (g.grupo_detalle || '').toLowerCase().indexOf(q) >= 0;
            })
            : allGrupos;
        renderGrupos(filtered);
    };

    function renderGrupos(grupos) {
        var tbody = document.getElementById('tbodyGrupos');
        var count = document.getElementById('gruposCount');
        if (!grupos || !grupos.length) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted" style="padding:2rem;">No hay grupos registrados</td></tr>';
            count.textContent = '';
            return;
        }
        tbody.innerHTML = grupos.map(function(g) {
            var cnt = parseInt(g.total_admins) || 0;
            var badge = cnt > 0
                ? '<span class="badge-count">' + cnt + '</span>'
                : '<span class="badge-count zero">0</span>';
            return '<tr>' +
                '<td><strong>' + escHtml(g.grupo_nombre) + '</strong></td>' +
                '<td>' + (g.grupo_detalle ? escHtml(g.grupo_detalle) : '<span class="text-muted">—</span>') + '</td>' +
                '<td style="text-align:center;">' + badge + '</td>' +
                '<td class="td-actions">' +
                    '<button class="btn-icon edit" onclick="openEditGrupo(' + g.grupo_id + ')" title="Editar">' +
                        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>' +
                    '</button>' +
                '</td>' +
            '</tr>';
        }).join('');
        count.textContent = 'Total: ' + grupos.length + ' grupo' + (grupos.length !== 1 ? 's' : '');
    }

    function escHtml(s) { return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
    function escAttr(s) { return String(s || '').replace(/'/g,"\\'"); }

    // ── Nuevo Grupo ────────────────────────────────────────────────────────────
    window.saveNuevoGrupo = function(e) {
        e.preventDefault();
        var nombre = document.getElementById('grupoNombre').value.trim();
        var detalle = document.getElementById('grupoDetalle').value.trim();
        if (!nombre) { showToast('Error', 'El nombre del grupo es obligatorio', 'error'); return; }

        var btn = document.getElementById('btnGuardarGrupo');
        btn.disabled = true; btn.textContent = 'Guardando...';

        fetch('/api/admin/grupos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ grupo_nombre: nombre, grupo_detalle: detalle || null })
        })
        .then(function(r) { return r.json(); })
        .then(function(data) {
            if (data.ok) {
                showToast('Grupo creado', 'El grupo "' + nombre + '" fue creado correctamente', 'success');
                resetNuevoGrupoForm();
                loadGrupos();
            } else {
                showToast('Error', data.error || 'Error al crear grupo', 'error');
            }
        })
        .catch(function() { showToast('Error', 'Error de conexión', 'error'); })
        .finally(function() { btn.disabled = false; btn.textContent = 'Guardar Grupo'; });
    };

    window.resetNuevoGrupoForm = function() {
        document.getElementById('grupoNombre').value = '';
        document.getElementById('grupoDetalle').value = '';
    };

    // ── Editar Grupo ───────────────────────────────────────────────────────────
    window.openEditGrupo = function(id) {
        var g = allGrupos.find(function(x) { return x.grupo_id === id; });
        if (!g) return;
        document.getElementById('editGrupoId').value = g.grupo_id;
        document.getElementById('editGrupoNombre').value = g.grupo_nombre || '';
        document.getElementById('editGrupoDetalle').value = g.grupo_detalle || '';
        document.getElementById('editGrupoSubtitle').textContent = g.grupo_nombre || '';
        document.getElementById('editGrupoModal').classList.add('show');
    };
    window.closeEditGrupo = function() {
        document.getElementById('editGrupoModal').classList.remove('show');
    };
    document.getElementById('editGrupoModal').addEventListener('click', function(e) {
        if (e.target === this) closeEditGrupo();
    });

    window.saveEditGrupo = function() {
        var id = document.getElementById('editGrupoId').value;
        var nombre = document.getElementById('editGrupoNombre').value.trim();
        var detalle = document.getElementById('editGrupoDetalle').value.trim();
        if (!nombre) { showToast('Error', 'El nombre del grupo es obligatorio', 'error'); return; }

        fetch('/api/admin/grupos/' + id, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ grupo_nombre: nombre, grupo_detalle: detalle || null })
        })
        .then(function(r) { return r.json(); })
        .then(function(data) {
            closeEditGrupo();
            if (data.ok) {
                showToast('Grupo actualizado', 'Los cambios fueron guardados correctamente', 'success');
                loadGrupos();
            } else {
                showToast('Error', data.error || 'Error al actualizar grupo', 'error');
            }
        })
        .catch(function() { closeEditGrupo(); showToast('Error', 'Error de conexión', 'error'); });
    };


    // ── Logout ─────────────────────────────────────────────────────────────────
    document.getElementById('btnLogout').addEventListener('click', function(e) {
        e.preventDefault();
        localStorage.removeItem('pilay_session');
        window.location.href = '/post';
    });

    // ── Init ───────────────────────────────────────────────────────────────────
    loadGrupos();
});
