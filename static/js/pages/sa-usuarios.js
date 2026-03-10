let parsedData = [];
        var _passMap = {};
        var allUsuarios = [];
        var filteredUsuarios = [];
        var currentPage = 1;
        var pageSize = 10;

        // Cargar nombre de usuario desde sesión
        const session = JSON.parse(localStorage.getItem('pilay_session') || '{}');
        document.querySelector('.user-name').textContent = session.nombre || 'Super Administrador';

        // ── Toast notificaciones ──────────────────────────────────
        var _notifOverlay = document.getElementById('notifOverlay');
        var _notifIcons = {
            success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22,4 12,14.01 9,11.01"/></svg>',
            error:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
            warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>'
        };
        function showToast(message, type) {
            type = type || 'success';
            var icon = document.getElementById('notifIcon');
            icon.innerHTML = _notifIcons[type] || _notifIcons.success;
            icon.className = 'toast-icon' + (type !== 'success' ? ' toast-icon-' + type : '');
            document.getElementById('notifTitle').textContent = '';
            document.getElementById('notifMessage').textContent = message;
            _notifOverlay.classList.add('show');
        }
        document.getElementById('notifClose').addEventListener('click', function() { _notifOverlay.classList.remove('show'); });
        _notifOverlay.addEventListener('click', function(e) { if (e.target === _notifOverlay) _notifOverlay.classList.remove('show'); });

        // Toggle colapsable de secciones
        const _sectionState = {};
        function toggleSection(bodyId, arrowId) {
            var body = document.getElementById(bodyId);
            var arrow = document.getElementById(arrowId);
            _sectionState[bodyId] = !_sectionState[bodyId];
            body.style.display = _sectionState[bodyId] ? 'none' : '';
            if (arrow) arrow.classList.toggle('collapsed', _sectionState[bodyId]);
        }

        // ── Carga y paginación ──────────────────────────────────
        function loadUsuariosTable() {
            document.getElementById('usuariosTableBody').innerHTML =
                '<tr><td colspan="11" style="text-align:center;color:var(--text-muted);padding:2rem;">Cargando...</td></tr>';
            fetch('/api/admin/usuarios')
                .then(function(res) { return res.json(); })
                .then(function(data) {
                    if (!data.ok || !data.usuarios) {
                        document.getElementById('usuariosTableBody').innerHTML =
                            '<tr><td colspan="11" style="text-align:center;color:var(--text-muted);padding:2rem;">Sin usuarios registrados</td></tr>';
                        return;
                    }
                    allUsuarios = data.usuarios;
                    _passMap = {};
                    allUsuarios.forEach(function(u) {
                        _passMap['pass_' + u.adm_id] = u.adm_pass || '';
                    });
                    var q = document.getElementById('searchUsuarios');
                    filterUsuarios(q ? q.value : '');
                })
                .catch(function() {
                    document.getElementById('usuariosTableBody').innerHTML =
                        '<tr><td colspan="11" style="text-align:center;color:var(--text-muted);">Error al cargar usuarios</td></tr>';
                });
        }

        function filterUsuarios(q) {
            if (!q || !q.trim()) {
                filteredUsuarios = allUsuarios.slice();
            } else {
                var lq = q.toLowerCase();
                filteredUsuarios = allUsuarios.filter(function(u) {
                    return (u.adm_user || '').toLowerCase().includes(lq) ||
                           ((u.adm_nombre || '') + ' ' + (u.adm_apellido || '')).toLowerCase().includes(lq) ||
                           (u.adm_dni || '').toLowerCase().includes(lq) ||
                           (u.adm_email || '').toLowerCase().includes(lq) ||
                           (u.edi_nombre || '').toLowerCase().includes(lq);
                });
            }
            currentPage = 1;
            renderPage();
        }

        function renderPage() {
            var start = (currentPage - 1) * pageSize;
            var pageData = filteredUsuarios.slice(start, start + pageSize);
            renderUsuariosTable(pageData);
            renderPagination();
        }

        function renderPagination() {
            var total = filteredUsuarios.length;
            var totalPages = Math.max(1, Math.ceil(total / pageSize));
            var start = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
            var end = Math.min(currentPage * pageSize, total);

            document.getElementById('paginationInfo').textContent =
                total === 0 ? 'Sin resultados' : 'Mostrando ' + start + '–' + end + ' de ' + total + ' usuarios';

            document.getElementById('btnPrevPage').disabled = currentPage <= 1;
            document.getElementById('btnNextPage').disabled = currentPage >= totalPages;

            var html = '';
            var from = Math.max(1, currentPage - 2);
            var to = Math.min(totalPages, currentPage + 2);
            if (from > 1) {
                html += '<button class="page-btn" onclick="goToPage(1)">1</button>';
                if (from > 2) html += '<span class="page-dots">…</span>';
            }
            for (var p = from; p <= to; p++) {
                html += '<button class="page-btn' + (p === currentPage ? ' active' : '') + '" onclick="goToPage(' + p + ')">' + p + '</button>';
            }
            if (to < totalPages) {
                if (to < totalPages - 1) html += '<span class="page-dots">…</span>';
                html += '<button class="page-btn" onclick="goToPage(' + totalPages + ')">' + totalPages + '</button>';
            }
            document.getElementById('pageNumbers').innerHTML = html;
        }

        function goToPage(p) {
            var totalPages = Math.max(1, Math.ceil(filteredUsuarios.length / pageSize));
            currentPage = Math.max(1, Math.min(p, totalPages));
            renderPage();
        }

        function changePageSize(size) {
            pageSize = parseInt(size);
            currentPage = 1;
            renderPage();
        }

        function renderUsuariosTable(usuarios) {
            var tbody = document.getElementById('usuariosTableBody');
            if (!usuarios || usuarios.length === 0) {
                tbody.innerHTML = '<tr><td colspan="11" style="text-align:center;color:var(--text-muted);padding:2rem;">Sin resultados</td></tr>';
                return;
            }
            tbody.innerHTML = usuarios.map(function(u) {
                var rol = (u.level_nombre || 'User').toLowerCase();
                var rolClass = rol === 'superadmin' ? 'role-superadmin' : rol === 'admin' ? 'role-admin' : 'role-user';
                var passId = 'pass_' + u.adm_id;
                var fechaRaw = u.adm_fecha_entrega ? u.adm_fecha_entrega.toString() : '';
                var fecha = (fechaRaw && fechaRaw.substring(0, 10) !== '0000-00-00' && fechaRaw.substring(0, 10) !== '0001-01-01')
                    ? fechaRaw.split('T')[0] : '-';
                return '<tr>' +
                    '<td><span class="role-badge ' + rolClass + '">' + escapeHtml(u.level_nombre || 'User') + '</span></td>' +
                    '<td><strong>' + escapeHtml(u.adm_user || '') + '</strong></td>' +
                    '<td>' + escapeHtml(((u.adm_nombre || '') + ' ' + (u.adm_apellido || '')).trim()) + '</td>' +
                    '<td>' + escapeHtml(u.adm_dni || '-') + '</td>' +
                    '<td>' + escapeHtml(u.adm_tel || '-') + '</td>' +
                    '<td>' + escapeHtml(u.adm_email || '-') + '</td>' +
                    '<td>' + escapeHtml(u.edi_nombre || '-') + '</td>' +
                    '<td>' + fecha + '</td>' +
                    '<td><div class="pass-cell">' +
                        '<span class="pass-text" id="' + passId + '">••••••••</span>' +
                        '<button class="btn-eye" onclick="togglePass(\'' + passId + '\')" title="Ver/ocultar">' +
                            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>' +
                        '</button>' +
                    '</div></td>' +
                    '<td style="text-align:center;">' + (u.reclamos_activos > 0 ? '<span class="badge badge-mensajes badge-unread">' + u.reclamos_activos + '</span>' : '<span class="text-muted">0</span>') + '</td>' +
                    '<td style="text-align:center;">' +
                        '<button class="btn-icon edit" onclick="openEditUsuario(' + u.adm_id + ')" title="Editar usuario">' +
                            '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>' +
                        '</button>' +
                    '</td>' +
                '</tr>';
            }).join('');
        }

        function togglePass(spanId) {
            var span = document.getElementById(spanId);
            if (!span) return;
            if (span.textContent === '••••••••') {
                var pass = _passMap[spanId];
                span.textContent = (pass !== undefined && pass !== '') ? pass : '(sin contraseña)';
            } else {
                span.textContent = '••••••••';
            }
        }

        // Toggle mostrar/ocultar contraseña en el formulario
        function togglePassInput(inputId, btn) {
            var input = document.getElementById(inputId);
            if (!input) return;
            var showing = input.type === 'text';
            input.type = showing ? 'password' : 'text';
            btn.innerHTML = showing
                ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>'
                : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
        }

        // Cargar edificios y grupos al iniciar
        loadEdificios();
        loadGrupos();
        loadUsuariosTable();

        function loadEdificios() {
            fetch('/api/admin/edificios')
                .then(res => res.json())
                .then(data => {
                    if (data.ok) {
                        const bulkSelect = document.getElementById('bulkEdificio');
                        const singleSelect = document.getElementById('edificio');

                        data.edificios.forEach(ed => {
                            bulkSelect.add(new Option(ed.edi_nombre, ed.edi_id));
                            singleSelect.add(new Option(ed.edi_nombre, ed.edi_id));
                        });
                    }
                })
                .catch(() => showToast('Error al cargar edificios', 'error'));
        }

        // Habilitar/deshabilitar área de upload según edificio seleccionado
        document.getElementById('bulkEdificio').addEventListener('change', function() {
            var area = document.getElementById('fileUploadArea');
            if (this.value) {
                area.style.opacity = '';
                area.style.pointerEvents = '';
                area.style.cursor = '';
                area.querySelectorAll('p')[1].textContent = '.xlsx / .xls';
            } else {
                area.style.opacity = '0.45';
                area.style.pointerEvents = 'none';
                area.style.cursor = 'not-allowed';
                area.querySelectorAll('p')[1].textContent = '.xlsx / .xls — Seleccione un edificio primero';
            }
        });

        const _GRUPOS_EXCLUIDOS = ['sin asignar', 'finalizado', 'desestimado'];

        function loadGrupos() {
            fetch('/api/admin/grupos')
                .then(res => res.json())
                .then(data => {
                    if (data.ok) {
                        const select = document.getElementById('grupo');
                        data.grupos
                            .filter(g => !_GRUPOS_EXCLUIDOS.includes((g.grupo_nombre || '').toLowerCase().trim()))
                            .forEach(g => {
                                select.add(new Option(g.grupo_nombre, g.grupo_id));
                            });
                    }
                })
                .catch(() => showToast('Error al cargar grupos', 'error'));
        }

        function toggleConditionalFields() {
            const tipo = document.getElementById('tipoUsuario').value;
            const fieldGrupo = document.getElementById('fieldGrupo');
            const fieldEdificio = document.getElementById('fieldEdificio');

            if (tipo === '2') { // Admin
                fieldGrupo.classList.add('visible');
                fieldEdificio.classList.remove('visible');
            } else { // User
                fieldGrupo.classList.remove('visible');
                fieldEdificio.classList.add('visible');
            }
        }

        // File upload area
        const fileUploadArea = document.getElementById('fileUploadArea');
        const excelFile = document.getElementById('excelFile');

        fileUploadArea.addEventListener('click', () => excelFile.click());

        fileUploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            fileUploadArea.classList.add('dragover');
        });

        fileUploadArea.addEventListener('dragleave', () => {
            fileUploadArea.classList.remove('dragover');
        });

        fileUploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            fileUploadArea.classList.remove('dragover');
            if (e.dataTransfer.files.length) {
                excelFile.files = e.dataTransfer.files;
                handleFileSelect(e.dataTransfer.files[0]);
            }
        });

        excelFile.addEventListener('change', (e) => {
            if (e.target.files.length) {
                handleFileSelect(e.target.files[0]);
            }
        });

        function handleFileSelect(file) {
            const edificioId = document.getElementById('bulkEdificio').value;
            if (!edificioId) { excelFile.value = ''; return; }

            const reader = new FileReader();
            reader.onload = function(e) {
                try {
                    const data = new Uint8Array(e.target.result);
                    const workbook = XLSX.read(data, { type: 'array' });
                    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
                    const jsonData = XLSX.utils.sheet_to_json(firstSheet);

                    if (jsonData.length === 0) {
                        showToast('El archivo Excel está vacío', 'error');
                        return;
                    }

                    processExcelData(jsonData);
                } catch (error) {
                    showToast('Error al leer el archivo Excel', 'error');
                    console.error(error);
                }
            };
            reader.readAsArrayBuffer(file);
        }

        function processExcelData(data) {
            parsedData = data.map((row) => {
                // Normalizar keys a minúscula para soportar cualquier formato de Excel
                const r = {};
                Object.keys(row).forEach(k => { r[k.toLowerCase().trim()] = row[k]; });

                const user = {
                    adm_user: r.adm_user || r.usuario || r.user || '',
                    adm_pass: r.adm_pass || r.contraseña || r.password || r.pass || '',
                    adm_nombre: r.adm_nombre || r.nombre || '',
                    adm_apellido: r.adm_apellido || r.apellido || '',
                    adm_dni: r.adm_dni || r.dni || '',
                    adm_tel: r.adm_tel || r.telefono || r.tel || r.teléfono || '',
                    adm_email: r.adm_email || r.email || r.mail || '',
                    adm_fecha_entrega: r.adm_fecha_entrega || r.fecha_entrega || r.fecha || ''
                };

                // Validar
                let status = 'valid';
                let message = 'OK';

                if (!user.adm_user || !user.adm_pass || !user.adm_nombre) {
                    status = 'error';
                    message = 'Faltan campos obligatorios (usuario, contraseña, nombre)';
                } else if (!user.adm_apellido) {
                    status = 'warning';
                    message = 'Sin apellido';
                } else if (!user.adm_dni && !user.adm_email) {
                    status = 'warning';
                    message = 'Sin DNI ni email';
                }

                return { ...user, _status: status, _message: message };
            });

            renderPreview();
        }

        function renderPreview() {
            const tbody = document.getElementById('previewTableBody');
            const validCount = parsedData.filter(u => u._status === 'valid').length;
            const warningCount = parsedData.filter(u => u._status === 'warning').length;
            const errorCount = parsedData.filter(u => u._status === 'error').length;

            document.getElementById('validCount').textContent = validCount;
            document.getElementById('warningCount').textContent = warningCount;
            document.getElementById('errorCount').textContent = errorCount;

            tbody.innerHTML = parsedData.map(user => `
                <tr class="${user._status}">
                    <td>${escapeHtml(user.adm_user)}</td>
                    <td>${escapeHtml(user.adm_pass)}</td>
                    <td>${escapeHtml(user.adm_nombre)} ${escapeHtml(user.adm_apellido)}</td>
                    <td><span class="status-badge ${user._status}">${user._message}</span></td>
                </tr>
            `).join('');

            document.getElementById('previewContainer').style.display = 'block';
            document.getElementById('btnInsertBulk').disabled = errorCount > 0;
        }

        function insertBulk() {
            const edificioId = document.getElementById('bulkEdificio').value;
            const validUsers = parsedData.filter(u => u._status !== 'error');

            if (validUsers.length === 0) {
                showToast('No hay usuarios válidos para insertar', 'error');
                return;
            }

            showConfirmModal(
                'Confirmar inserción',
                `¿Insertar ${validUsers.length} usuarios en el sistema?`,
                () => doInsertBulk(edificioId, validUsers)
            );
        }

        function doInsertBulk(edificioId, validUsers) {
            var btn = document.getElementById('btnInsertBulk');
            btn.disabled = true;
            btn.textContent = 'Insertando...';

            fetch('/api/admin/usuarios/bulk', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ edificio_id: edificioId, usuarios: validUsers })
            })
            .then(res => res.json())
            .then(data => {
                if (data.ok) {
                    showBulkResults(data.insertados, data.errores || []);
                    loadUsuariosTable();
                } else {
                    showToast(data.error || 'Error al insertar usuarios', 'error');
                }
            })
            .catch(() => showToast('Error de conexión', 'error'))
            .finally(function() { btn.disabled = false; btn.textContent = 'Insertar Usuarios'; });
        }

        function showBulkResults(insertados, errores) {
            var container = document.getElementById('bulkResultsContainer');
            if (!container) return;
            var isOk = errores.length === 0;
            var html = '<div style="border:1px solid ' + (isOk ? '#6ee7b7' : '#fde68a') + ';border-radius:10px;overflow:hidden;">' +
                '<div style="padding:1rem 1.25rem;background:' + (isOk ? '#d1fae5' : '#fef3c7') + ';display:flex;align-items:center;gap:0.6rem;">' +
                    '<svg viewBox="0 0 24 24" fill="none" stroke="' + (isOk ? '#059669' : '#d97706') + '" stroke-width="2.5" style="width:20px;height:20px;flex-shrink:0;">' +
                        (isOk ? '<path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22,4 12,14.01 9,11.01"/>' : '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>') +
                    '</svg>' +
                    '<div>' +
                        '<div style="font-weight:700;font-size:0.9rem;color:' + (isOk ? '#065f46' : '#92400e') + ';">' +
                            (insertados > 0 ? insertados + ' usuario(s) insertado(s) correctamente' : 'No se insertó ningún usuario') +
                        '</div>' +
                        (errores.length > 0 ? '<div style="font-size:0.8rem;color:#92400e;margin-top:2px;">' + errores.length + ' omitido(s) — ver detalle abajo</div>' : '') +
                    '</div>' +
                '</div>';
            if (errores.length > 0) {
                html += '<div style="max-height:200px;overflow-y:auto;background:white;">';
                errores.forEach(function(e, i) {
                    html += '<div style="padding:0.45rem 1.25rem;font-size:0.82rem;color:var(--text-secondary);' + (i > 0 ? 'border-top:1px solid #f1f5f9;' : '') + 'display:flex;gap:0.5rem;">' +
                        '<span style="color:#ef4444;flex-shrink:0;font-weight:700;">×</span>' +
                        '<span>' + escapeHtml(e) + '</span>' +
                    '</div>';
                });
                html += '</div>';
            }
            html += '<div style="padding:0.75rem 1.25rem;border-top:1px solid #e2e8f0;background:#f8fafc;">' +
                '<button class="btn btn-secondary" onclick="resetBulkFull()" style="font-size:0.82rem;padding:0.4rem 1.1rem;">Cerrar</button>' +
            '</div></div>';

            container.innerHTML = html;
            container.style.display = 'block';
            document.getElementById('previewContainer').style.display = 'none';
            parsedData = [];
            document.getElementById('excelFile').value = '';
        }

        function resetBulkFull() {
            var c = document.getElementById('bulkResultsContainer');
            if (c) { c.style.display = 'none'; c.innerHTML = ''; }
        }

        function resetExcelUpload() {
            document.getElementById('excelFile').value = '';
            document.getElementById('previewContainer').style.display = 'none';
            parsedData = [];
        }

        // Form individual
        document.getElementById('usuarioForm').addEventListener('submit', function(e) {
            e.preventDefault();

            const tipoUsuario = document.getElementById('tipoUsuario').value;
            const data = {
                adm_level_id: tipoUsuario,
                adm_user: document.getElementById('admUser').value.trim(),
                adm_pass: document.getElementById('admPass').value.trim(),
                adm_nombre: document.getElementById('admNombre').value.trim(),
                adm_apellido: document.getElementById('admApellido').value.trim(),
                adm_dni: document.getElementById('admDni').value.trim(),
                adm_tel: document.getElementById('admTel').value.trim(),
                adm_email: document.getElementById('admEmail').value.trim(),
                adm_fecha_entrega: document.getElementById('admFechaEntrega').value
            };

            if (tipoUsuario === '2') { // Admin
                data.adm_grupo = document.getElementById('grupo').value;
                if (!data.adm_grupo) {
                    showToast('Seleccione un grupo', 'warning');
                    return;
                }
            } else { // User
                data.adm_id_edificio = document.getElementById('edificio').value;
                if (!data.adm_id_edificio) {
                    showToast('Seleccione un edificio', 'warning');
                    return;
                }
            }

            fetch('/api/admin/usuarios', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            })
            .then(res => res.json())
            .then(data => {
                if (data.ok) {
                    showToast(data.mensaje, 'success');
                    resetIndividualForm();
                    loadUsuariosTable();
                } else {
                    showToast(data.error || 'Error al crear usuario', 'error');
                }
            })
            .catch(() => showToast('Error de conexión', 'error'));
        });

        function resetIndividualForm() {
            document.getElementById('usuarioForm').reset();
            document.getElementById('tipoUsuario').value = '3';
            toggleConditionalFields();
        }

        // Modal de confirmación
        let confirmCallback = null;

        function showConfirmModal(title, message, onConfirm) {
            document.getElementById('confirmModalTitle').textContent = title;
            document.getElementById('confirmModalMessage').textContent = message;
            confirmCallback = onConfirm;
            document.getElementById('confirmModal').classList.add('show');
        }

        function closeConfirmModal() {
            document.getElementById('confirmModal').classList.remove('show');
            confirmCallback = null;
        }

        document.getElementById('confirmModalBtn').addEventListener('click', function() {
            const cb = confirmCallback;
            closeConfirmModal();
            if (cb) cb();
        });

        // ── Edit Usuario Modal ────────────────────────────────────
        function openEditUsuario(id) {
            var u = allUsuarios.find(function(x) { return x.adm_id === id; });
            if (!u) return;

            // Copy options from the create-form selects (already loaded)
            var srcEdi = document.getElementById('edificio');
            var dstEdi = document.getElementById('editUsuEdificio');
            dstEdi.innerHTML = srcEdi.innerHTML;

            var srcGrp = document.getElementById('grupo');
            var dstGrp = document.getElementById('editUsuGrupo');
            dstGrp.innerHTML = srcGrp.innerHTML;
            // Quitar opción vacía del grupo en el modal de edición
            if (dstGrp.options.length > 0 && dstGrp.options[0].value === '') dstGrp.remove(0);

            document.getElementById('editUsuId').value = u.adm_id;
            document.getElementById('editUsuTipo').value = parseInt(u.adm_level_id) || 3;
            document.getElementById('editUsuUser').value = u.adm_user || '';
            document.getElementById('editUsuNombre').value = u.adm_nombre || '';
            document.getElementById('editUsuApellido').value = u.adm_apellido || '';
            document.getElementById('editUsuDni').value = u.adm_dni || '';
            document.getElementById('editUsuTel').value = u.adm_tel || '';
            document.getElementById('editUsuEmail').value = u.adm_email || '';

            var fechaRaw = u.adm_fecha_entrega ? u.adm_fecha_entrega.toString() : '';
            var fecha = (fechaRaw && fechaRaw !== 'null' && fechaRaw.substring(0, 10) !== '0000-00-00') ? fechaRaw.split('T')[0] : '';
            document.getElementById('editUsuFecha').value = fecha;

            toggleEditConditional();

            if (parseInt(u.adm_level_id) === 2) {
                if (u.adm_grupo) document.getElementById('editUsuGrupo').value = u.adm_grupo;
            } else {
                if (u.adm_id_edificio) document.getElementById('editUsuEdificio').value = u.adm_id_edificio;
            }

            document.getElementById('editUsuSubtitle').textContent = '@' + (u.adm_user || '');
            document.getElementById('editUsuarioModal').classList.add('show');
        }

        function closeEditUsuario() {
            document.getElementById('editUsuarioModal').classList.remove('show');
        }

        function toggleEditConditional() {
            var tipo = parseInt(document.getElementById('editUsuTipo').value);
            document.getElementById('editFieldGrupo').classList.toggle('visible', tipo === 2);
            document.getElementById('editFieldEdificio').classList.toggle('visible', tipo !== 2);
        }

        function saveEditUsuario() {
            var id = document.getElementById('editUsuId').value;
            var tipo = parseInt(document.getElementById('editUsuTipo').value);
            var data = {
                adm_level_id: tipo,
                adm_user: document.getElementById('editUsuUser').value.trim(),
                adm_nombre: document.getElementById('editUsuNombre').value.trim(),
                adm_apellido: document.getElementById('editUsuApellido').value.trim(),
                adm_dni: document.getElementById('editUsuDni').value.trim(),
                adm_tel: document.getElementById('editUsuTel').value.trim(),
                adm_email: document.getElementById('editUsuEmail').value.trim(),
                adm_fecha_entrega: document.getElementById('editUsuFecha').value || null
            };

            if (!data.adm_user || !data.adm_nombre) {
                showToast('Usuario y nombre son obligatorios', 'warning');
                return;
            }

            if (tipo === 2) {
                data.adm_grupo = document.getElementById('editUsuGrupo').value;
            } else {
                data.adm_id_edificio = document.getElementById('editUsuEdificio').value;
            }

            fetch('/api/admin/usuarios/' + id, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            })
            .then(function(res) { return res.json(); })
            .then(function(resp) {
                if (resp.ok) {
                    showToast('Usuario actualizado correctamente', 'success');
                    closeEditUsuario();
                    loadUsuariosTable();
                } else {
                    showToast(resp.error || 'Error al actualizar', 'error');
                }
            })
            .catch(function() { showToast('Error de conexión', 'error'); });
        }

        // ── Checklist ─────────────────────────────────────────────────
        var _checklistFiles = [];    // FileList original
        var _checklistPreview = [];  // [{file, username, found, nombre, checklist_actual}]

        var checklistUploadArea = document.getElementById('checklistUploadArea');
        var checklistFilesInput = document.getElementById('checklistFiles');

        checklistUploadArea.addEventListener('click', function() { checklistFilesInput.click(); });
        checklistUploadArea.addEventListener('dragover', function(e) { e.preventDefault(); checklistUploadArea.classList.add('dragover'); });
        checklistUploadArea.addEventListener('dragleave', function() { checklistUploadArea.classList.remove('dragover'); });
        checklistUploadArea.addEventListener('drop', function(e) {
            e.preventDefault();
            checklistUploadArea.classList.remove('dragover');
            if (e.dataTransfer.files.length) handleChecklistFiles(e.dataTransfer.files);
        });
        checklistFilesInput.addEventListener('change', function(e) {
            if (e.target.files.length) handleChecklistFiles(e.target.files);
        });

        function extractUserFromFilename(filename) {
            // Formato primario: "Checklist username.xlsx" → "username"
            // Ej: "Checklist b1061b.xlsx" → "b1061b"
            var withoutExt = filename.replace(/\.[^.]+$/, '').trim();
            var match = withoutExt.match(/^checklist\s+(.+)$/i);
            if (match) return match[1].trim();
            // Fallback: contenido entre último ( y )
            match = withoutExt.match(/\(([^)]+)\)\s*$/);
            if (!match) match = withoutExt.match(/\(([^)]+)\)/);
            return match ? match[1].trim() : null;
        }

        function handleChecklistFiles(files) {
            var arr = Array.from(files);
            if (arr.length > 100) {
                showToast('Máximo 100 archivos permitidos', 'error');
                return;
            }
            var usernames = arr.map(function(f) { return extractUserFromFilename(f.name); });
            var nullIdx = usernames.findIndex(function(u) { return !u; });
            if (nullIdx !== -1) {
                showToast('No se pudo extraer usuario del archivo: ' + arr[nullIdx].name, 'error');
                return;
            }
            _checklistFiles = arr;
            // Buscar usuarios en la BD
            fetch('/api/admin/usuarios/checklist/buscar', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ usernames: usernames })
            })
            .then(function(res) { return res.json(); })
            .then(function(data) {
                if (!data.ok) { showToast(data.error || 'Error al buscar usuarios', 'error'); return; }
                _checklistPreview = arr.map(function(f, i) {
                    return {
                        file: f,
                        username: usernames[i],
                        found: data.results[i].found,
                        nombre: data.results[i].adm_nombre || '',
                        checklist_actual: data.results[i].adm_checklist || null
                    };
                });
                renderChecklistPreview();
            })
            .catch(function() { showToast('Error de conexión', 'error'); });
        }

        function renderChecklistPreview() {
            var tbody = document.getElementById('checklistPreviewBody');
            var toInsert  = _checklistPreview.filter(function(r) { return r.found && !r.checklist_actual; }).length;
            var alreadyHas = _checklistPreview.filter(function(r) { return r.found && r.checklist_actual; }).length;
            var notFound  = _checklistPreview.filter(function(r) { return !r.found; }).length;

            tbody.innerHTML = _checklistPreview.map(function(r, i) {
                var statusBadge, rowBg;
                if (!r.found) {
                    statusBadge = '<span class="status-badge error">No encontrado</span>';
                    rowBg = '#fee2e2';
                } else if (r.checklist_actual) {
                    statusBadge = '<span class="status-badge warning">Ya tiene — se omitirá</span>';
                    rowBg = '#fefce8';
                } else {
                    statusBadge = '<span class="status-badge valid">Nuevo</span>';
                    rowBg = '';
                }
                var checklistInfo = r.checklist_actual
                    ? '<a href="/uploads/' + r.checklist_actual + '" target="_blank" style="font-size:0.78rem;color:var(--plaza-color);">Ver actual</a>'
                    : '<span style="color:var(--text-muted);font-size:0.78rem;">Sin checklist</span>';
                return '<tr style="background:' + rowBg + '">' +
                    '<td style="padding:0.55rem 0.875rem;">' + (i+1) + '</td>' +
                    '<td style="padding:0.55rem 0.875rem;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' + escapeHtml(r.file.name) + '">' + escapeHtml(r.file.name) + '</td>' +
                    '<td style="padding:0.55rem 0.875rem;"><strong>' + escapeHtml(r.username) + '</strong></td>' +
                    '<td style="padding:0.55rem 0.875rem;">' + escapeHtml(r.nombre || '-') + '</td>' +
                    '<td style="padding:0.55rem 0.875rem;">' + checklistInfo + '</td>' +
                    '<td style="padding:0.55rem 0.875rem;">' + statusBadge + '</td>' +
                    '</tr>';
            }).join('');

            var parts = [];
            if (toInsert > 0)   parts.push('<span style="color:#059669;font-weight:600;">' + toInsert + ' nuevo(s)</span>');
            if (alreadyHas > 0) parts.push('<span style="color:#d97706;">' + alreadyHas + ' ya tiene(n) checklist (se omitirán)</span>');
            if (notFound > 0)   parts.push('<span style="color:#ef4444;">' + notFound + ' no encontrado(s)</span>');
            document.getElementById('checklistPreviewMsg').innerHTML = parts.join(' &nbsp;·&nbsp; ');
            document.getElementById('btnGuardarChecklist').disabled = toInsert === 0;
            document.getElementById('checklistPreview').style.display = 'block';
        }

        function guardarChecklist() {
            var toUpload = _checklistPreview.filter(function(r) { return r.found && !r.checklist_actual; });
            if (!toUpload.length) { showToast('No hay checklists nuevos para guardar', 'warning'); return; }

            var btn = document.getElementById('btnGuardarChecklist');
            btn.disabled = true;
            btn.textContent = 'Guardando...';

            var formData = new FormData();
            toUpload.forEach(function(r) {
                formData.append('files', r.file);
                formData.append('usernames', r.username);
            });

            fetch('/api/admin/usuarios/checklist', { method: 'POST', body: formData })
            .then(function(res) { return res.json(); })
            .then(function(data) {
                if (data.ok) {
                    showChecklistResults(data.resultados || []);
                } else {
                    showToast(data.error || 'Error al guardar', 'error');
                }
            })
            .catch(function() { showToast('Error de conexión', 'error'); })
            .finally(function() { btn.disabled = false; btn.textContent = 'Guardar Checklists'; });
        }

        function showChecklistResults(resultados) {
            var container = document.getElementById('checklistResultsContainer');
            if (!container) { resetChecklist(); return; }
            var ok = resultados.filter(function(r) { return r.ok; }).length;
            var fail = resultados.filter(function(r) { return !r.ok; }).length;
            var isOk = fail === 0;

            var html = '<div style="border:1px solid ' + (isOk ? '#6ee7b7' : '#fde68a') + ';border-radius:10px;overflow:hidden;">' +
                '<div style="padding:1rem 1.25rem;background:' + (isOk ? '#d1fae5' : '#fef3c7') + ';display:flex;align-items:center;gap:0.6rem;">' +
                    '<svg viewBox="0 0 24 24" fill="none" stroke="' + (isOk ? '#059669' : '#d97706') + '" stroke-width="2.5" style="width:20px;height:20px;flex-shrink:0;">' +
                        (isOk ? '<path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22,4 12,14.01 9,11.01"/>' : '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>') +
                    '</svg>' +
                    '<div style="font-weight:700;font-size:0.9rem;color:' + (isOk ? '#065f46' : '#92400e') + ';">' +
                        ok + ' checklist(s) guardado(s)' + (fail > 0 ? ', ' + fail + ' error(es)' : ' correctamente') +
                    '</div>' +
                '</div>';
            if (fail > 0) {
                resultados.filter(function(r) { return !r.ok; }).forEach(function(r, i) {
                    html += '<div style="padding:0.45rem 1.25rem;font-size:0.82rem;color:#ef4444;' + (i > 0 ? 'border-top:1px solid #f1f5f9;' : '') + 'display:flex;gap:0.5rem;">' +
                        '<span style="font-weight:700;flex-shrink:0;">×</span>' +
                        '<span>' + escapeHtml(r.adm_user) + ': ' + escapeHtml(r.error || '') + '</span>' +
                    '</div>';
                });
            }
            html += '<div style="padding:0.75rem 1.25rem;border-top:1px solid #e2e8f0;background:#f8fafc;">' +
                '<button class="btn btn-secondary" onclick="resetChecklistFull()" style="font-size:0.82rem;padding:0.4rem 1.1rem;">Cerrar</button>' +
            '</div></div>';

            container.innerHTML = html;
            container.style.display = 'block';
            document.getElementById('checklistPreview').style.display = 'none';
            _checklistFiles = [];
            _checklistPreview = [];
            checklistFilesInput.value = '';
        }

        function resetChecklistFull() {
            var c = document.getElementById('checklistResultsContainer');
            if (c) { c.style.display = 'none'; c.innerHTML = ''; }
        }

        function resetChecklist() {
            _checklistFiles = [];
            _checklistPreview = [];
            checklistFilesInput.value = '';
            document.getElementById('checklistPreview').style.display = 'none';
            document.getElementById('checklistPreviewBody').innerHTML = '';
        }

        function escapeHtml(s) {
            return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
        }

        // Logout
        document.getElementById('btnLogout').addEventListener('click', function(e) {
            e.preventDefault();
            localStorage.removeItem('pilay_session');
            window.location.href = '/post';
        });

