// ==================== Estado ====================
let reclamosData = [];

function formatFecha(fecha) {
    if (!fecha) return '-';
    const parts = fecha.toString().split('T')[0].split('-');
    if (parts.length !== 3) return fecha;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

var estadosData = [];
function getEstado(pro_estado, fechaCreacion) {
    var v = parseInt(pro_estado);
    for (var i = 0; i < estadosData.length; i++) {
        var e = estadosData[i];
        if (e.est_calculado && e.est_estado_base == v && e.est_dias_limite && fechaCreacion) {
            var dias = (new Date() - new Date(fechaCreacion)) / 86400000;
            if (dias > e.est_dias_limite) return e.est_valor;
        }
    }
    for (var j = 0; j < estadosData.length; j++) {
        if (estadosData[j].est_id == v) return estadosData[j].est_valor;
    }
    return 'analisis';
}
function getEstadoBadge(estValor) {
    var cfg = null;
    for (var i = 0; i < estadosData.length; i++) {
        if (estadosData[i].est_valor === estValor) { cfg = estadosData[i]; break; }
    }
    if (!cfg) cfg = { est_clase_usuario: 'badge-analisis', est_icono_path: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z', est_nombre: 'En análisis' };
    return '<span class="badge badge-status ' + cfg.est_clase_usuario + '">'
        + '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">'
        + '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="' + cfg.est_icono_path + '"/></svg> '
        + cfg.est_nombre + '</span>';
}

// ==================== Renderizar Tabla ====================
function renderTable(data) {
    const tbody = document.getElementById('reclamosBody');
    const emptyState = document.getElementById('emptyState');
    const table = document.getElementById('reclamosTable');

    if (data.length === 0) {
        table.classList.add('hidden');
        emptyState.classList.remove('hidden');
        return;
    }

    table.classList.remove('hidden');
    emptyState.classList.add('hidden');

    tbody.innerHTML = data.map(r => {
        const estado = getEstado(r.pro_estado, r.pro_dia_ini);
        const noLeidos = r.mensajes_no_leidos || 0;
        return `
        <tr>
            <td>
                <a href="/user/detalle-reclamo?id=${r.pro_id}" class="cell-link">${r.pro_id}</a>
            </td>
            <td class="cell-date">${formatFecha(r.pro_dia_ini)}</td>
            <td class="cell-lugar" style="font-size:0.85em;max-width:280px;white-space:normal;line-height:1.3">${[r.lugar_nombre, r.rubro_nombre, r.sector_nombre, r.item_nombre].filter(Boolean).join(' / ') || '-'}</td>
            <td>
                <span class="badge-messages ${noLeidos > 0 ? 'has-unread' : ''}">
                    ${noLeidos > 0 ? `<span class="badge-count">${noLeidos}</span>` : ''}
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" width="16" height="16">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                    Mensajes
                </span>
            </td>
            <td>${getEstadoBadge(estado)}</td>
        </tr>`;
    }).join('');
}

// ==================== Filtros y Búsqueda ====================
function aplicarFiltros() {
    const query = (document.getElementById('searchInput').value || '').toLowerCase();
    const estadoFiltro = document.getElementById('selectEstadoFiltro').value;
    const filtered = reclamosData.filter(r => {
        if (estadoFiltro !== 'todos') {
            const estValor = getEstado(r.pro_estado, r.pro_dia_ini);
            if (estValor !== estadoFiltro) return false;
        }
        if (query && !(
            (r.pro_id || '').toString().includes(query) ||
            (r.rubro_nombre || '').toLowerCase().includes(query) ||
            (r.sector_nombre || '').toLowerCase().includes(query) ||
            (r.lugar_nombre || '').toLowerCase().includes(query) ||
            (r.item_nombre || '').toLowerCase().includes(query)
        )) return false;
        return true;
    });
    renderTable(filtered);
}

document.addEventListener('DOMContentLoaded', () => {
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', aplicarFiltros);
    }
    const selectEstado = document.getElementById('selectEstadoFiltro');
    if (selectEstado) {
        selectEstado.addEventListener('change', aplicarFiltros);
    }

    // ==================== Ordenamiento ====================
    let sortOrder = { column: 'fecha', direction: 'desc' };

    document.querySelectorAll('th[data-sort]').forEach(th => {
        th.addEventListener('click', () => {
            const column = th.dataset.sort;
            if (sortOrder.column === column) {
                sortOrder.direction = sortOrder.direction === 'asc' ? 'desc' : 'asc';
            } else {
                sortOrder.column = column;
                sortOrder.direction = 'asc';
            }
            document.querySelectorAll('th[data-sort]').forEach(t => t.classList.remove('sorted'));
            th.classList.add('sorted');

            const sorted = [...reclamosData].sort((a, b) => {
                let valA, valB;
                switch(column) {
                    case 'numero': valA = a.pro_id; valB = b.pro_id; break;
                    case 'fecha': valA = a.pro_dia_ini || ''; valB = b.pro_dia_ini || ''; break;
                    case 'lugar': valA = a.rubro_nombre || ''; valB = b.rubro_nombre || ''; break;
                    case 'estado': valA = a.pro_estado; valB = b.pro_estado; break;
                }
                if (sortOrder.direction === 'asc') return valA > valB ? 1 : -1;
                else return valA < valB ? 1 : -1;
            });
            renderTable(sorted);
        });
    });

    // ==================== Cargar desde API ====================
    const session = getSession();
    if (!session || !session.id) {
        renderTable([]);
        return;
    }

    Promise.all([
        fetch('/api/catalogos/estados').then(r => r.json()),
        fetch(`/api/reclamos?user_id=${session.id}`).then(r => r.json())
    ]).then(([estResp, reclamosResp]) => {
        estadosData = estResp.estados || [];
        var sel = document.getElementById('selectEstadoFiltro');
        if (sel) {
            estadosData.filter(function(e) { return !e.est_calculado; }).forEach(function(e) {
                var opt = document.createElement('option');
                opt.value = e.est_valor;
                opt.textContent = e.est_nombre;
                sel.appendChild(opt);
            });
        }
        if (reclamosResp.ok) {
            reclamosData = reclamosResp.reclamos;
            renderTable(reclamosData);
        } else {
            showToast('Error al cargar reclamos', 'error');
            renderTable([]);
        }
    }).catch(err => {
        console.error('Error:', err);
        showToast('Error de conexión', 'error');
        renderTable([]);
    });
});
