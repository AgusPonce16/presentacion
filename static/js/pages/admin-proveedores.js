document.addEventListener('DOMContentLoaded', function() {
            // Session
            var session = JSON.parse(localStorage.getItem('pilay_session') || '{}');
            if (!session.logged || session.rol !== 'admin') { window.location.href = '/post'; return; }
            document.querySelector('.user-name').textContent = session.nombre || 'Administrador';

            var modalEditarCat = document.getElementById('modalEditarCategoria');
            var modalEliminarCat = document.getElementById('modalEliminarCategoria');
            var modalEditarProv = document.getElementById('modalEditarProveedor');
            var toastOverlay = document.getElementById('toastOverlay');
            var tbodyCat = document.getElementById('tbodyCategorias');
            var tbodyProv = document.getElementById('tbodyProveedores');

            // Toggle categorias colapsable
            var bodyCategorias = document.getElementById('bodyCategorias');
            var toggleArrow = document.getElementById('toggleCategoriasArrow');
            document.getElementById('toggleCategorias').addEventListener('click', function() {
                var visible = bodyCategorias.style.display !== 'none';
                bodyCategorias.style.display = visible ? 'none' : 'block';
                toggleArrow.style.transform = visible ? '' : 'rotate(180deg)';
            });
            var currentCatId = null;
            var currentProvId = null;

            function showToast(title, message, type) {
                type = type || 'success';
                var toastIcon = document.getElementById('toastIcon');
                var icons = {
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
            document.getElementById('toastClose').addEventListener('click', function() { toastOverlay.classList.remove('show'); });
            toastOverlay.addEventListener('click', function(e) { if (e.target === toastOverlay) toastOverlay.classList.remove('show'); });

            // ============================
            // CATEGORIAS
            // ============================
            function cargarCategorias() {
                fetch('/api/admin/categorias').then(function(r) { return r.json(); }).then(function(data) {
                    if (data.ok && data.categorias) {
                        renderCategorias(data.categorias);
                        // Actualizar selects de proveedores
                        var opts = '<option value="">Seleccione categoria</option>';
                        var editOpts = '';
                        data.categorias.forEach(function(c) {
                            if (!c.prove_cat_nombre) return;
                            opts += '<option value="' + c.prove_cat_id + '">' + c.prove_cat_nombre + '</option>';
                            editOpts += '<option value="' + c.prove_cat_id + '">' + c.prove_cat_nombre + '</option>';
                        });
                        document.getElementById('selectCategoriaProveedor').innerHTML = opts;
                        document.getElementById('editProvCategoria').innerHTML = editOpts;
                    }
                }).catch(function() { showToast('Error', 'Error al cargar categorias', 'error'); });
            }

            function renderCategorias(categorias) {
                if (!categorias || !categorias.length) {
                    tbodyCat.innerHTML = '<tr><td colspan="3" class="text-center text-muted">No hay categorias cargadas</td></tr>';
                    return;
                }
                tbodyCat.innerHTML = categorias.map(function(c) {
                    return '<tr>' +
                        '<td>' + c.prove_cat_id + '</td>' +
                        '<td>' + (c.prove_cat_nombre || '<em class="text-muted">Sin nombre</em>') + '</td>' +
                        '<td class="td-actions">' +
                            '<button class="btn-icon btn-edit-cat" title="Editar" data-id="' + c.prove_cat_id + '" data-nombre="' + (c.prove_cat_nombre || '') + '">' +
                                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>' +
                            '</button>' +
                            '<button class="btn-icon btn-delete-cat" title="Eliminar" data-id="' + c.prove_cat_id + '" data-nombre="' + (c.prove_cat_nombre || '') + '">' +
                                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3,6 5,6 21,6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>' +
                            '</button>' +
                        '</td></tr>';
                }).join('');

                // Bind edit cat
                tbodyCat.querySelectorAll('.btn-edit-cat').forEach(function(btn) {
                    btn.addEventListener('click', function() {
                        currentCatId = this.dataset.id;
                        document.getElementById('editCatNombre').value = this.dataset.nombre;
                        modalEditarCat.classList.add('show');
                    });
                });
                // Bind delete cat
                tbodyCat.querySelectorAll('.btn-delete-cat').forEach(function(btn) {
                    btn.addEventListener('click', function() {
                        currentCatId = this.dataset.id;
                        document.getElementById('categoriaEliminar').textContent = this.dataset.nombre;
                        modalEliminarCat.classList.add('show');
                    });
                });
            }

            // Agregar categoria
            document.getElementById('btnAgregarCategoria').addEventListener('click', function() {
                var nombre = document.getElementById('inputNuevaCategoria').value.trim();
                if (!nombre) { showToast('Campo requerido', 'Ingrese el nombre de la categoria', 'warning'); return; }
                fetch('/api/admin/categorias', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ nombre: nombre })
                }).then(function(r) { return r.json(); }).then(function(data) {
                    if (data.ok) { showToast('Categoria Agregada', 'La categoria "' + nombre + '" se agrego correctamente', 'success'); document.getElementById('inputNuevaCategoria').value = ''; cargarCategorias(); }
                    else { showToast('Error', data.error || 'Error al agregar', 'error'); }
                }).catch(function() { showToast('Error', 'Error de conexion', 'error'); });
            });

            // Guardar edicion categoria
            document.getElementById('btnGuardarEditarCat').addEventListener('click', function() {
                if (!currentCatId) return;
                var nombre = document.getElementById('editCatNombre').value.trim();
                if (!nombre) { showToast('Campo requerido', 'Ingrese el nombre', 'warning'); return; }
                fetch('/api/admin/categorias/' + currentCatId, {
                    method: 'PUT', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ nombre: nombre })
                }).then(function(r) { return r.json(); }).then(function(data) {
                    modalEditarCat.classList.remove('show');
                    if (data.ok) { showToast('Categoria Actualizada', 'La categoria se actualizo correctamente', 'success'); cargarCategorias(); }
                    else { showToast('Error', data.error || 'Error al actualizar', 'error'); }
                }).catch(function() { modalEditarCat.classList.remove('show'); showToast('Error', 'Error de conexion', 'error'); });
            });

            // Confirmar eliminar categoria
            document.getElementById('btnConfirmarEliminarCat').addEventListener('click', function() {
                if (!currentCatId) return;
                fetch('/api/admin/categorias/' + currentCatId, {
                    method: 'DELETE'
                }).then(function(r) { return r.json(); }).then(function(data) {
                    modalEliminarCat.classList.remove('show');
                    if (data.ok) { showToast('Categoria Eliminada', 'La categoria fue eliminada correctamente', 'success'); cargarCategorias(); }
                    else { showToast('Error', data.error || 'Error al eliminar', 'error'); }
                }).catch(function() { modalEliminarCat.classList.remove('show'); showToast('Error', 'Error de conexion', 'error'); });
            });

            // Cerrar modales categoria
            document.getElementById('btnCancelarEditarCat').addEventListener('click', function() { modalEditarCat.classList.remove('show'); });
            document.getElementById('btnCancelarEliminarCat').addEventListener('click', function() { modalEliminarCat.classList.remove('show'); });
            modalEditarCat.addEventListener('click', function(e) { if (e.target === modalEditarCat) modalEditarCat.classList.remove('show'); });
            modalEliminarCat.addEventListener('click', function(e) { if (e.target === modalEliminarCat) modalEliminarCat.classList.remove('show'); });

            // ============================
            // PROVEEDORES
            // ============================
            function cargarProveedores() {
                fetch('/api/admin/proveedores').then(function(r) { return r.json(); }).then(function(data) {
                    if (!data.ok) { showToast('Error', data.error || 'Error al cargar proveedores', 'error'); return; }
                    renderProveedores(data.proveedores || []);
                }).catch(function() { showToast('Error', 'Error de conexion', 'error'); });
            }

            function renderProveedores(proveedores) {
                if (!proveedores || !proveedores.length) {
                    tbodyProv.innerHTML = '<tr><td colspan="7" class="text-center text-muted">No hay proveedores cargados</td></tr>';
                    return;
                }
                tbodyProv.innerHTML = proveedores.map(function(p) {
                    return '<tr>' +
                        '<td>' + (p.prove_cat_nombre || '-') + '</td>' +
                        '<td>' + (p.prove_nombre || '-') + '</td>' +
                        '<td>' + (p.prove_direccion || '<span class="text-muted"><em>VACIO</em></span>') + '</td>' +
                        '<td>' + (p.prove_localidad || '-') + '</td>' +
                        '<td>' + (p.prove_tel || '-') + '</td>' +
                        '<td>' + (p.prove_mail ? '<a href="mailto:' + p.prove_mail + '">' + p.prove_mail + '</a>' : '-') + '</td>' +
                        '<td class="td-actions">' +
                            '<button class="btn-icon btn-edit-prov" title="Editar" data-id="' + p.prove_id + '" data-cat="' + (p.prove_cat_id || '') + '" data-nombre="' + (p.prove_nombre || '') + '" data-dir="' + (p.prove_direccion || '') + '" data-loc="' + (p.prove_localidad || '') + '" data-tel="' + (p.prove_tel || '') + '" data-email="' + (p.prove_mail || '') + '">' +
                                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>' +
                            '</button>' +
                        '</td></tr>';
                }).join('');

                // Bind edit prov
                tbodyProv.querySelectorAll('.btn-edit-prov').forEach(function(btn) {
                    btn.addEventListener('click', function() {
                        currentProvId = this.dataset.id;
                        document.getElementById('editProvCategoria').value = this.dataset.cat;
                        document.getElementById('editProvNombre').value = this.dataset.nombre;
                        document.getElementById('editProvDireccion').value = this.dataset.dir;
                        document.getElementById('editProvLocalidad').value = this.dataset.loc;
                        document.getElementById('editProvTelefono').value = this.dataset.tel;
                        document.getElementById('editProvEmail').value = this.dataset.email;
                        modalEditarProv.classList.add('show');
                    });
                });

            }

            // Guardar nuevo proveedor
            document.getElementById('btnGuardarProveedor').addEventListener('click', function() {
                var categoria = document.getElementById('selectCategoriaProveedor').value;
                var nombre = document.getElementById('inputNombreEmpresa').value.trim();
                if (!nombre) { showToast('Campo requerido', 'Ingrese el nombre de la empresa', 'warning'); return; }
                if (!categoria) { showToast('Campo requerido', 'Seleccione una categoria', 'warning'); return; }
                fetch('/api/admin/proveedores', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        categoria: categoria, nombre: nombre,
                        direccion: document.getElementById('inputDireccion').value.trim(),
                        localidad: document.getElementById('inputLocalidad').value.trim(),
                        telefono: document.getElementById('inputTelefono').value.trim(),
                        email: document.getElementById('inputEmail').value.trim()
                    })
                }).then(function(r) { return r.json(); }).then(function(data) {
                    if (data.ok) {
                        showToast('Proveedor Guardado', 'El proveedor "' + nombre + '" se guardo correctamente', 'success');
                        document.getElementById('inputNombreEmpresa').value = '';
                        document.getElementById('inputDireccion').value = '';
                        document.getElementById('inputLocalidad').value = '';
                        document.getElementById('inputTelefono').value = '';
                        document.getElementById('inputEmail').value = '';
                        cargarProveedores();
                    } else { showToast('Error', data.error || 'Error al guardar', 'error'); }
                }).catch(function() { showToast('Error', 'Error de conexion', 'error'); });
            });

            // Guardar edicion proveedor
            document.getElementById('btnGuardarEditarProv').addEventListener('click', function() {
                if (!currentProvId) return;
                fetch('/api/admin/proveedores/' + currentProvId, {
                    method: 'PUT', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        categoria: document.getElementById('editProvCategoria').value,
                        nombre: document.getElementById('editProvNombre').value.trim(),
                        direccion: document.getElementById('editProvDireccion').value.trim(),
                        localidad: document.getElementById('editProvLocalidad').value.trim(),
                        telefono: document.getElementById('editProvTelefono').value.trim(),
                        email: document.getElementById('editProvEmail').value.trim()
                    })
                }).then(function(r) { return r.json(); }).then(function(data) {
                    modalEditarProv.classList.remove('show');
                    if (data.ok) { showToast('Proveedor Actualizado', 'Los datos se actualizaron correctamente', 'success'); cargarProveedores(); }
                    else { showToast('Error', data.error || 'Error al actualizar', 'error'); }
                }).catch(function() { modalEditarProv.classList.remove('show'); showToast('Error', 'Error de conexion', 'error'); });
            });

            // Cerrar modales proveedor
            document.getElementById('btnCancelarEditarProv').addEventListener('click', function() { modalEditarProv.classList.remove('show'); });
            modalEditarProv.addEventListener('click', function(e) { if (e.target === modalEditarProv) modalEditarProv.classList.remove('show'); });

            // Logout
            document.getElementById('btnLogout').addEventListener('click', function(e) { e.preventDefault(); localStorage.removeItem('pilay_session'); window.location.href = '/post'; });

            // Carga inicial
            cargarCategorias();
            cargarProveedores();
        });
