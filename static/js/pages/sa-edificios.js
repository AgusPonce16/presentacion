// ── State ────────────────────────────────────────────────────────
var allEdificios = [];
var filteredEdificios = [];
var currentPageEdi = 1;
var pageSizeEdi = 10;

// ── Session ───────────────────────────────────────────────────────
var session = JSON.parse(localStorage.getItem('pilay_session') || '{}');
document.querySelector('.user-name').textContent = session.nombre || 'Super Administrador';

// ── Plaza defaults for "Nuevo" form ──────────────────────────────
var PLAZA_DEFAULTS = {
    'par': { loca: 'Paraná',   pcia: 'Entre Ríos' },
    'sta': { loca: 'Santa Fe', pcia: 'Santa Fe'   },
    'ros': { loca: 'Rosario',  pcia: 'Santa Fe'   },
    'cba': { loca: 'Córdoba',  pcia: 'Córdoba'    }
};
var plazaDefaults = PLAZA_DEFAULTS[(session.plaza || '').toLowerCase()] || {};

function fillPlazaDefaults() {
    var loca = document.getElementById('ediLoca');
    var pcia = document.getElementById('ediPcia');
    if (loca && !loca.value && plazaDefaults.loca) loca.value = plazaDefaults.loca;
    if (pcia && !pcia.value && plazaDefaults.pcia) pcia.value = plazaDefaults.pcia;
}
fillPlazaDefaults();

// ── Collapsible: list ─────────────────────────────────────────────
var _ediListCollapsed = false;
function toggleEdificiosList() {
    var body  = document.getElementById('edificiosListBody');
    var arrow = document.getElementById('edificiosListArrow');
    _ediListCollapsed = !_ediListCollapsed;
    body.style.display = _ediListCollapsed ? 'none' : '';
    if (arrow) arrow.classList.toggle('collapsed', _ediListCollapsed);
}

// ── Collapsible: nuevo form ───────────────────────────────────────
var _nuevoFormCollapsed = true; // starts collapsed
function toggleNuevoForm() {
    var body  = document.getElementById('nuevoFormBody');
    var arrow = document.getElementById('nuevoFormArrow');
    _nuevoFormCollapsed = !_nuevoFormCollapsed;
    body.style.display = _nuevoFormCollapsed ? 'none' : '';
    if (arrow) arrow.classList.toggle('collapsed', _nuevoFormCollapsed);
}

// ── Load & filter ─────────────────────────────────────────────────
function loadEdificios() {
    var tbody = document.getElementById('edificiosTableBody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:2rem;">Cargando...</td></tr>';

    fetch('/api/admin/edificios')
        .then(function(res) { return res.json(); })
        .then(function(data) {
            if (data.ok) {
                allEdificios = data.edificios || [];
                var q = document.getElementById('searchEdificios');
                filterEdificios(q ? q.value : '');
            } else {
                showToast('Error al cargar edificios', 'error');
            }
        })
        .catch(function() { showToast('Error de conexión', 'error'); });
}

function filterEdificios(q) {
    if (!q || !q.trim()) {
        filteredEdificios = allEdificios.slice();
    } else {
        var lq = q.toLowerCase();
        filteredEdificios = allEdificios.filter(function(ed) {
            return (ed.edi_nombre || '').toLowerCase().includes(lq) ||
                   (ed.edi_loca   || '').toLowerCase().includes(lq) ||
                   (ed.edi_pcia   || '').toLowerCase().includes(lq) ||
                   (ed.edi_dire   || '').toLowerCase().includes(lq) ||
                   (ed.edi_compa  || '').toLowerCase().includes(lq);
        });
    }
    currentPageEdi = 1;
    renderEdificiosPage();
}

// ── Pagination ────────────────────────────────────────────────────
function renderEdificiosPage() {
    var start    = (currentPageEdi - 1) * pageSizeEdi;
    var pageData = filteredEdificios.slice(start, start + pageSizeEdi);
    renderEdificios(pageData);
    renderEdificiosPagination();
}

function renderEdificios(edificios) {
    var tbody = document.getElementById('edificiosTableBody');
    if (!edificios || edificios.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:2rem;">Sin edificios registrados</td></tr>';
        return;
    }
    tbody.innerHTML = edificios.map(function(ed) {
        return '<tr>' +
            '<td><strong>' + escapeHtml(ed.edi_nombre) + '</strong></td>' +
            '<td>' + escapeHtml(ed.edi_dire  || '-') + '</td>' +
            '<td>' + escapeHtml(ed.edi_loca  || '-') + '</td>' +
            '<td>' + escapeHtml(ed.edi_pcia  || '-') + '</td>' +
            '<td>' + escapeHtml(ed.edi_compa || '-') + '</td>' +
            '<td>' + formatDate(ed.edi_fecha_entrega) + '</td>' +
            '<td style="text-align:center;">' +
                '<button class="btn-icon edit" onclick="openEditEdificio(' + ed.edi_id + ')" title="Editar edificio">' +
                    '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">' +
                        '<path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>' +
                    '</svg>' +
                '</button>' +
            '</td>' +
        '</tr>';
    }).join('');
}

function renderEdificiosPagination() {
    var total      = filteredEdificios.length;
    var totalPages = Math.max(1, Math.ceil(total / pageSizeEdi));
    var start      = total === 0 ? 0 : (currentPageEdi - 1) * pageSizeEdi + 1;
    var end        = Math.min(currentPageEdi * pageSizeEdi, total);

    document.getElementById('ediPaginationInfo').textContent =
        total === 0 ? 'Sin resultados' : 'Mostrando ' + start + '–' + end + ' de ' + total + ' edificios';

    document.getElementById('btnEdiPrev').disabled = currentPageEdi <= 1;
    document.getElementById('btnEdiNext').disabled = currentPageEdi >= totalPages;

    var html = '';
    var from = Math.max(1, currentPageEdi - 2);
    var to   = Math.min(totalPages, currentPageEdi + 2);
    if (from > 1) {
        html += '<button class="page-btn" onclick="goToPageEdi(1)">1</button>';
        if (from > 2) html += '<span class="page-dots">…</span>';
    }
    for (var p = from; p <= to; p++) {
        html += '<button class="page-btn' + (p === currentPageEdi ? ' active' : '') + '" onclick="goToPageEdi(' + p + ')">' + p + '</button>';
    }
    if (to < totalPages) {
        if (to < totalPages - 1) html += '<span class="page-dots">…</span>';
        html += '<button class="page-btn" onclick="goToPageEdi(' + totalPages + ')">' + totalPages + '</button>';
    }
    document.getElementById('ediPageNumbers').innerHTML = html;
}

function goToPageEdi(p) {
    var totalPages = Math.max(1, Math.ceil(filteredEdificios.length / pageSizeEdi));
    currentPageEdi = Math.max(1, Math.min(p, totalPages));
    renderEdificiosPage();
}

function changePageSizeEdi(size) {
    pageSizeEdi    = parseInt(size);
    currentPageEdi = 1;
    renderEdificiosPage();
}

// ── Edit Modal ────────────────────────────────────────────────────
function openEditEdificio(id) {
    var ed = allEdificios.find(function(e) { return e.edi_id === id; });
    if (!ed) return;

    document.getElementById('editEdiId').value    = ed.edi_id;
    document.getElementById('editEdiNombre').value = ed.edi_nombre || '';
    document.getElementById('editEdiDire').value   = ed.edi_dire   || '';
    document.getElementById('editEdiLoca').value   = ed.edi_loca   || '';
    document.getElementById('editEdiPcia').value   = ed.edi_pcia   || '';
    document.getElementById('editEdiCompa').value  = ed.edi_compa  || '';

    var fechaRaw = ed.edi_fecha_entrega ? ed.edi_fecha_entrega.toString() : '';
    var fecha    = (fechaRaw && fechaRaw !== 'null' && fechaRaw.substring(0, 10) !== '0000-00-00')
                    ? fechaRaw.split('T')[0] : '';
    document.getElementById('editEdiFecha').value = fecha;

    document.getElementById('editEdiSubtitle').textContent = ed.edi_nombre || '';
    document.getElementById('editEdificioModal').classList.add('show');
}

function closeEditEdificio() {
    document.getElementById('editEdificioModal').classList.remove('show');
}
document.getElementById('editEdificioModal').addEventListener('click', function(e) {
    if (e.target === this) closeEditEdificio();
});

function saveEditEdificio() {
    var id   = document.getElementById('editEdiId').value;
    var data = {
        edi_nombre:        document.getElementById('editEdiNombre').value.trim(),
        edi_dire:          document.getElementById('editEdiDire').value.trim(),
        edi_loca:          document.getElementById('editEdiLoca').value.trim(),
        edi_pcia:          document.getElementById('editEdiPcia').value.trim(),
        edi_compa:         document.getElementById('editEdiCompa').value.trim(),
        edi_fecha_entrega: document.getElementById('editEdiFecha').value || null
    };

    if (!data.edi_nombre) {
        showToast('El nombre del edificio es obligatorio', 'warning');
        return;
    }

    fetch('/api/admin/edificios/' + id, {
        method:  'PUT',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(data)
    })
    .then(function(res) { return res.json(); })
    .then(function(resp) {
        if (resp.ok) {
            showToast('Edificio actualizado correctamente', 'success');
            closeEditEdificio();
            loadEdificios();
        } else {
            showToast(resp.error || 'Error al actualizar', 'error');
        }
    })
    .catch(function() { showToast('Error de conexión', 'error'); });
}

// ── Create nuevo edificio ─────────────────────────────────────────
document.getElementById('edificioForm').addEventListener('submit', function(e) {
    e.preventDefault();
    saveNuevoEdificio();
});

document.getElementById('btnCancelar').addEventListener('click', function() {
    resetNuevoForm();
});

function saveNuevoEdificio() {
    var data = {
        edi_nombre:        document.getElementById('ediNombre').value.trim(),
        edi_dire:          document.getElementById('ediDire').value.trim(),
        edi_pcia:          document.getElementById('ediPcia').value.trim(),
        edi_loca:          document.getElementById('ediLoca').value.trim(),
        edi_compa:         document.getElementById('ediCompa').value.trim(),
        edi_fecha_entrega: document.getElementById('ediFechaEntrega').value || null
    };

    fetch('/api/admin/edificios', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(data)
    })
    .then(function(res) { return res.json(); })
    .then(function(resp) {
        if (resp.ok) {
            showToast(resp.mensaje || 'Edificio creado correctamente', 'success');
            resetNuevoForm();
            loadEdificios();
        } else {
            showToast(resp.error || 'Error al guardar', 'error');
        }
    })
    .catch(function() { showToast('Error de conexión', 'error'); });
}

function resetNuevoForm() {
    document.getElementById('edificioForm').reset();
    fillPlazaDefaults();
}

// ── Utils ─────────────────────────────────────────────────────────
function formatDate(dateStr) {
    if (!dateStr) return '-';
    var s = dateStr.toString().substring(0, 10);
    if (s === '0000-00-00' || s === '0001-01-01') return '-';
    var date = new Date(s + 'T00:00:00');
    return isNaN(date.getTime()) ? '-' : date.toLocaleDateString('es-AR');
}

// ── Init ──────────────────────────────────────────────────────────
loadEdificios();

// ── Logout ────────────────────────────────────────────────────────
document.getElementById('btnLogout').addEventListener('click', function(e) {
    e.preventDefault();
    localStorage.removeItem('pilay_session');
    window.location.href = '/post';
});
