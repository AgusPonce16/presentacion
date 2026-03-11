document.addEventListener('DOMContentLoaded', function() {
            const modalEliminar = document.getElementById('modalEliminar');
            const toastOverlay = document.getElementById('toastOverlay');
            const tableLoadingOverlay = document.getElementById('tableLoadingOverlay');
            // Session
            const session = JSON.parse(localStorage.getItem('pilay_session') || '{}');
            if (!session.logged || (session.rol !== 'superadmin' && session.rol !== 'admin')) {
                window.location.href = '/post'; return;
            }
            document.querySelector('.user-name').textContent = session.nombre || 'Super Administrador';

            const tbody = document.getElementById('tbodyReclamos');
            const selectMostrar = document.getElementById('selectMostrar');
            const selectAnio = document.getElementById('selectAnio');
            const selectGrupoFiltro = document.getElementById('selectGrupoFiltro');
            const inputBuscar = document.getElementById('inputBuscar');
            let currentPage = 1;
            let currentReclamoId = null;
            let allReclamos = [];
            let currentSort = { key: null, asc: true };

            // Grupos ocultos del sistema
            var GRUPOS_OCULTOS = ['Desestimado', 'Finalizado', 'Sin asignar'];

            // Generar años dinámicamente desde 2014 hasta el año actual
            (function() {
                var currentYear = new Date().getFullYear();
                for (var y = currentYear; y >= 2014; y--) {
                    selectAnio.innerHTML += '<option value="' + y + '">' + y + '</option>';
                }
            })();

            function showTableLoading() { tableLoadingOverlay.classList.add('show'); }
            function hideTableLoading() { tableLoadingOverlay.classList.remove('show'); }

            function formatFecha(f) {
                if (!f) return '-';
                var s = f.toString().split('T')[0].split('-');
                return s.length === 3 ? s[2] + '/' + s[1] + '/' + s[0] : f;
            }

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

            function getPrioClass(p) {
                var v = (p || '').toLowerCase();
                if (v === 'alta') return 'priority-badge-alta';
                if (v === 'media') return 'priority-badge-media';
                return 'priority-badge-baja';
            }

            function getNombreUsuario(r) {
                return r.usuario_username || r.pro_usuario || '-';
            }

            function getNombreACargo(r) {
                if (!r.pro_a_cargo) return '<span class="text-muted">-</span>';
                var nombre = [r.a_cargo_nombre, r.a_cargo_apellido].filter(Boolean).join(' ');
                if (nombre) return r.pro_a_cargo + ' - ' + nombre;
                return r.pro_a_cargo;
            }

            function getGrupoNombre(r) {
                if (!r.grupo_nombre || GRUPOS_OCULTOS.includes(r.grupo_nombre)) return '<span class="text-muted">Pilay Admin</span>';
                return r.grupo_nombre;
            }

            // Carga TODOS los registros (sin paginación server-side) para permitir sorting correcto
            function cargarReclamos() {
                showTableLoading();
                var estado = document.querySelector('input[name="filtroEstado"]:checked').value;
                var anio = selectAnio.value;
                var search = inputBuscar.value.trim();
                var url = '/api/admin/reclamos?export=true';
                if (estado && estado !== 'todos') url += '&estado=' + estado;
                if (anio) url += '&anio=' + anio;
                if (search) url += '&search=' + encodeURIComponent(search);
                fetch(url).then(function(r) { return r.json(); }).then(function(data) {
                    hideTableLoading();
                    if (!data.ok) { showToast('Error', data.error || 'Error al cargar', 'error'); return; }
                    allReclamos = data.reclamos || [];
                    if (currentSort.key) {
                        sortReclamos(currentSort.key, currentSort.asc);
                    }
                    // Poblar filtro de grupos (solo en primera carga)
                    if (selectGrupoFiltro && selectGrupoFiltro.options.length === 1) {
                        var gruposVistos = {};
                        allReclamos.forEach(function(r) {
                            var gn = r.grupo_nombre;
                            if (gn && !GRUPOS_OCULTOS.includes(gn) && !gruposVistos[gn]) {
                                gruposVistos[gn] = true;
                                var opt = document.createElement('option');
                                opt.value = gn; opt.textContent = gn;
                                selectGrupoFiltro.appendChild(opt);
                            }
                        });
                        var optPilay = document.createElement('option');
                        optPilay.value = '__pilay__'; optPilay.textContent = 'Pilay Admin';
                        selectGrupoFiltro.appendChild(optPilay);
                    }
                    currentPage = 1;
                    renderTablePage();
                }).catch(function() { hideTableLoading(); showToast('Error', 'Error de conexion', 'error'); });
            }

            // Mapeo data-sort → campo del reclamo
            var sortFieldMap = {
                'id': 'pro_id',
                'fecha': 'pro_dia_creado',
                'fechaAsignacion': 'pro_dia_derivado',
                'fechaCierre': 'pro_dia_fin',
                'usuario': 'pro_usuario',
                'edificio': 'edi_nombre',
                'descripcion': '_descripcion',
                'prioridad': '_prioridad',
                'estado': 'pro_estado'
            };

            var prioridadOrden = { 'alta': 3, 'media': 2, 'baja': 1 };

            function sortReclamos(key, asc) {
                var field = sortFieldMap[key];
                if (!field) return;
                allReclamos.sort(function(a, b) {
                    var va, vb;
                    if (field === '_descripcion') {
                        va = [a.rubro_nombre, a.sector_nombre, a.item_nombre].filter(Boolean).join(' / ').toLowerCase();
                        vb = [b.rubro_nombre, b.sector_nombre, b.item_nombre].filter(Boolean).join(' / ').toLowerCase();
                    } else if (field === '_prioridad') {
                        va = prioridadOrden[(a.pro_prioridad || 'baja').toLowerCase()] || 0;
                        vb = prioridadOrden[(b.pro_prioridad || 'baja').toLowerCase()] || 0;
                    } else if (field === 'pro_id' || field === 'pro_estado') {
                        va = parseInt(a[field]) || 0;
                        vb = parseInt(b[field]) || 0;
                    } else {
                        va = (a[field] || '').toString().toLowerCase();
                        vb = (b[field] || '').toString().toLowerCase();
                    }
                    if (va < vb) return asc ? -1 : 1;
                    if (va > vb) return asc ? 1 : -1;
                    return 0;
                });
            }

            // Sorting click handlers
            document.querySelectorAll('#tablaReclamos th.sortable').forEach(function(th) {
                th.addEventListener('click', function() {
                    var key = this.dataset.sort;
                    var headers = document.querySelectorAll('#tablaReclamos th.sortable');
                    var wasAsc = this.classList.contains('sorted-asc');
                    headers.forEach(function(h) { h.classList.remove('sorted', 'sorted-asc', 'sorted-desc'); });
                    this.classList.add('sorted');
                    var asc = !wasAsc;
                    this.classList.add(asc ? 'sorted-asc' : 'sorted-desc');
                    currentSort.key = key;
                    currentSort.asc = asc;
                    sortReclamos(key, asc);
                    currentPage = 1;
                    renderTablePage();
                });
            });

            // Excel download - exporta TODOS los reclamos con filtros actuales
            document.getElementById('btnDescargarExcel').addEventListener('click', function() {
                var btn = this;
                btn.disabled = true;
                var originalHTML = btn.innerHTML;
                btn.innerHTML = '<span class="spinner spinner-sm"></span> Exportando...';
                if (!allReclamos.length) { btn.disabled = false; btn.innerHTML = originalHTML; showToast('Sin datos', 'No hay reclamos para exportar', 'warning'); return; }
                var rows = allReclamos.map(function(r) {
                    var est = getEstadoInfo(r.pro_estado);
                    var aCargo = r.pro_a_cargo ? (r.pro_a_cargo + (([r.a_cargo_nombre, r.a_cargo_apellido].filter(Boolean).join(' ')) ? ' - ' + [r.a_cargo_nombre, r.a_cargo_apellido].filter(Boolean).join(' ') : '')) : '-';
                    return {
                        'ID': r.pro_id,
                        'Fecha': r.pro_dia_creado || r.pro_dia_ini || '',
                        'Fecha Asignacion': r.pro_dia_derivado || '',
                        'Fecha Cierre': r.pro_dia_fin || '',
                        'Usuario': r.usuario_username || r.pro_usuario || '-',
                        'Edificio': r.edi_nombre || '',
                        'Descripcion': [r.rubro_nombre, r.sector_nombre, r.item_nombre].filter(Boolean).join(' / '),
                        'Prioridad': r.pro_prioridad || 'Baja',
                        'Estado': est.t,
                        'Admin Grupo': (!r.grupo_nombre || GRUPOS_OCULTOS.includes(r.grupo_nombre)) ? 'Pilay Admin' : r.grupo_nombre,
                        'A Cargo': aCargo,
                        'Certificacion': r.pro_certi ? 'Certificado' : 'No certificado'
                    };
                });
                btn.disabled = false; btn.innerHTML = originalHTML;
                var ws = XLSX.utils.json_to_sheet(rows);
                var wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, 'Reclamos');
                XLSX.writeFile(wb, 'reclamos_' + new Date().toISOString().split('T')[0] + '.xlsx');
            });

            function getFilteredReclamos() {
                var grupoSel = selectGrupoFiltro ? selectGrupoFiltro.value : '';
                if (!grupoSel) return allReclamos;
                return allReclamos.filter(function(r) {
                    var gn = r.grupo_nombre || '';
                    if (grupoSel === '__pilay__') return !gn || GRUPOS_OCULTOS.includes(gn);
                    return gn === grupoSel;
                });
            }

            function renderTablePage() {
                var filtered = getFilteredReclamos();
                var limit = parseInt(selectMostrar.value);
                var total = filtered.length;
                var pages = Math.max(1, Math.ceil(total / limit));
                if (currentPage > pages) currentPage = pages;
                var start = (currentPage - 1) * limit;
                var pageReclamos = filtered.slice(start, start + limit);
                renderTable(pageReclamos);
                renderPagination(currentPage, pages, total, limit);
            }

            function renderTable(reclamos) {
                if (!reclamos || !reclamos.length) {
                    tbody.innerHTML = '<tr><td colspan="14" class="empty-state-row"><svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><br>No se encontraron reclamos con los filtros aplicados.</td></tr>';
                    return;
                }
                tbody.innerHTML = reclamos.map(function(r) {
                    var est = getEstadoInfo(r.pro_estado);
                    var desc = [r.rubro_nombre, r.sector_nombre, r.item_nombre].filter(Boolean).join(' / ');
                    var msgB = r.mensajes_no_leidos > 0 ? '<span class="badge badge-mensajes badge-unread">' + r.mensajes_no_leidos + '/' + r.total_mensajes + '</span>' : '<span class="badge badge-mensajes">' + (r.total_mensajes || 0) + '</span>';
                    var infB = r.total_archivos > 0 ? '<span class="badge badge-informes has-informes">' + r.total_archivos + '</span>' : '<span class="badge badge-informes">0</span>';
                    return '<tr><td><a href="/superadmin/detalle-reclamo?id=' + r.pro_id + '" class="link-reclamo">#' + r.pro_id + '</a></td>' +
                        '<td>' + formatFecha(r.pro_dia_creado || r.pro_dia_ini) + '</td><td>' + formatFecha(r.pro_dia_derivado) + '</td><td>' + formatFecha(r.pro_dia_fin) + '</td>' +
                        '<td><span class="text-sm">' + getNombreUsuario(r) + '</span></td><td>' + (r.edi_nombre || '-') + '</td><td>' + (desc || '-') + '</td>' +
                        '<td>' + msgB + '</td><td>' + infB + '</td>' +
                        '<td><span class="priority-badge ' + getPrioClass(r.pro_prioridad) + '">' + (r.pro_prioridad || 'Baja') + '</span></td>' +
                        '<td><span class="status-badge ' + est.c + '">' + est.t + '</span></td>' +
                        '<td>' + getGrupoNombre(r) + '</td>' +
                        '<td>' + getNombreACargo(r) + '</td>' +
                        '<td class="td-actions"><button class="btn-icon btn-delete" data-id="' + r.pro_id + '" title="Eliminar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3,6 5,6 21,6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg></button></td></tr>';
                }).join('');
                tbody.querySelectorAll('.btn-delete').forEach(function(btn) {
                    btn.addEventListener('click', function() {
                        currentReclamoId = this.dataset.id;
                        document.getElementById('reclamoEliminar').textContent = '#' + currentReclamoId;
                        document.getElementById('textMotivoEliminar').value = '';
                        modalEliminar.classList.add('show');
                    });
                });
            }

            function renderPagination(page, pages, total, limit) {
                var from = total > 0 ? (page - 1) * limit + 1 : 0;
                var to = Math.min(page * limit, total);
                document.querySelector('.table-info').innerHTML = 'Mostrando <strong>' + from + '</strong> a <strong>' + to + '</strong> de <strong>' + total + '</strong> registros';
                var pc = document.querySelector('.pagination');
                var h = '<button class="pagination-btn" ' + (page <= 1 ? 'disabled' : '') + ' data-page="' + (page-1) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg></button>';
                for (var i = 1; i <= pages; i++) {
                    if (i === 1 || i === pages || (i >= page-2 && i <= page+2)) h += '<button class="pagination-btn ' + (i===page?'active':'') + '" data-page="' + i + '">' + i + '</button>';
                    else if (i === page-3 || i === page+3) h += '<span class="pagination-ellipsis">...</span>';
                }
                h += '<button class="pagination-btn" ' + (page >= pages ? 'disabled' : '') + ' data-page="' + (page+1) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg></button>';
                pc.innerHTML = h;
                pc.querySelectorAll('.pagination-btn[data-page]').forEach(function(b) {
                    b.addEventListener('click', function() { if (!this.disabled) { currentPage = parseInt(this.dataset.page); renderTablePage(); } });
                });
            }

            function limpiarFiltros() {
                document.querySelector('input[name="filtroEstado"][value="todos"]').checked = true;
                selectAnio.value = '';
                inputBuscar.value = '';
                if (selectGrupoFiltro) selectGrupoFiltro.value = '';
                currentPage = 1;
                cargarReclamos();
            }

            // Filter listeners
            document.querySelectorAll('input[name="filtroEstado"]').forEach(function(r) { r.addEventListener('change', function() { currentPage = 1; cargarReclamos(); }); });
            selectMostrar.addEventListener('change', function() { currentPage = 1; renderTablePage(); });
            selectAnio.addEventListener('change', function() { currentPage = 1; cargarReclamos(); });
            if (selectGrupoFiltro) selectGrupoFiltro.addEventListener('change', function() { currentPage = 1; renderTablePage(); });
            var searchTimeout;
            inputBuscar.addEventListener('input', function() { clearTimeout(searchTimeout); searchTimeout = setTimeout(function() { currentPage = 1; cargarReclamos(); }, 500); });
            var btnLimpiarFiltros = document.getElementById('btnLimpiarFiltros');
            if (btnLimpiarFiltros) btnLimpiarFiltros.addEventListener('click', limpiarFiltros);

            // Logout
            document.getElementById('btnLogout').addEventListener('click', function(e) { e.preventDefault(); localStorage.removeItem('pilay_session'); window.location.href = '/post'; });

            // Carga inicial: primero estados, luego reclamos
            fetch('/api/catalogos/estados')
                .then(function(r) { return r.json(); })
                .then(function(data) { estadosData = data.estados || []; })
                .catch(function() {})
                .finally(function() { cargarReclamos(); });

            // Funcion mostrar toast
            function showToast(title, message, type = 'success') {
                const toastIcon = document.getElementById('toastIcon');
                const icons = {
                    success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22,4 12,14.01 9,11.01"/></svg>',
                    error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
                    warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>'
                };
                toastIcon.innerHTML = icons[type] || icons.success;
                toastIcon.className = 'toast-icon' + (type !== 'success' ? ' toast-icon-' + type : '');
                document.getElementById('toastTitle').textContent = title;
                document.getElementById('toastMessage').textContent = message;
                toastOverlay.classList.add('show');
            }

            // Cerrar toast
            document.getElementById('toastClose').addEventListener('click', () => toastOverlay.classList.remove('show'));
            toastOverlay.addEventListener('click', e => { if (e.target === toastOverlay) toastOverlay.classList.remove('show'); });

            // Cancelar
            document.getElementById('btnCancelarEliminar').addEventListener('click', () => modalEliminar.classList.remove('show'));
            modalEliminar.addEventListener('click', e => { if (e.target === modalEliminar) modalEliminar.classList.remove('show'); });

            // Confirmar eliminar
            document.getElementById('btnConfirmarEliminar').addEventListener('click', function() {
                var btn = this;
                var motivo = document.getElementById('textMotivoEliminar').value.trim();
                if (!motivo) { showToast('Campo requerido', 'Debe ingresar el motivo de eliminacion', 'error'); return; }
                btn.disabled = true; btn.textContent = 'Eliminando...';
                fetch('/api/admin/reclamos/' + currentReclamoId + '/eliminar', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ motivo: motivo, usuario: session.user })
                }).then(function(r) { return r.json(); }).then(function(data) {
                    btn.disabled = false; btn.textContent = 'Eliminar';
                    modalEliminar.classList.remove('show');
                    if (data.ok) { showToast('Reclamo Eliminado', 'El reclamo fue enviado a la papelera correctamente', 'success'); cargarReclamos(); }
                    else { showToast('Error', data.error || 'Error al eliminar', 'error'); }
                }).catch(function() { btn.disabled = false; btn.textContent = 'Eliminar'; modalEliminar.classList.remove('show'); showToast('Error', 'Error de conexion', 'error'); });
            });
        });
