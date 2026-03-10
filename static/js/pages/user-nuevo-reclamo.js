// ==================== Tipo de Vínculo ====================
fetch('/api/catalogos/vinculos')
    .then(res => res.json())
    .then(data => {
        const sel = document.getElementById('tipoVinculo');
        sel.innerHTML = '<option value="">Seleccione...</option>';
        if (data.ok && data.vinculos) {
            data.vinculos.forEach(v => {
                sel.innerHTML += `<option value="${v.tv_id}">${v.tv_nombre}</option>`;
            });
        }
    })
    .catch(() => { document.getElementById('tipoVinculo').innerHTML = '<option value="">Error al cargar</option>'; });

// ==================== Selects en Cascada 4 niveles (Lugar > Rubro > Sector > Item) ====================
const lugarSelect = document.getElementById('lugar');
const rubroSelect = document.getElementById('rubro');
const sectorSelect = document.getElementById('sector');
const itemSelect = document.getElementById('item');
const grupoRubro = document.getElementById('grupoRubro');
const filaSectorItem = document.getElementById('filaSectorItem');
const ESPACIOS_COMUNES_ID = '1';
const DEPARTAMENTO_ID = '2';
const COCHERA_ID = '3';
const LOCAL_COMERCIAL_ID = '4';

// Solo level 4 (Encargado) puede reportar Espacios comunes en todas las plazas
const _session = JSON.parse(localStorage.getItem('pilay_session') || '{}');
const _nivel = _session.nivel || 3;
const _ocultarEspacios = (_nivel === 3);

fetch('/api/catalogos/lugares')
    .then(res => res.json())
    .then(data => {
        lugarSelect.innerHTML = '<option value="">Seleccione...</option>';
        if (data.ok) {
            data.lugares.forEach(l => {
                if (_ocultarEspacios && l.lugar_id == ESPACIOS_COMUNES_ID) return;
                lugarSelect.innerHTML += `<option value="${l.lugar_id}">${l.lugar_nombre}</option>`;
            });
        }
    })
    .catch(() => { lugarSelect.innerHTML = '<option value="">Error al cargar</option>'; });

// Lugar cambia -> cargar Rubros (nivel 2)
lugarSelect.addEventListener('change', () => {
    const lugarId = lugarSelect.value;
    rubroSelect.innerHTML = '<option value="">Seleccione...</option>';
    sectorSelect.innerHTML = '<option value="">Debe seleccionar el rubro</option>';
    sectorSelect.disabled = true;
    itemSelect.innerHTML = '<option value="">Debe seleccionar el sector</option>';
    itemSelect.disabled = true;

    if (lugarId === COCHERA_ID || lugarId === LOCAL_COMERCIAL_ID) {
        grupoRubro.style.display = 'none';
        filaSectorItem.style.display = 'none';
        rubroSelect.value = '';
        rubroSelect.disabled = true;
        rubroSelect.removeAttribute('required');
        sectorSelect.value = '';
        sectorSelect.removeAttribute('required');
        itemSelect.value = '';
        itemSelect.removeAttribute('required');
    } else if (lugarId === ESPACIOS_COMUNES_ID) {
        grupoRubro.style.display = '';
        filaSectorItem.style.display = 'none';
        rubroSelect.disabled = false;
        rubroSelect.setAttribute('required', 'required');
        sectorSelect.value = '';
        sectorSelect.removeAttribute('required');
        itemSelect.value = '';
        itemSelect.removeAttribute('required');
        fetch(`/api/catalogos/rubros/${lugarId}`)
            .then(res => res.json())
            .then(data => {
                if (data.ok) {
                    data.rubros.forEach(r => {
                        rubroSelect.innerHTML += `<option value="${r.rubro_id}">${r.rubro_nombre}</option>`;
                    });
                }
            });
    } else if (lugarId === DEPARTAMENTO_ID) {
        grupoRubro.style.display = '';
        filaSectorItem.style.display = '';
        rubroSelect.disabled = false;
        rubroSelect.setAttribute('required', 'required');
        sectorSelect.setAttribute('required', 'required');
        itemSelect.setAttribute('required', 'required');
        fetch(`/api/catalogos/rubros/${lugarId}`)
            .then(res => res.json())
            .then(data => {
                if (data.ok) {
                    data.rubros.forEach(r => {
                        rubroSelect.innerHTML += `<option value="${r.rubro_id}">${r.rubro_nombre}</option>`;
                    });
                }
            });
    } else if (!lugarId) {
        grupoRubro.style.display = '';
        filaSectorItem.style.display = '';
        rubroSelect.setAttribute('required', 'required');
        sectorSelect.setAttribute('required', 'required');
        itemSelect.setAttribute('required', 'required');
    }
});

// Rubro cambia -> cargar Sectores (nivel 3)
rubroSelect.addEventListener('change', () => {
    const lugarId = lugarSelect.value;
    const rubroId = rubroSelect.value;
    sectorSelect.innerHTML = '<option value="">Seleccione...</option>';
    itemSelect.innerHTML = '<option value="">Debe seleccionar el sector</option>';
    itemSelect.disabled = true;

    if (rubroId) {
        sectorSelect.disabled = false;
        fetch(`/api/catalogos/sectores/${lugarId}/${rubroId}`)
            .then(res => res.json())
            .then(data => {
                if (data.ok && data.sectores && data.sectores.length > 0) {
                    data.sectores.forEach(s => {
                        sectorSelect.innerHTML += `<option value="${s.sector_id}">${s.sector_nombre}</option>`;
                    });
                } else {
                    sectorSelect.innerHTML = '<option value="">Sin sectores disponibles</option>';
                }
            });
    } else {
        sectorSelect.disabled = true;
    }
});

// Sector cambia -> cargar Items (nivel 4)
sectorSelect.addEventListener('change', () => {
    const lugarId = lugarSelect.value;
    const rubroId = rubroSelect.value;
    const sectorId = sectorSelect.value;
    itemSelect.innerHTML = '<option value="">Seleccione...</option>';

    if (sectorId) {
        itemSelect.disabled = false;
        fetch(`/api/catalogos/items/${lugarId}/${rubroId}/${sectorId}`)
            .then(res => res.json())
            .then(data => {
                if (data.ok && data.items && data.items.length > 0) {
                    data.items.forEach(i => {
                        itemSelect.innerHTML += `<option value="${i.item_id}">${i.item_nombre}</option>`;
                    });
                } else {
                    itemSelect.innerHTML = '<option value="">Sin items disponibles</option>';
                }
            })
            .catch(err => {
                console.error('Error cargando items:', err);
                itemSelect.innerHTML = '<option value="">Error al cargar items</option>';
            });
    } else {
        itemSelect.disabled = true;
        itemSelect.innerHTML = '<option value="">Debe seleccionar el sector</option>';
    }
});

// ==================== Upload de Fotos ====================
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const uploadPreview = document.getElementById('uploadPreview');
let uploadedFiles = [];

uploadArea.addEventListener('click', () => fileInput.click());

uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    handleFiles(e.dataTransfer.files);
});

fileInput.addEventListener('change', () => {
    handleFiles(fileInput.files);
});

function handleFiles(files) {
    const maxFiles = 4;
    const maxSize = 10 * 1024 * 1024;

    Array.from(files).forEach(file => {
        if (uploadedFiles.length >= maxFiles) {
            showToast('Máximo 4 imágenes permitidas', 'error');
            return;
        }
        if (file.size > maxSize) {
            showToast(`${file.name} excede 10MB`, 'error');
            return;
        }
        if (!file.type.startsWith('image/')) {
            showToast('Solo se permiten imágenes', 'error');
            return;
        }
        uploadedFiles.push(file);
    });

    renderPreview();
}

function renderPreview() {
    uploadPreview.innerHTML = uploadedFiles.map((file, index) => `
        <div class="preview-item">
            <img src="${URL.createObjectURL(file)}" alt="Preview">
            <button type="button" class="preview-remove" onclick="removeFile(${index})">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
            </button>
        </div>
    `).join('');
}

function removeFile(index) {
    uploadedFiles.splice(index, 1);
    renderPreview();
}

// ==================== Validación ====================
function validateForm() {
    let isValid = true;
    const lugarVal = lugarSelect.value;
    const esSoloLugar = lugarVal === COCHERA_ID || lugarVal === LOCAL_COMERCIAL_ID;
    const esEspaciosComunes = lugarVal === ESPACIOS_COMUNES_ID;
    const esDepartamento = lugarVal === DEPARTAMENTO_ID;

    const fields = [
        { id: 'lugar', errorId: 'lugarError' },
        ...(esEspaciosComunes || esDepartamento ? [{ id: 'rubro', errorId: 'rubroError' }] : []),
        ...(esDepartamento ? [
            { id: 'sector', errorId: 'sectorError' },
            { id: 'item', errorId: 'itemError' },
        ] : []),
        { id: 'fechaInicio', errorId: 'fechaInicioError' },
        { id: 'descripcion', errorId: 'descripcionError' },
        { id: 'telefono', errorId: 'telefonoError' },
        { id: 'nombreContacto', errorId: 'nombreContactoError' },
        { id: 'tipoVinculo', errorId: 'tipoVinculoError' }
    ];

    if (esSoloLugar) {
        document.getElementById('rubroError').classList.add('hidden');
        document.getElementById('rubro').classList.remove('error');
        document.getElementById('sectorError').classList.add('hidden');
        document.getElementById('sector').classList.remove('error');
        document.getElementById('itemError').classList.add('hidden');
        document.getElementById('item').classList.remove('error');
    } else if (esEspaciosComunes) {
        document.getElementById('sectorError').classList.add('hidden');
        document.getElementById('sector').classList.remove('error');
        document.getElementById('itemError').classList.add('hidden');
        document.getElementById('item').classList.remove('error');
    }

    fields.forEach(field => {
        const input = document.getElementById(field.id);
        const error = document.getElementById(field.errorId);
        if (!input.value.trim()) {
            input.classList.add('error');
            error.classList.remove('hidden');
            isValid = false;
        } else {
            input.classList.remove('error');
            error.classList.add('hidden');
        }
    });

    const fotosError = document.getElementById('fotosError');
    if (uploadedFiles.length === 0) {
        fotosError.classList.remove('hidden');
        isValid = false;
    } else {
        fotosError.classList.add('hidden');
    }

    return isValid;
}

// ==================== Form Submit ====================
document.getElementById('reclamoForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (validateForm()) {
        openModal();
    } else {
        showToast('Complete todos los campos requeridos', 'error');
    }
});

function openModal() {
    document.getElementById('confirmModal').classList.add('active');
}

function closeModal() {
    document.getElementById('confirmModal').classList.remove('active');
}

function submitReclamo() {
    closeModal();
    const session = getSession();
    const formData = new FormData();
    formData.append('user_id', session ? session.id : '');
    formData.append('rubro', rubroSelect.value);
    formData.append('lugar', lugarSelect.value);
    formData.append('sector', sectorSelect.value);
    formData.append('item', itemSelect.value);
    formData.append('fecha_inicio', document.getElementById('fechaInicio').value);
    formData.append('descripcion', document.getElementById('descripcion').value);
    formData.append('telefono', document.getElementById('telefono').value);
    formData.append('nombre_contacto', document.getElementById('nombreContacto').value);
    formData.append('tipo_vinculo', document.getElementById('tipoVinculo').value);
    uploadedFiles.forEach((file) => formData.append('fotos', file));

    fetch('/api/reclamos', { method: 'POST', body: formData })
        .then(res => res.json())
        .then(data => {
            if (data.ok) {
                showToast('Reclamo registrado exitosamente', 'success');
                setTimeout(() => { window.location.href = '/user/mis-reclamos'; }, 1500);
            } else {
                showToast(data.error || 'Error al registrar reclamo', 'error');
            }
        })
        .catch(() => showToast('Error de conexión', 'error'));
}

// ==================== Init ====================
document.addEventListener('DOMContentLoaded', () => {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('fechaInicio').value = today;
    document.getElementById('fechaInicio').max = today;
});
