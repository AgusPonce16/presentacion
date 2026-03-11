document.addEventListener('DOMContentLoaded', function() {
    const modalRestaurar = document.getElementById('modalRestaurar');
    const toastOverlay = document.getElementById('toastOverlay');
    // Session
    var session = JSON.parse(localStorage.getItem('pilay_session') || '{}');
    if (!session.logged || (session.rol !== 'superadmin' && session.rol !== 'admin')) { window.location.href = '/post'; return; }
    document.querySelector('.user-name').textContent = session.nombre || 'Super Administrador';

    var tbody = document.getElementById('tbodyPapelera');
    var currentReclamoId = null;
    var allReclamos = [];

    function formatFecha(f) { if (!f) return '-'; var s = f.toString().split('T')[0].split('-'); return s.length === 3 ? s[2] + '/' + s[1] + '/' + s[0] : f; }

    var estadosData = [];
    function getEstadoInfo(estadoId, fechaCreacion) {
        var v = parseInt(estadoId);
        var calculado = null;
        for (var i = 0; i < estadosData.length; i++) {
            if (estadosData[i].est_calculado && estadosData[i].est_estado_base == v) {
                calculado = estadosData[i]; break;
            }
        }
        if (calculado && fechaCreacion) {
            var dias = (new Date() - new Date(fechaCreacion)) / 86400000;
            if (dias > (calculado.est_dias_limite || 7)) return { t: calculado.est_nombre, c: calculado.est_clase_admin };
        }
        for (var j = 0; j < estadosData.length; j++) {
            if (estadosData[j].est_id == v) return { t: estadosData[j].est_nombre, c: estadosData[j].est_clase_admin };
        }
        return { t: 'Desconocido', c: 'status-analisis' };
    }

    function showToast(title, message, type) {
        type = type || 'success';
        var toastIcon = document.getElementById('toastIcon');
        var icons = {
            success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22,4 12,14.01 9,11.01"/></svg>',
            error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>'
        };
        toastIcon.innerHTML = icons[type] || icons.success;
        toastIcon.className = 'toast-icon' + (type !== 'success' ? ' toast-icon-' + type : '');
        document.getElementById('toastTitle').textContent = title;
        document.getElementById('toastMessage').textContent = message;
        toastOverlay.classList.add('show');
    }

    document.getElementById('toastClose').addEventListener('click', function() { toastOverlay.classList.remove('show'); });
    toastOverlay.addEventListener('click', function(e) { if (e.target === toastOverlay) toastOverlay.classList.remove('show'); });

    function cargarPapelera() {
        fetch('/api/admin/reclamos/papelera').then(function(r) { return r.json(); }).then(function(data) {
            if (!data.ok) { showToast('Error', data.error || 'Error al cargar', 'error'); return; }
            allReclamos = data.reclamos || [];
            filtrarYRenderizar();
        }).catch(function() { showToast('Error', 'Error de conexion', 'error'); });
    }

    function filtrarYRenderizar() {
        var filtro = document.querySelector('input[name="filtroPapelera"]:checked').value;
        var search = document.getElementById('inputBuscar').value.trim().toLowerCase();
        var filtered = allReclamos.filter(function(r) {
            if (filtro === 'activos' && parseInt(r.pro_estado) > 2) return false;
            if (filtro === 'finalizados' && parseInt(r.pro_estado) !== 4) return false;
            if (filtro === 'rechazados' && parseInt(r.pro_estado) !== 3) return false;
            if (search && !(String(r.pro_id).indexOf(search) >= 0 || (r.pro_usuario || '').toLowerCase().indexOf(search) >= 0 || (r.edi_nombre || '').toLowerCase().indexOf(search) >= 0)) return false;
            return true;
        });
        renderTable(filtered);
    }

    function renderTable(reclamos) {
        if (!reclamos || !reclamos.length) {
            tbody.innerHTML = '<tr><td colspan="9" class="empty-state-row"><svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><br>No se encontraron reclamos con los filtros aplicados.</td></tr>';
            return;
        }
        tbody.innerHTML = reclamos.map(function(r) {
            var est = getEstadoInfo(r.pro_estado);
            var cert = r.pro_certi ? '<span class="cert-badge cert-si">Certificado</span>' : '<span class="cert-badge cert-no">No certificado</span>';
            return '<tr><td><a href="/superadmin/detalle-reclamo?id=' + r.pro_id + '" class="link-reclamo text-danger">#' + r.pro_id + '</a></td>' +
                '<td>' + formatFecha(r.pro_dia_ini) + '</td>' +
                '<td>' + (r.pro_usuario || '-') + '</td>' +
                '<td>' + (r.total_mensajes > 0 ? 'x' : '-') + '</td>' +
                '<td>' + (r.pro_nota ? 'X' : '-') + '</td>' +
                '<td><span class="status-badge ' + est.c + '">' + est.t + '</span></td>' +
                '<td>' + (r.grupo_nombre || '<span class="text-muted">Sin asignar</span>') + '</td>' +
                '<td>' + cert + '</td>' +
                '<td class="td-actions"><button class="btn btn-warning btn-sm btn-restaurar" data-id="' + r.pro_id + '">Restaurar</button></td></tr>';
        }).join('');
        tbody.querySelectorAll('.btn-restaurar').forEach(function(btn) {
            btn.addEventListener('click', function() {
                currentReclamoId = this.dataset.id;
                document.getElementById('reclamoRestaurar').textContent = '#' + currentReclamoId;
                var rec = allReclamos.find(function(r) { return String(r.pro_id) === String(currentReclamoId); });
                var motivoEl = document.getElementById('motivoEliminacion');
                if (motivoEl) motivoEl.textContent = (rec && rec.re_motivo) ? rec.re_motivo : 'No especificado';
                modalRestaurar.classList.add('show');
            });
        });
        document.querySelector('.table-info').innerHTML = 'Mostrando <strong>1</strong> a <strong>' + reclamos.length + '</strong> de <strong>' + reclamos.length + '</strong> registros';
    }

    // Filtros
    document.querySelectorAll('input[name="filtroPapelera"]').forEach(function(r) { r.addEventListener('change', filtrarYRenderizar); });
    document.getElementById('selectMostrar').addEventListener('change', filtrarYRenderizar);
    var searchTimeout;
    document.getElementById('inputBuscar').addEventListener('input', function() { clearTimeout(searchTimeout); searchTimeout = setTimeout(filtrarYRenderizar, 300); });

    // Cancelar
    document.getElementById('btnCancelarRestaurar').addEventListener('click', function() { modalRestaurar.classList.remove('show'); });
    modalRestaurar.addEventListener('click', function(e) { if (e.target === modalRestaurar) modalRestaurar.classList.remove('show'); });

    // Confirmar restaurar con API
    document.getElementById('btnConfirmarRestaurar').addEventListener('click', function() {
        fetch('/api/admin/reclamos/' + currentReclamoId + '/restaurar', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }
        }).then(function(r) { return r.json(); }).then(function(data) {
            modalRestaurar.classList.remove('show');
            if (data.ok) { showToast('Reclamo Restaurado', 'El reclamo fue restaurado y aparece nuevamente en la lista principal', 'success'); cargarPapelera(); }
            else { showToast('Error', data.error || 'Error al restaurar', 'error'); }
        }).catch(function() { modalRestaurar.classList.remove('show'); showToast('Error', 'Error de conexion', 'error'); });
    });

    // Logout
    document.getElementById('btnLogout').addEventListener('click', function(e) { e.preventDefault(); localStorage.removeItem('pilay_session'); window.location.href = '/post'; });

    // Carga inicial: primero estados, luego papelera
    fetch('/api/catalogos/estados')
        .then(function(r) { return r.json(); })
        .then(function(data) { estadosData = data.estados || []; })
        .catch(function() {})
        .finally(function() { cargarPapelera(); });
});
