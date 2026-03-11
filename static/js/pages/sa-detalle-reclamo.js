// Logica especifica para Detalle de Reclamo
        document.addEventListener('DOMContentLoaded', function() {
            // Session
            var session = JSON.parse(localStorage.getItem('pilay_session') || '{}');
            if (!session.logged || (session.rol !== 'superadmin' && session.rol !== 'admin')) { window.location.href = '/post'; return; }
            document.querySelector('.user-name').textContent = session.nombre || 'Super Administrador';
            var urlParams = new URLSearchParams(window.location.search);
            var reclamoId = urlParams.get('id');
            if (!reclamoId) { window.location.href = '/superadmin/lista-reclamos'; return; }

            var estadosData = [];

            function formatFecha(f) { if (!f) return '-'; var s = f.toString().split('T')[0].split('-'); return s.length === 3 ? s[2] + '/' + s[1] + '/' + s[0] : f; }

            function cargarDetalle() {
                fetch('/api/reclamos/' + reclamoId).then(function(r) { return r.json(); }).then(function(data) {
                    if (!data.ok || !data.reclamo) { showToast('Error', 'Reclamo no encontrado', 'error'); return; }
                    var r = data.reclamo;
                    // Header
                    document.querySelector('.ticket-number').textContent = r.pro_id;
                    document.querySelector('.ticket-date').textContent = 'CREADO EL ' + formatFecha(r.pro_dia_creado || r.pro_dia_ini);
                    document.querySelector('.ticket-depto').textContent = r.pro_usuario || '-';
                    // Timeline
                    var tItems = document.querySelectorAll('.timeline-h-item');
                    if (tItems[0]) tItems[0].querySelector('.timeline-h-date').textContent = formatFecha(r.pro_dia_creado || r.pro_dia_ini);
                    if (tItems[1]) tItems[1].querySelector('.timeline-h-date').textContent = formatFecha(r.pro_dia_derivado);
                    if (tItems[4] && r.pro_dia_fin) tItems[4].querySelector('.timeline-h-date').textContent = formatFecha(r.pro_dia_fin);
                    // Info grid
                    var infoVals = document.querySelectorAll('.ticket-info-grid .info-value');
                    if (infoVals[0]) infoVals[0].textContent = formatFecha(r.pro_dia_ini);
                    if (infoVals[1]) infoVals[1].textContent = formatFecha(r.pro_dia_fin);
                    if (infoVals[2]) infoVals[2].textContent = r.edi_nombre || '-';
                    if (infoVals[3]) infoVals[3].textContent = r.pro_tel_reclamo || '-';
                    if (infoVals[4]) infoVals[4].textContent = r.pro_nombre_contacto || '-';
                    if (infoVals[5]) infoVals[5].textContent = r.adm_fecha_entrega ? r.adm_fecha_entrega.toString().split('T')[0] : '-';
                    if (infoVals[6]) infoVals[6].textContent = r.tipo_vinculo_nombre || '-';
                    if (infoVals[7]) infoVals[7].textContent = r.usu_tel || '-';
                    if (infoVals[8]) infoVals[8].textContent = r.usu_email || '-';
                    // Photos
                    var pg = document.getElementById('userPhotosGrid');
                    var ph = '';
                    [r.pro_foto1, r.pro_foto2, r.pro_foto3, r.pro_foto4].forEach(function(f, i) {
                        if (f) { ph += '<div class="photo-item clickable" data-photo-index="' + i + '"><img src="/uploads/' + f + '" alt="Foto ' + (i+1) + '"><div class="photo-zoom-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg></div></div>'; }
                        else { ph += '<div class="photo-item no-photo"><div class="no-photo-text">sin foto</div></div>'; }
                    });
                    pg.innerHTML = ph;
                    pg.querySelectorAll('.photo-item.clickable').forEach(function(item, idx) { item.addEventListener('click', function() { openLightbox(idx); }); });
                    // Config
                    var estadoMap = {};
                    estadosData.filter(function(e) { return !e.est_calculado; }).forEach(function(e) { estadoMap[e.est_id] = e.est_valor; });
                    selectEstado.value = estadoMap[parseInt(r.pro_estado)] || 'analisis';
                    if (selectEstado.value === 'cerrado') {
                        motivoCierreContainer.style.display = 'block';
                        if (r.pro_certi_obs) document.getElementById('textMotivoCierre').value = r.pro_certi_obs;
                    }
                    if (selectEstado.value === 'desestimado' && motivoDesestimadoContainer) {
                        motivoDesestimadoContainer.style.display = 'block';
                        if (r.pro_certi_obs) document.getElementById('textMotivoDesestimado').value = r.pro_certi_obs;
                    }
                    document.getElementById('selectPrioridad').value = (r.pro_prioridad || 'Baja').toLowerCase();
                    var garVal = (r.pro_garantia || 'no').toLowerCase();
                    var toggleGroups = document.querySelectorAll('.config-grid .toggle-buttons');
                    if (toggleGroups[0]) toggleGroups[0].querySelectorAll('.toggle-btn').forEach(function(b) { b.classList.toggle('active', b.dataset.value === garVal); });
                    // Details
                    var detVals = document.querySelectorAll('.details-grid .detail-value');
                    if (detVals[0]) detVals[0].textContent = r.rubro_nombre || '-';
                    if (detVals[1]) detVals[1].textContent = r.lugar_nombre || '-';
                    if (detVals[2]) detVals[2].textContent = r.sector_nombre || '-';
                    if (detVals[3]) detVals[3].textContent = r.item_nombre || '-';
                    var detText = document.querySelector('.detail-text');
                    if (detText) detText.textContent = r.pro_comentario || '-';
                    // Chat
                    renderChat(data.mensajes || []);
                    // Marcar mensajes como leidos
                    fetch('/api/reclamos/' + reclamoId + '/marcar-leidos', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ user: session.user || '', rol: session.rol || 'superadmin' })
                    }).catch(function() {});
                    // Derivar
                    var dd = document.querySelector('.derivar-date');
                    if (dd) dd.textContent = 'Ultima fecha de derivacion: ' + formatFecha(r.pro_dia_derivado);
                    var ds = document.querySelector('.section-card-salmon .section-header-colored span');
                    if (ds) ds.textContent = 'Derivar el Reclamo ID: ' + r.pro_id + ' a:';
                    // A cargo
                    var aCargoEl = document.getElementById('aCargoInfo');
                    if (aCargoEl) {
                        if (r.pro_a_cargo) {
                            var nombreAC = [r.a_cargo_nombre, r.a_cargo_apellido].filter(Boolean).join(' ');
                            aCargoEl.textContent = r.pro_a_cargo + (nombreAC ? ' - ' + nombreAC : '');
                            aCargoEl.parentElement.style.display = '';
                        } else {
                            aCargoEl.parentElement.style.display = 'none';
                        }
                    }
                    // Proveedores link
                    var pl = document.querySelector('.proveedores-link-subtitle');
                    if (pl) pl.textContent = 'Gestionar proveedores del reclamo #' + r.pro_id;
                    // Checklist del propietario
                    renderChecklist(r.adm_checklist);
                }).catch(function(err) { console.error(err); });
            }

            function renderChecklist(filename) {
                var section = document.getElementById('checklistSection');
                var content = document.getElementById('checklistContent');
                if (!section || !content) return;
                if (!filename) {
                    section.style.display = 'none';
                    return;
                }
                section.style.display = '';
                content.innerHTML =
                    '<div style="display:flex;align-items:center;gap:1rem;padding:0.25rem 0;">' +
                        '<svg viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2" style="width:28px;height:28px;flex-shrink:0;">' +
                            '<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>' +
                            '<polyline points="14 2 14 8 20 8"/>' +
                            '<line x1="16" y1="13" x2="8" y2="13"/>' +
                            '<line x1="16" y1="17" x2="8" y2="17"/>' +
                        '</svg>' +
                        '<div style="flex:1;min-width:0;">' +
                            '<div style="font-weight:600;color:var(--text-primary);font-size:0.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + filename + '</div>' +
                            '<div style="font-size:0.78rem;color:var(--text-muted);">Checklist del propietario</div>' +
                        '</div>' +
                        '<a href="/uploads/' + filename + '" download class="btn btn-primary" style="padding:0.5rem 1.25rem;font-size:0.85rem;text-decoration:none;display:flex;align-items:center;gap:0.4rem;">' +
                            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:15px;height:15px;">' +
                                '<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>' +
                                '<polyline points="7 10 12 15 17 10"/>' +
                                '<line x1="12" y1="15" x2="12" y2="3"/>' +
                            '</svg>' +
                            'Descargar' +
                        '</a>' +
                    '</div>';
            }

            function renderChat(mensajes) {
                var container = document.getElementById('chatMessages');
                if (!mensajes || !mensajes.length) { container.innerHTML = '<div class="chat-empty"><p>No hay mensajes en esta conversacion.</p></div>'; return; }
                container.innerHTML = mensajes.map(function(m) {
                    var isUser = m.adm_level === 'user';
                    var isMe = m.chat_user === session.user;
                    var nombre;
                    if (isMe) {
                        nombre = 'Yo';
                    } else if (isUser) {
                        nombre = [m.adm_nombre, m.adm_apellido].filter(Boolean).join(' ') || m.chat_user || 'Usuario';
                    } else {
                        nombre = [m.adm_nombre, m.adm_apellido].filter(Boolean).join(' ') || 'Administrador';
                    }
                    var fecha = (m.chat_dia || '') + ' ' + (m.chat_hora || '');
                    // Mis mensajes van a la derecha, los ajenos a la izquierda
                    var side = isMe ? 'chat-msg-right' : 'chat-msg-left';
                    return '<div class="chat-msg ' + side + '">' +
                        '<div class="chat-bubble"><p>' + (m.chat_msg || '') + '</p>' +
                        '<span class="chat-time">' + nombre + ' - ' + fecha.trim() + '</span></div></div>';
                }).join('');
                container.scrollTop = container.scrollHeight;
            }

            // Grupos ocultos del sistema
            var GRUPOS_OCULTOS = ['Desestimado', 'Finalizado', 'Sin asignar'];

            // Load grupos for derivar (filtrar grupos especiales)
            fetch('/api/admin/grupos').then(function(r) { return r.json(); }).then(function(data) {
                if (data.ok && data.grupos) {
                    var sel = document.getElementById('selectGrupoAdmin');
                    sel.innerHTML = '';
                    data.grupos
                        .filter(function(g) { return !GRUPOS_OCULTOS.includes(g.grupo_nombre); })
                        .forEach(function(g) { sel.innerHTML += '<option value="' + g.grupo_id + '">' + g.grupo_nombre + '</option>'; });
                }
            }).catch(function() {});

            // Logout
            document.getElementById('btnLogout').addEventListener('click', function(e) { e.preventDefault(); localStorage.removeItem('pilay_session'); window.location.href = '/post'; });

            // Mostrar/ocultar motivo de cierre y desestimado segun estado
            const selectEstado = document.getElementById('selectEstado');
            const motivoCierreContainer = document.getElementById('motivoCierreContainer');
            const motivoDesestimadoContainer = document.getElementById('motivoDesestimadoContainer');

            selectEstado.addEventListener('change', function() {
                motivoCierreContainer.style.display = this.value === 'cerrado' ? 'block' : 'none';
                if (motivoDesestimadoContainer) motivoDesestimadoContainer.style.display = this.value === 'desestimado' ? 'block' : 'none';
            });

            // Carga inicial: primero estados (puebla el select), luego detalle
            fetch('/api/catalogos/estados')
                .then(function(r) { return r.json(); })
                .then(function(data) {
                    estadosData = data.estados || [];
                    estadosData.filter(function(e) { return !e.est_calculado; }).forEach(function(e) {
                        var opt = document.createElement('option');
                        opt.value = e.est_valor;
                        opt.textContent = e.est_nombre.toUpperCase();
                        selectEstado.appendChild(opt);
                    });
                })
                .catch(function() {})
                .finally(function() { cargarDetalle(); });

            // Toggle buttons
            document.querySelectorAll('.toggle-buttons').forEach(container => {
                container.querySelectorAll('.toggle-btn').forEach(btn => {
                    btn.addEventListener('click', function() {
                        container.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
                        this.classList.add('active');
                    });
                });
            });

            // Collapsible sections
            document.querySelectorAll('.collapsible').forEach(header => {
                header.addEventListener('click', function() {
                    const targetId = this.dataset.target;
                    const content = document.getElementById(targetId);
                    this.classList.toggle('collapsed');
                    content.classList.toggle('collapsed');
                });
            });

            // Contador de caracteres del chat
            const textMensaje = document.getElementById('textMensaje');
            const charCount = document.getElementById('charCount');

            textMensaje.addEventListener('input', function() {
                charCount.textContent = this.value.length;
            });

            // Funcion para mostrar toast centrado con blur
            function showToast(title, message, type = 'success') {
                const overlay = document.getElementById('toastOverlay');
                const toastIcon = document.getElementById('toastIcon');
                const toastTitle = document.getElementById('toastTitle');
                const toastMessage = document.getElementById('toastMessage');

                // Configurar icono segun tipo
                toastIcon.className = 'toast-icon';
                if (type === 'success') {
                    toastIcon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22,4 12,14.01 9,11.01"/></svg>';
                } else if (type === 'error') {
                    toastIcon.classList.add('toast-icon-error');
                    toastIcon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';
                } else if (type === 'warning') {
                    toastIcon.classList.add('toast-icon-warning');
                    toastIcon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
                } else if (type === 'info') {
                    toastIcon.classList.add('toast-icon-info');
                    toastIcon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';
                }

                toastTitle.textContent = title;
                toastMessage.textContent = message;
                overlay.classList.add('show');
            }

            // Cerrar toast
            document.getElementById('toastClose').addEventListener('click', function() {
                document.getElementById('toastOverlay').classList.remove('show');
            });

            // Cerrar toast al hacer clic en overlay
            document.getElementById('toastOverlay').addEventListener('click', function(e) {
                if (e.target === this) {
                    this.classList.remove('show');
                }
            });

            // Guardar config via API
            document.getElementById('btnGuardarConfig').addEventListener('click', function() {
                var btn = this;
                btn.disabled = true;
                var originalText = btn.textContent;
                btn.innerHTML = '<span class="btn-spinner"></span> Guardando...';
                var eMap = {};
                estadosData.filter(function(e) { return !e.est_calculado; }).forEach(function(e) { eMap[e.est_valor] = e.est_id; });
                var pVal = document.getElementById('selectPrioridad').value;
                var gBtn = document.querySelectorAll('.config-grid .toggle-buttons')[0];
                var gVal = gBtn ? (gBtn.querySelector('.toggle-btn.active') || {}).dataset : {};
                var body = { estado: eMap[selectEstado.value] || 1, prioridad: pVal.charAt(0).toUpperCase() + pVal.slice(1), garantia: gVal.value || 'no' };
                if (selectEstado.value === 'cerrado') body.motivo_cierre = document.getElementById('textMotivoCierre').value;
                if (selectEstado.value === 'desestimado') body.motivo_cierre = document.getElementById('textMotivoDesestimado') ? document.getElementById('textMotivoDesestimado').value : '';
                fetch('/api/admin/reclamos/' + reclamoId + '/config', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
                .then(function(r) { return r.json(); }).then(function(d) { if (d.ok) showToast('Configuracion Guardada', 'Los cambios se han guardado correctamente.', 'success'); else showToast('Error', d.error || 'Error', 'error'); })
                .catch(function() { showToast('Error', 'Error de conexion', 'error'); })
                .finally(function() { btn.disabled = false; btn.textContent = originalText; });
            });

            // Enviar mensaje via API
            document.getElementById('btnEnviarMensaje').addEventListener('click', function() {
                var btn = this;
                var msg = document.getElementById('textMensaje').value.trim();
                if (!msg) { showToast('Campo requerido', 'Escriba un mensaje', 'warning'); return; }
                btn.disabled = true;
                var originalText = btn.textContent;
                btn.innerHTML = '<span class="btn-spinner"></span> Enviando...';
                fetch('/api/reclamos/' + reclamoId + '/mensaje', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mensaje: msg, user: session.user }) })
                .then(function(r) { return r.json(); }).then(function(d) {
                    if (d.ok) { document.getElementById('textMensaje').value = ''; document.getElementById('charCount').textContent = '0'; showToast('Mensaje Enviado', 'Tu mensaje ha sido enviado correctamente.', 'success'); cargarDetalle(); }
                    else showToast('Error', d.error || 'Error', 'error');
                }).catch(function() { showToast('Error', 'Error de conexion', 'error'); })
                .finally(function() { btn.disabled = false; btn.textContent = originalText; });
            });

            // Derivar via API
            document.getElementById('btnDerivar').addEventListener('click', function() {
                var btn = this;
                var grupoId = document.getElementById('selectGrupoAdmin').value;
                if (!grupoId) return;
                btn.disabled = true;
                var originalText = btn.textContent;
                btn.innerHTML = '<span class="btn-spinner"></span> Guardando...';
                fetch('/api/admin/reclamos/' + reclamoId + '/derivar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ grupo_id: grupoId }) })
                .then(function(r) { return r.json(); }).then(function(d) {
                    if (d.ok) { var t = new Date(); document.querySelector('.derivar-date').textContent = 'Ultima fecha de derivacion: ' + t.getFullYear() + '/' + String(t.getMonth()+1).padStart(2,'0') + '/' + String(t.getDate()).padStart(2,'0'); showToast('Reclamo Derivado', 'El reclamo ha sido derivado correctamente.', 'success'); }
                    else showToast('Error', d.error || 'Error', 'error');
                }).catch(function() { showToast('Error', 'Error de conexion', 'error'); })
                .finally(function() { btn.disabled = false; btn.textContent = originalText; });
            });

            // ===== PROVEEDORES ASIGNADOS =====
            var selectRubroProv = document.getElementById('selectRubroProveedor');
            var selectEmpresaProv = document.getElementById('selectEmpresaProveedor');
            var tbodyProvAsig = document.getElementById('tbodyProveedoresAsignados');

            function cargarRubrosProveedor() {
                fetch('/api/admin/categorias').then(function(r) { return r.json(); }).then(function(data) {
                    selectRubroProv.innerHTML = '<option value="">Seleccione</option>';
                    if (data.ok && data.categorias) {
                        data.categorias.forEach(function(c) {
                            selectRubroProv.innerHTML += '<option value="' + c.prove_cat_id + '">' + c.prove_cat_nombre + '</option>';
                        });
                    }
                }).catch(function() { selectRubroProv.innerHTML = '<option value="">Error al cargar</option>'; });
            }
            cargarRubrosProveedor();

            selectRubroProv.addEventListener('change', function() {
                var catId = this.value;
                if (!catId) {
                    selectEmpresaProv.innerHTML = '<option value="">Debe seleccionar el paso anterior</option>';
                    return;
                }
                selectEmpresaProv.innerHTML = '<option value="">Cargando...</option>';
                fetch('/api/admin/proveedores?categoria=' + catId).then(function(r) { return r.json(); }).then(function(data) {
                    selectEmpresaProv.innerHTML = '<option value="">Seleccione empresa</option>';
                    if (data.ok && data.proveedores) {
                        data.proveedores.forEach(function(p) {
                            selectEmpresaProv.innerHTML += '<option value="' + p.prove_id + '">' + p.prove_nombre + '</option>';
                        });
                    }
                    if (selectEmpresaProv.options.length <= 1) {
                        selectEmpresaProv.innerHTML = '<option value="">No hay proveedores en esta categoria</option>';
                    }
                }).catch(function() { selectEmpresaProv.innerHTML = '<option value="">Error al cargar</option>'; });
            });

            function cargarProveedoresAsignados() {
                fetch('/api/reclamos/' + reclamoId + '/proveedores').then(function(r) { return r.json(); }).then(function(data) {
                    if (data.ok && data.boletas && data.boletas.length) {
                        tbodyProvAsig.innerHTML = '';
                        data.boletas.forEach(function(b) {
                            var tr = document.createElement('tr');
                            tr.innerHTML = '<td>-</td>' +
                                '<td>' + (b.prove_cat_nombre || '-') + '</td>' +
                                '<td>' + (b.prove_nombre || '-') + '</td>' +
                                '<td>' + (b.bol_pro_date_in || '-') + '</td>' +
                                '<td>' + (b.bol_pro_date_out || '-') + '</td>' +
                                '<td>' + (b.bol_pro_factura || '-') + '</td>' +
                                '<td>-</td>' +
                                '<td><button class="btn btn-sm btn-danger btn-eliminar-boleta" data-id="' + b.bol_pro_id + '">X</button></td>';
                            tbodyProvAsig.appendChild(tr);
                        });
                        tbodyProvAsig.querySelectorAll('.btn-eliminar-boleta').forEach(function(btn) {
                            btn.addEventListener('click', function() {
                                var bolId = this.dataset.id;
                                if (confirm('¿Eliminar esta asignacion?')) {
                                    fetch('/api/boleta-proveedor/' + bolId, { method: 'DELETE' })
                                    .then(function(r) { return r.json(); })
                                    .then(function(d) {
                                        if (d.ok) { cargarProveedoresAsignados(); showToast('Eliminado', 'Proveedor desasignado', 'success'); }
                                        else { showToast('Error', d.error || 'Error', 'error'); }
                                    }).catch(function() { showToast('Error', 'Error de conexion', 'error'); });
                                }
                            });
                        });
                    } else {
                        tbodyProvAsig.innerHTML = '<tr><td colspan="8" class="text-center text-muted">No hay proveedores asignados</td></tr>';
                    }
                }).catch(function() { tbodyProvAsig.innerHTML = '<tr><td colspan="8" class="text-center text-muted">Error al cargar</td></tr>'; });
            }
            cargarProveedoresAsignados();

            document.getElementById('btnAsignarProveedor').addEventListener('click', function() {
                var rubro = selectRubroProv.value;
                var empresa = selectEmpresaProv.value;
                var fechaIn = document.getElementById('inputFechaAsignado').value;
                var fechaFin = document.getElementById('inputFechaFin').value;
                var factura = document.getElementById('inputNroFactura').value.trim();

                if (!rubro) { showToast('Campo requerido', 'Debe seleccionar un rubro', 'warning'); return; }
                if (!empresa) { showToast('Campo requerido', 'Debe seleccionar una empresa', 'warning'); return; }

                fetch('/api/reclamos/' + reclamoId + '/proveedores', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ rubro: rubro, empresa: empresa, fecha_inicio: fechaIn || null, fecha_fin: fechaFin || null, factura: factura })
                }).then(function(r) { return r.json(); }).then(function(data) {
                    if (data.ok) {
                        showToast('Proveedor asignado', 'El proveedor fue asignado al reclamo', 'success');
                        cargarProveedoresAsignados();
                        selectRubroProv.value = '';
                        selectEmpresaProv.innerHTML = '<option value="">Debe seleccionar el paso anterior</option>';
                        document.getElementById('inputFechaAsignado').value = '';
                        document.getElementById('inputFechaFin').value = '';
                        document.getElementById('inputNroFactura').value = '';
                    } else { showToast('Error', data.error || 'Error al asignar', 'error'); }
                }).catch(function() { showToast('Error', 'Error de conexion', 'error'); });
            });

            // ===== INFORME Y EVIDENCIAS (UNIFICADO) =====
            const evidenciaFileInput = document.getElementById('evidenciaFileInput');
            const evidenciaFileBtn = document.getElementById('evidenciaFileBtn');
            const evidenciaFileBtnText = document.getElementById('evidenciaFileBtnText');
            const evidenciaFileName = document.getElementById('evidenciaFileName');
            const inputTipoTrabajo = document.getElementById('inputTipoTrabajo');
            const inputDescripcionTrabajo = document.getElementById('inputDescripcionTrabajo');
            const btnAgregarEvidencia = document.getElementById('btnAgregarEvidencia');
            const evidenciasList = document.getElementById('evidenciasList');

            let selectedFile = null;
            let evidencias = [];
            const MAX_FOTOS = 4;
            const MAX_DOCS = 4;

            // Cargar evidencias desde BD
            function cargarEvidencias() {
                fetch('/api/reclamos/' + reclamoId + '/archivos').then(function(r) { return r.json(); }).then(function(data) {
                    if (data.ok && data.archivos) {
                        evidencias = data.archivos.map(function(a) {
                            var esTipo = a.arch_tipo === 'foto' ? 'foto' : 'doc';
                            var fecha = '';
                            if (a.arch_fecha) { fecha = a.arch_fecha; if (a.arch_hora) fecha += ' ' + a.arch_hora; }
                            return {
                                id: a.arch_id,
                                tipo: esTipo,
                                descripcion: a.arch_trabajo || '',
                                subtitulo: a.arch_descripcion || '',
                                archivo: a.arch_nombre || '',
                                preview: esTipo === 'foto' && a.arch_url ? '/uploads/' + a.arch_url : null,
                                fecha: fecha,
                                usuario: a.arch_usuario || ''
                            };
                        });
                    } else {
                        evidencias = [];
                    }
                    renderEvidencias();
                }).catch(function() { evidencias = []; renderEvidencias(); });
            }

            // Contar evidencias por tipo
            function contarEvidencias() {
                const fotos = evidencias.filter(e => e.tipo === 'foto').length;
                const docs = evidencias.filter(e => e.tipo === 'doc').length;
                return { fotos, docs };
            }

            // Seleccionar archivo
            evidenciaFileInput.addEventListener('change', function(e) {
                if (this.files && this.files[0]) {
                    selectedFile = this.files[0];
                    evidenciaFileName.textContent = selectedFile.name;
                    evidenciaFileBtnText.textContent = 'Cambiar archivo';
                } else {
                    selectedFile = null;
                    evidenciaFileName.textContent = '';
                    evidenciaFileBtnText.textContent = 'Seleccionar archivo';
                }
            });

            // Agregar evidencia
            btnAgregarEvidencia.addEventListener('click', function() {
                const tipoTrabajo = inputTipoTrabajo.value.trim();
                const descripcionTrabajo = inputDescripcionTrabajo.value.trim();

                if (!selectedFile) {
                    showToast('Archivo requerido', 'Debe seleccionar un archivo para agregar', 'warning');
                    return;
                }

                if (!tipoTrabajo) {
                    showToast('Tipo de trabajo requerido', 'Debe ingresar el tipo de trabajo antes de agregar evidencia', 'warning');
                    return;
                }

                // Validar tipo y tamano
                const maxSize = 20 * 1024 * 1024; // 20MB
                const isImage = selectedFile.type.startsWith('image/');
                const allowedDocs = ['.pdf', '.doc', '.docx', '.xls', '.xlsx'];
                const ext = '.' + selectedFile.name.split('.').pop().toLowerCase();

                if (!isImage && !allowedDocs.includes(ext)) {
                    showToast('Formato no permitido', 'Use imagenes o documentos (PDF, DOC, DOCX, XLS, XLSX)', 'error');
                    return;
                }

                if (selectedFile.size > maxSize) {
                    showToast('Archivo muy grande', 'El archivo no debe superar 20MB', 'error');
                    return;
                }

                // Validar limite de fotos y documentos
                const contador = contarEvidencias();
                if (isImage && contador.fotos >= MAX_FOTOS) {
                    showToast('Limite de fotos', `Ya tiene ${MAX_FOTOS} fotos. Elimine alguna para agregar mas.`, 'warning');
                    return;
                }
                if (!isImage && contador.docs >= MAX_DOCS) {
                    showToast('Limite de documentos', `Ya tiene ${MAX_DOCS} documentos. Elimine alguno para agregar mas.`, 'warning');
                    return;
                }

                // Subir archivo al servidor
                var formData = new FormData();
                formData.append('archivo', selectedFile);
                formData.append('tipo_trabajo', tipoTrabajo);
                formData.append('descripcion', descripcionTrabajo);
                formData.append('usuario', session.user || 'Super Admin');

                btnAgregarEvidencia.disabled = true;
                fetch('/api/reclamos/' + reclamoId + '/archivos', { method: 'POST', body: formData })
                .then(function(r) { return r.json(); })
                .then(function(data) {
                    btnAgregarEvidencia.disabled = false;
                    if (data.ok) {
                        resetEvidenciaForm();
                        cargarEvidencias();
                        showToast('Evidencia agregada', 'La evidencia se agrego correctamente', 'success');
                    } else {
                        showToast('Error', data.error || 'Error al subir archivo', 'error');
                    }
                })
                .catch(function() {
                    btnAgregarEvidencia.disabled = false;
                    showToast('Error', 'Error de conexion al subir archivo', 'error');
                });
            });

            // Resetear formulario de evidencia
            function resetEvidenciaForm() {
                selectedFile = null;
                evidenciaFileInput.value = '';
                evidenciaFileName.textContent = '';
                evidenciaFileBtnText.textContent = 'Seleccionar archivo';
            }

            // Renderizar lista de evidencias
            function renderEvidencias() {
                evidenciasList.innerHTML = '';

                if (evidencias.length === 0) {
                    evidenciasList.innerHTML = '<div class="evidencia-empty">No hay evidencias agregadas</div>';
                    return;
                }

                evidencias.forEach((ev, index) => {
                    const item = document.createElement('div');
                    item.className = 'evidencia-item';
                    item.dataset.id = ev.id;

                    const thumbHtml = ev.tipo === 'foto' && ev.preview
                        ? `<img src="${ev.preview}" alt="Foto">`
                        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
                            <polyline points="14,2 14,8 20,8"/>
                           </svg>`;

                    const thumbClass = ev.tipo === 'foto' ? 'evidencia-thumb' : 'evidencia-thumb doc-thumb';
                    const typeBadge = ev.tipo === 'foto' ? 'foto' : getDocExtension(ev.archivo);

                    item.innerHTML = `
                        <div class="${thumbClass}">
                            ${thumbHtml}
                        </div>
                        <div class="evidencia-info">
                            <div class="evidencia-titulo">${ev.descripcion}</div>
                            ${ev.subtitulo ? `<div class="evidencia-subtitulo">${ev.subtitulo}</div>` : ''}
                            <div class="evidencia-meta">
                                <span class="evidencia-type-badge ${ev.tipo}">${typeBadge.toUpperCase()}</span>
                                <span class="evidencia-meta-item">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <circle cx="12" cy="12" r="10"/>
                                        <polyline points="12,6 12,12 16,14"/>
                                    </svg>
                                    ${ev.fecha}
                                </span>
                                <span class="evidencia-meta-item">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/>
                                        <circle cx="12" cy="7" r="4"/>
                                    </svg>
                                    ${ev.usuario}
                                </span>
                            </div>
                        </div>
                        <div class="evidencia-actions">
                            <button class="btn-icon btn-edit" title="${ev.tipo === 'foto' ? 'Ver' : 'Descargar'}">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    ${ev.tipo === 'foto'
                                        ? '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>'
                                        : '<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7,10 12,15 17,10"/><line x1="12" y1="15" x2="12" y2="3"/>'}
                                </svg>
                            </button>
                            <button class="btn-icon btn-delete" title="Eliminar" data-index="${index}">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <polyline points="3,6 5,6 21,6"/>
                                    <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/>
                                </svg>
                            </button>
                        </div>
                    `;
                    evidenciasList.appendChild(item);
                });

                // Event listeners para eliminar
                document.querySelectorAll('.evidencia-item .btn-delete').forEach(btn => {
                    btn.addEventListener('click', function() {
                        const index = parseInt(this.dataset.index);
                        eliminarEvidencia(index);
                    });
                });

                document.querySelectorAll('.evidencia-item .btn-edit').forEach((btn, index) => {
                    btn.addEventListener('click', function() {
                        const ev = evidencias[index];
                        if (ev.tipo === 'foto' && ev.preview) {
                            openEvidenciaLightbox(ev);
                        } else if (ev.preview || ev.archivo) {
                            fetch('/api/reclamos/' + reclamoId + '/archivos').then(function(r) { return r.json(); }).then(function(data) {
                                if (data.ok && data.archivos) {
                                    var arch = data.archivos.find(function(a) { return a.arch_id === ev.id; });
                                    if (arch && arch.arch_url) window.open('/uploads/' + arch.arch_url, '_blank');
                                }
                            });
                        }
                    });
                });
            }

            // Obtener extension del documento
            function getDocExtension(filename) {
                const ext = filename.split('.').pop().toLowerCase();
                return ext || 'doc';
            }

            function eliminarEvidencia(index) {
                const ev = evidencias[index];
                if (confirm('¿Eliminar la evidencia "' + ev.descripcion + '"?')) {
                    fetch('/api/archivos/' + ev.id, { method: 'DELETE' })
                    .then(function(r) { return r.json(); })
                    .then(function(data) {
                        if (data.ok) {
                            cargarEvidencias();
                            showToast('Evidencia eliminada', 'La evidencia se elimino correctamente', 'success');
                        } else {
                            showToast('Error', data.error || 'Error al eliminar', 'error');
                        }
                    })
                    .catch(function() { showToast('Error', 'Error de conexion', 'error'); });
                }
            }

            // Lightbox para evidencias tipo foto
            function openEvidenciaLightbox(ev) {
                const lightboxOverlay = document.getElementById('lightboxOverlay');
                const lightboxImage = document.getElementById('lightboxImage');
                lightboxImage.src = ev.preview;
                lightboxOverlay.classList.add('show');
                document.body.style.overflow = 'hidden';
            }

            cargarEvidencias();

            // ===== UTILIDADES =====
            function formatFileSize(bytes) {
                if (bytes === 0) return '0 Bytes';
                const k = 1024;
                const sizes = ['Bytes', 'KB', 'MB', 'GB'];
                const i = Math.floor(Math.log(bytes) / Math.log(k));
                return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
            }

            // ===== LIGHTBOX GALLERY =====
            const lightboxOverlay = document.getElementById('lightboxOverlay');
            const lightboxImage = document.getElementById('lightboxImage');
            const lightboxClose = document.getElementById('lightboxClose');
            const lightboxPrev = document.getElementById('lightboxPrev');
            const lightboxNext = document.getElementById('lightboxNext');
            const lightboxCurrent = document.getElementById('lightboxCurrent');
            const lightboxTotal = document.getElementById('lightboxTotal');
            const lightboxThumbnails = document.getElementById('lightboxThumbnails');
            const lightboxDownload = document.getElementById('lightboxDownload');

            let currentPhotoIndex = 0;
            let photos = [];

            // Recopilar fotos del grid de usuario
            function collectPhotos() {
                photos = [];
                document.querySelectorAll('#userPhotosGrid .photo-item.clickable img').forEach((img, index) => {
                    photos.push({
                        src: img.src.replace('w=400', 'w=1200'), // Version grande
                        thumb: img.src,
                        alt: img.alt
                    });
                });
                return photos;
            }

            // Abrir lightbox
            function openLightbox(index) {
                collectPhotos();
                if (photos.length === 0) return;

                currentPhotoIndex = index;
                updateLightbox();
                lightboxOverlay.classList.add('show');
                document.body.style.overflow = 'hidden';
            }

            // Cerrar lightbox
            function closeLightbox() {
                lightboxOverlay.classList.remove('show');
                document.body.style.overflow = '';
            }

            // Actualizar lightbox
            function updateLightbox() {
                if (photos.length === 0) return;

                const photo = photos[currentPhotoIndex];
                lightboxImage.src = photo.src;
                lightboxImage.alt = photo.alt;
                lightboxCurrent.textContent = currentPhotoIndex + 1;
                lightboxTotal.textContent = photos.length;

                // Actualizar navegacion
                lightboxPrev.disabled = currentPhotoIndex === 0;
                lightboxNext.disabled = currentPhotoIndex === photos.length - 1;

                // Generar thumbnails
                lightboxThumbnails.innerHTML = '';
                photos.forEach((p, i) => {
                    const thumb = document.createElement('div');
                    thumb.className = 'lightbox-thumb' + (i === currentPhotoIndex ? ' active' : '');
                    thumb.innerHTML = `<img src="${p.thumb}" alt="${p.alt}">`;
                    thumb.addEventListener('click', () => {
                        currentPhotoIndex = i;
                        updateLightbox();
                    });
                    lightboxThumbnails.appendChild(thumb);
                });
            }

            // Navegar
            function prevPhoto() {
                if (currentPhotoIndex > 0) {
                    currentPhotoIndex--;
                    updateLightbox();
                }
            }

            function nextPhoto() {
                if (currentPhotoIndex < photos.length - 1) {
                    currentPhotoIndex++;
                    updateLightbox();
                }
            }

            // Event listeners para fotos clickables
            document.querySelectorAll('#userPhotosGrid .photo-item.clickable').forEach((item, index) => {
                item.addEventListener('click', () => openLightbox(index));
            });

            // Cerrar lightbox
            lightboxClose.addEventListener('click', closeLightbox);
            lightboxOverlay.addEventListener('click', (e) => {
                if (e.target === lightboxOverlay) closeLightbox();
            });

            // Navegacion
            lightboxPrev.addEventListener('click', prevPhoto);
            lightboxNext.addEventListener('click', nextPhoto);

            // Teclado
            document.addEventListener('keydown', (e) => {
                if (!lightboxOverlay.classList.contains('show')) return;
                if (e.key === 'Escape') closeLightbox();
                if (e.key === 'ArrowLeft') prevPhoto();
                if (e.key === 'ArrowRight') nextPhoto();
            });

            // Descargar imagen
            lightboxDownload.addEventListener('click', () => {
                if (photos.length === 0) return;
                const photo = photos[currentPhotoIndex];
                const link = document.createElement('a');
                link.href = photo.src;
                link.download = `foto-reclamo-${currentPhotoIndex + 1}.jpg`;
                link.target = '_blank';
                link.click();
            });

            // Zoom en imagen (toggle)
            lightboxImage.addEventListener('click', function() {
                this.classList.toggle('zoomed');
            });
        });
