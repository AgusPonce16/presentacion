// Estado global
        let state = {
            selectedLugar: null,
            selectedRubro: null,
            selectedSector: null,
            selectedItem: null,
            editMode: null, // 'add', 'edit', 'add-multiple'
            editTarget: null // 'lugar', 'rubro', 'sector', 'item'
        };

        // Verificar sesión
        const session = JSON.parse(localStorage.getItem('pilay_session') || '{}');
        if (!session.logged || session.rol !== 'superadmin') {
            window.location.href = '/post';
        }
        document.querySelector('.user-name').textContent = session.nombre || 'Super Administrador';

        // Cargar lugares al iniciar
        document.addEventListener('DOMContentLoaded', function() {
            loadLugares();
        });

        // ========== CARGAR DATOS ==========
        function loadLugares() {
            fetch('/api/catalogos/lugares')
                .then(res => res.json())
                .then(data => {
                    const list = document.getElementById('lugarList');
                    if (data.ok && data.lugares && data.lugares.length > 0) {
                        list.innerHTML = data.lugares.map(l =>
                            `<div class="catalogo-item" data-id="${l.lugar_id}" onclick="selectLugar(${l.lugar_id}, '${escapeHtml(l.lugar_nombre)}')">${escapeHtml(l.lugar_nombre)}</div>`
                        ).join('');
                    } else {
                        list.innerHTML = '<div class="catalogo-empty">No hay lugares</div>';
                    }
                })
                .catch(() => {
                    document.getElementById('lugarList').innerHTML = '<div class="catalogo-empty">Error al cargar</div>';
                });
        }

        function loadRubros(lugarId) {
            fetch(`/api/catalogos/rubros/${lugarId}`)
                .then(res => res.json())
                .then(data => {
                    const list = document.getElementById('rubroList');
                    if (data.ok && data.rubros && data.rubros.length > 0) {
                        list.innerHTML = data.rubros.map(r =>
                            `<div class="catalogo-item" data-id="${r.rubro_id}" onclick="selectRubro(${r.rubro_id}, '${escapeHtml(r.rubro_nombre)}')">${escapeHtml(r.rubro_nombre)}</div>`
                        ).join('');
                    } else {
                        list.innerHTML = '<div class="catalogo-empty">No hay rubros</div>';
                    }
                })
                .catch(() => {
                    document.getElementById('rubroList').innerHTML = '<div class="catalogo-empty">Error al cargar</div>';
                });
        }

        function loadSectores(lugarId, rubroId) {
            fetch(`/api/catalogos/sectores/${lugarId}/${rubroId}`)
                .then(res => res.json())
                .then(data => {
                    const list = document.getElementById('sectorList');
                    if (data.ok && data.sectores && data.sectores.length > 0) {
                        list.innerHTML = data.sectores.map(s =>
                            `<div class="catalogo-item" data-id="${s.sector_id}" onclick="selectSector(${s.sector_id}, '${escapeHtml(s.sector_nombre)}')">${escapeHtml(s.sector_nombre)}</div>`
                        ).join('');
                    } else {
                        list.innerHTML = '<div class="catalogo-empty">No hay sectores</div>';
                    }
                })
                .catch(() => {
                    document.getElementById('sectorList').innerHTML = '<div class="catalogo-empty">Error al cargar</div>';
                });
        }

        function loadItems(lugarId, rubroId, sectorId) {
            fetch(`/api/catalogos/items/${lugarId}/${rubroId}/${sectorId}`)
                .then(res => res.json())
                .then(data => {
                    const list = document.getElementById('itemList');
                    if (data.ok && data.items && data.items.length > 0) {
                        list.innerHTML = data.items.map(i =>
                            `<div class="catalogo-item" data-id="${i.item_id}" onclick="selectItem(${i.item_id}, '${escapeHtml(i.item_nombre)}')">${escapeHtml(i.item_nombre)}</div>`
                        ).join('');
                    } else {
                        list.innerHTML = '<div class="catalogo-empty">No hay items</div>';
                    }
                })
                .catch(() => {
                    document.getElementById('itemList').innerHTML = '<div class="catalogo-empty">Error al cargar</div>';
                });
        }

        // ========== SELECCIÓN ==========
        function selectLugar(id, nombre) {
            // Deseleccionar anterior
            document.querySelectorAll('#lugarList .catalogo-item').forEach(el => el.classList.remove('selected'));
            // Seleccionar nuevo
            document.querySelector(`#lugarList .catalogo-item[data-id="${id}"]`).classList.add('selected');

            state.selectedLugar = { id, nombre };
            state.selectedRubro = null;
            state.selectedSector = null;
            state.selectedItem = null;

            // Habilitar botones de lugar
            document.getElementById('editLugarBtn').disabled = false;

            // Habilitar botón agregar rubro
            document.getElementById('addRubroBtn').disabled = false;
            document.getElementById('associateRubroBtn').disabled = false;
            document.getElementById('editRubroBtn').disabled = true;

            // Deshabilitar sector e item
            document.getElementById('addSectorBtn').disabled = true;
            document.getElementById('associateSectorBtn').disabled = true;
            document.getElementById('addSectorMultipleBtn').disabled = true;
            document.getElementById('editSectorBtn').disabled = true;
            document.getElementById('addItemBtn').disabled = true;
            document.getElementById('associateItemBtn').disabled = true;
            document.getElementById('addItemMultipleBtn').disabled = true;
            document.getElementById('editItemBtn').disabled = true;

            // Cargar rubros
            loadRubros(id);
            document.getElementById('sectorList').innerHTML = '<div class="catalogo-empty">Seleccione un rubro</div>';
            document.getElementById('itemList').innerHTML = '<div class="catalogo-empty">Seleccione un sector</div>';
        }

        function selectRubro(id, nombre) {
            document.querySelectorAll('#rubroList .catalogo-item').forEach(el => el.classList.remove('selected'));
            document.querySelector(`#rubroList .catalogo-item[data-id="${id}"]`).classList.add('selected');

            state.selectedRubro = { id, nombre };
            state.selectedSector = null;
            state.selectedItem = null;

            document.getElementById('editRubroBtn').disabled = false;
            document.getElementById('addSectorBtn').disabled = false;
            document.getElementById('associateSectorBtn').disabled = false;
            document.getElementById('addSectorMultipleBtn').disabled = false;
            document.getElementById('editSectorBtn').disabled = true;
            document.getElementById('addItemBtn').disabled = true;
            document.getElementById('associateItemBtn').disabled = true;
            document.getElementById('addItemMultipleBtn').disabled = true;
            document.getElementById('editItemBtn').disabled = true;

            loadSectores(state.selectedLugar.id, id);
            document.getElementById('itemList').innerHTML = '<div class="catalogo-empty">Seleccione un sector</div>';
        }

        function selectSector(id, nombre) {
            document.querySelectorAll('#sectorList .catalogo-item').forEach(el => el.classList.remove('selected'));
            document.querySelector(`#sectorList .catalogo-item[data-id="${id}"]`).classList.add('selected');

            state.selectedSector = { id, nombre };
            state.selectedItem = null;

            document.getElementById('editSectorBtn').disabled = false;
            document.getElementById('addItemBtn').disabled = false;
            document.getElementById('associateItemBtn').disabled = false;
            document.getElementById('addItemMultipleBtn').disabled = false;
            document.getElementById('editItemBtn').disabled = true;

            loadItems(state.selectedLugar.id, state.selectedRubro.id, id);
        }

        function selectItem(id, nombre) {
            document.querySelectorAll('#itemList .catalogo-item').forEach(el => el.classList.remove('selected'));
            document.querySelector(`#itemList .catalogo-item[data-id="${id}"]`).classList.add('selected');

            state.selectedItem = { id, nombre };

            document.getElementById('editItemBtn').disabled = false;
        }

        // ========== INPUT ==========
        function showInput(target, mode) {
            state.editTarget = target;
            state.editMode = mode;

            const inputSection = document.getElementById(`${target}Input`);
            const inputField = document.getElementById(`${target}Nombre`);

            inputSection.classList.add('active');

            if (mode === 'edit' && state[`selected${capitalize(target)}`]) {
                inputField.value = state[`selected${capitalize(target)}`].nombre;
            } else {
                inputField.value = '';
            }

            inputField.focus();
        }

        function cancelInput(target) {
            document.getElementById(`${target}Input`).classList.remove('active');
            document.getElementById(`${target}Nombre`).value = '';
        }

        function capitalize(str) {
            return str.charAt(0).toUpperCase() + str.slice(1);
        }

        // ========== GUARDAR ==========
        function saveLugar() {
            const nombre = document.getElementById('lugarNombre').value.trim();
            if (!nombre) {
                showToast('Ingrese un nombre', 'error');
                return;
            }

            const isEdit = state.editMode === 'edit';
            const url = isEdit ? `/api/catalogos/lugares/${state.selectedLugar.id}` : '/api/catalogos/lugares';
            const method = isEdit ? 'PUT' : 'POST';

            fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nombre: nombre })
            })
            .then(res => res.json())
            .then(data => {
                if (data.ok) {
                    showToast(isEdit ? 'Lugar actualizado' : 'Lugar creado', 'success');
                    cancelInput('lugar');
                    loadLugares();
                    state.selectedLugar = null;
                    state.selectedRubro = null;
                    state.selectedSector = null;
                    state.selectedItem = null;
                    document.getElementById('rubroList').innerHTML = '<div class="catalogo-empty">Seleccione un lugar</div>';
                    document.getElementById('sectorList').innerHTML = '<div class="catalogo-empty">Seleccione un rubro</div>';
                    document.getElementById('itemList').innerHTML = '<div class="catalogo-empty">Seleccione un sector</div>';
                } else {
                    showToast(data.error || 'Error al guardar', 'error');
                }
            })
            .catch(() => showToast('Error de conexión', 'error'));
        }

        function saveRubro() {
            if (!state.selectedLugar) {
                showToast('Seleccione un lugar primero', 'error');
                return;
            }
            const nombre = document.getElementById('rubroNombre').value.trim();
            if (!nombre) {
                showToast('Ingrese un nombre', 'error');
                return;
            }

            const isEdit = state.editMode === 'edit';
            const url = isEdit ? `/api/catalogos/rubros/${state.selectedRubro.id}` : '/api/catalogos/rubros';
            const method = isEdit ? 'PUT' : 'POST';
            const body = isEdit ? { nombre: nombre } : { nombre: nombre, lugar_id: state.selectedLugar.id };

            fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            })
            .then(res => res.json())
            .then(data => {
                if (data.ok) {
                    showToast(isEdit ? 'Rubro actualizado' : 'Rubro creado', 'success');
                    cancelInput('rubro');
                    loadRubros(state.selectedLugar.id);
                    state.selectedRubro = null;
                    state.selectedSector = null;
                    state.selectedItem = null;
                    document.getElementById('sectorList').innerHTML = '<div class="catalogo-empty">Seleccione un rubro</div>';
                    document.getElementById('itemList').innerHTML = '<div class="catalogo-empty">Seleccione un sector</div>';
                } else {
                    showToast(data.error || 'Error al guardar', 'error');
                }
            })
            .catch(() => showToast('Error de conexión', 'error'));
        }

        function saveSector() {
            if (!state.selectedLugar || !state.selectedRubro) {
                showToast('Seleccione un lugar y rubro primero', 'error');
                return;
            }
            const nombre = document.getElementById('sectorNombre').value.trim();
            if (!nombre) {
                showToast('Ingrese un nombre', 'error');
                return;
            }

            const isEdit = state.editMode === 'edit';
            const url = isEdit ? `/api/catalogos/sectores/${state.selectedSector.id}` : '/api/catalogos/sectores';
            const method = isEdit ? 'PUT' : 'POST';
            const body = isEdit ? { nombre: nombre } : {
                nombre: nombre,
                lugar_id: state.selectedLugar.id,
                rubro_id: state.selectedRubro.id,
                modo: 'single'
            };

            fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            })
            .then(res => res.json())
            .then(data => {
                if (data.ok) {
                    showToast(isEdit ? 'Sector actualizado' : 'Sector creado', 'success');
                    cancelInput('sector');
                    loadSectores(state.selectedLugar.id, state.selectedRubro.id);
                    state.selectedSector = null;
                    state.selectedItem = null;
                    document.getElementById('itemList').innerHTML = '<div class="catalogo-empty">Seleccione un sector</div>';
                } else {
                    showToast(data.error || 'Error al guardar', 'error');
                }
            })
            .catch(() => showToast('Error de conexión', 'error'));
        }

        function saveItem() {
            if (!state.selectedLugar || !state.selectedRubro || !state.selectedSector) {
                showToast('Seleccione un lugar, rubro y sector primero', 'error');
                return;
            }
            const nombre = document.getElementById('itemNombre').value.trim();
            if (!nombre) {
                showToast('Ingrese un nombre', 'error');
                return;
            }

            const isEdit = state.editMode === 'edit';
            const url = isEdit ? `/api/catalogos/items/${state.selectedItem.id}` : '/api/catalogos/items';
            const method = isEdit ? 'PUT' : 'POST';
            const body = isEdit ? { nombre: nombre } : {
                nombre: nombre,
                lugar_id: state.selectedLugar.id,
                rubro_id: state.selectedRubro.id,
                sector_id: state.selectedSector.id,
                modo: 'single'
            };

            fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            })
            .then(res => res.json())
            .then(data => {
                if (data.ok) {
                    showToast(isEdit ? 'Item actualizado' : 'Item creado', 'success');
                    cancelInput('item');
                    loadItems(state.selectedLugar.id, state.selectedRubro.id, state.selectedSector.id);
                    state.selectedItem = null;
                } else {
                    showToast(data.error || 'Error al guardar', 'error');
                }
            })
            .catch(() => showToast('Error de conexión', 'error'));
        }

        // ========== MODAL DE SELECCIÓN ==========
        let modalData = {
            type: null, // 'associate' o 'multiple'
            target: null, // 'rubro', 'sector', 'item'
            items: []
        };

        function showAssociateModal(target) {
            modalData.type = 'associate';
            modalData.target = target;

            let title = '';
            let fetchUrl = '';

            switch(target) {
                case 'rubro':
                    title = 'Asociar Rubro Existente';
                    fetchUrl = '/api/catalogos/rubros/all';
                    break;
                case 'sector':
                    title = 'Asociar Sector Existente';
                    fetchUrl = '/api/catalogos/sectores/all';
                    break;
                case 'item':
                    title = 'Asociar Item Existente';
                    fetchUrl = '/api/catalogos/items/all';
                    break;
            }

            document.getElementById('modalTitle').textContent = title;

            // Fetch all items from master table
            fetch(fetchUrl)
                .then(res => res.json())
                .then(data => {
                    if (data.ok && data.data && data.data.length > 0) {
                        modalData.items = data.data;
                        renderModalCheckboxes(data.data, target);
                        document.getElementById('selectionModal').classList.add('active');
                    } else {
                        showToast('No hay elementos para asociar', 'info');
                    }
                })
                .catch(() => showToast('Error al cargar elementos', 'error'));
        }

        function showMultipleModal(target) {
            modalData.type = 'multiple';
            modalData.target = target;

            let title = '';
            let items = [];

            if (target === 'sector') {
                if (!state.selectedLugar) {
                    showToast('Seleccione un lugar primero', 'error');
                    return;
                }
                title = 'Agregar Sector a Múltiples Rubros';
                // Fetch rubros from current lugar
                fetch(`/api/catalogos/rubros/${state.selectedLugar.id}`)
                    .then(res => res.json())
                    .then(data => {
                        if (data.ok && data.rubros && data.rubros.length > 0) {
                            modalData.items = data.rubros;
                            renderModalCheckboxes(data.rubros, 'rubro');
                            document.getElementById('modalTitle').textContent = title;
                            document.getElementById('selectionModal').classList.add('active');
                        } else {
                            showToast('No hay rubros disponibles', 'info');
                        }
                    })
                    .catch(() => showToast('Error al cargar rubros', 'error'));
            } else if (target === 'item') {
                if (!state.selectedLugar || !state.selectedRubro) {
                    showToast('Seleccione un lugar y rubro primero', 'error');
                    return;
                }
                title = 'Agregar Item a Múltiples Sectores';
                // Fetch sectores from current lugar+rubro
                fetch(`/api/catalogos/sectores/${state.selectedLugar.id}/${state.selectedRubro.id}`)
                    .then(res => res.json())
                    .then(data => {
                        if (data.ok && data.sectores && data.sectores.length > 0) {
                            modalData.items = data.sectores;
                            renderModalCheckboxes(data.sectores, 'sector');
                            document.getElementById('modalTitle').textContent = title;
                            document.getElementById('selectionModal').classList.add('active');
                        } else {
                            showToast('No hay sectores disponibles', 'info');
                        }
                    })
                    .catch(() => showToast('Error al cargar sectores', 'error'));
            }
        }

        function renderModalCheckboxes(items, type) {
            const modalBody = document.getElementById('modalBody');
            if (!items || items.length === 0) {
                modalBody.innerHTML = '<div class="modal-empty">No hay elementos disponibles</div>';
                return;
            }

            const idField = `${type}_id`;
            const nameField = `${type}_nombre`;

            modalBody.innerHTML = items.map((item, idx) => `
                <div class="checkbox-item">
                    <input type="checkbox" id="check_${idx}" value="${item[idField]}">
                    <label for="check_${idx}">${escapeHtml(item[nameField])}</label>
                </div>
            `).join('');
        }

        function closeModal() {
            document.getElementById('selectionModal').classList.remove('active');
            modalData = { type: null, target: null, items: [] };
        }

        function confirmSelection() {
            const checkedBoxes = document.querySelectorAll('#modalBody input[type="checkbox"]:checked');
            if (checkedBoxes.length === 0) {
                showToast('Seleccione al menos un elemento', 'warning');
                return;
            }

            const selectedIds = Array.from(checkedBoxes).map(cb => parseInt(cb.value));

            if (modalData.type === 'associate') {
                handleAssociate(modalData.target, selectedIds);
            } else if (modalData.type === 'multiple') {
                handleMultiple(modalData.target, selectedIds);
            }

            closeModal();
        }

        function handleAssociate(target, ids) {
            // Asociar entidades existentes con el padre actual
            let url = '';
            let body = {};

            switch(target) {
                case 'rubro':
                    if (!state.selectedLugar) {
                        showToast('Seleccione un lugar primero', 'error');
                        return;
                    }
                    url = '/api/catalogos/rubros/associate';
                    body = { lugar_id: state.selectedLugar.id, rubro_ids: ids };
                    break;
                case 'sector':
                    if (!state.selectedLugar || !state.selectedRubro) {
                        showToast('Seleccione un lugar y rubro primero', 'error');
                        return;
                    }
                    url = '/api/catalogos/sectores/associate';
                    body = { lugar_id: state.selectedLugar.id, rubro_id: state.selectedRubro.id, sector_ids: ids };
                    break;
                case 'item':
                    if (!state.selectedLugar || !state.selectedRubro || !state.selectedSector) {
                        showToast('Seleccione un lugar, rubro y sector primero', 'error');
                        return;
                    }
                    url = '/api/catalogos/items/associate';
                    body = { lugar_id: state.selectedLugar.id, rubro_id: state.selectedRubro.id, sector_id: state.selectedSector.id, item_ids: ids };
                    break;
            }

            fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            })
            .then(res => res.json())
            .then(data => {
                if (data.ok) {
                    showToast(`${capitalize(target)}(s) asociado(s) correctamente`, 'success');
                    // Recargar la lista correspondiente
                    if (target === 'rubro') loadRubros(state.selectedLugar.id);
                    else if (target === 'sector') loadSectores(state.selectedLugar.id, state.selectedRubro.id);
                    else if (target === 'item') loadItems(state.selectedLugar.id, state.selectedRubro.id, state.selectedSector.id);
                } else {
                    showToast(data.error || 'Error al asociar', 'error');
                }
            })
            .catch(() => showToast('Error de conexión', 'error'));
        }

        // Variable temporal para el modal de nombre
        let nameModalData = {
            target: null,
            parentIds: []
        };

        function handleMultiple(target, parentIds) {
            // Guardar datos y mostrar modal para ingresar nombre
            nameModalData.target = target;
            nameModalData.parentIds = parentIds;

            // Configurar título del modal
            const targetLabel = target === 'sector' ? 'Sector' : 'Item';
            document.getElementById('nameModalTitle').textContent = `Nuevo ${targetLabel}`;

            // Limpiar y mostrar modal
            document.getElementById('nameInput').value = '';
            document.getElementById('nameInputModal').classList.add('active');

            // Focus en el input
            setTimeout(() => {
                document.getElementById('nameInput').focus();
            }, 100);
        }

        function closeNameModal() {
            document.getElementById('nameInputModal').classList.remove('active');
            nameModalData = { target: null, parentIds: [] };
        }

        function confirmName() {
            const nombre = document.getElementById('nameInput').value.trim();
            if (!nombre) {
                showToast('El nombre es requerido', 'warning');
                return;
            }

            const target = nameModalData.target;
            const parentIds = nameModalData.parentIds;

            // Cerrar modal
            closeNameModal();

            // Preparar request
            let url = '';
            let body = {};

            if (target === 'sector') {
                url = '/api/catalogos/sectores';
                body = {
                    nombre: nombre,
                    lugar_id: state.selectedLugar.id,
                    modo: 'multiple',
                    rubro_ids: parentIds
                };
            } else if (target === 'item') {
                url = '/api/catalogos/items';
                body = {
                    nombre: nombre,
                    lugar_id: state.selectedLugar.id,
                    rubro_id: state.selectedRubro.id,
                    modo: 'multiple',
                    sector_ids: parentIds
                };
            }

            // Enviar request
            fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            })
            .then(res => res.json())
            .then(data => {
                if (data.ok) {
                    showToast(`${capitalize(target)} agregado a múltiples elementos`, 'success');
                    if (target === 'sector') loadSectores(state.selectedLugar.id, state.selectedRubro.id);
                    else if (target === 'item') loadItems(state.selectedLugar.id, state.selectedRubro.id, state.selectedSector.id);
                } else {
                    showToast(data.error || 'Error al agregar', 'error');
                }
            })
            .catch(() => showToast('Error de conexión', 'error'));
        }

        // ── Panel de ayuda "¿Cómo funciona esta pantalla?" ─────────────
        function toggleHelp() {
            var body  = document.getElementById('helpBody');
            var arrow = document.getElementById('helpArrow');
            var header = document.getElementById('helpHeader');
            if (!body) return;
            var isOpen = body.classList.contains('open');
            body.classList.toggle('open', !isOpen);
            if (arrow) arrow.classList.toggle('open', !isOpen);
            if (header) header.classList.toggle('open', !isOpen);
        }

        // Permitir Enter en el input de nombre
        document.addEventListener('DOMContentLoaded', function() {
            const nameInput = document.getElementById('nameInput');
            if (nameInput) {
                nameInput.addEventListener('keypress', function(e) {
                    if (e.key === 'Enter') {
                        confirmName();
                    }
                });
            }
        });

        // Logout
        document.getElementById('btnLogout').addEventListener('click', function(e) {
            e.preventDefault();
            localStorage.removeItem('pilay_session');
            window.location.href = '/post';
        });
