// ==========================================
// Password toggle
// ==========================================
let passwordVisible = false;

function togglePassword() {
    const passwordInput = document.getElementById('password');
    const eyeIcon = document.getElementById('eyeIcon');

    passwordVisible = !passwordVisible;

    if (passwordVisible) {
        passwordInput.type = 'text';
        eyeIcon.innerHTML = `
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"/>
        `;
    } else {
        passwordInput.type = 'password';
        eyeIcon.innerHTML = `
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
        `;
    }
}

// ==========================================
// Form handling
// ==========================================
function toggleSubmitButton() {
    const checkbox = document.getElementById('confirmCheckbox');
    const submitBtn = document.getElementById('submitBtn');
    submitBtn.disabled = !checkbox.checked;
}

function handleSubmit(event) {
    event.preventDefault();
    const apellido = document.getElementById('apellido').value.trim();
    const nombre = document.getElementById('nombre').value.trim();
    if (!apellido || !nombre) { showToast('Apellido y Nombre son obligatorios', 'error'); return; }

    const session = getSession();
    const password = document.getElementById('password').value;

    const body = {
        user_id: session ? session.id : '',
        usu_nombre: nombre,
        usu_apellido: apellido,
        usu_dni: document.getElementById('dni').value,
        usu_tel: document.getElementById('telefono').value,
        usu_email: document.getElementById('email').value,
        usu_fecha_entrega: document.getElementById('fechaEntrega').value || null
    };
    if (password) body.usu_pass = password;

    fetch('/api/usuario/perfil', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    })
    .then(res => res.json())
    .then(data => {
        if (data.ok) {
            document.getElementById('successMessage').classList.add('show');
            document.getElementById('confirmCheckbox').checked = false;
            toggleSubmitButton();
            showToast('Datos actualizados correctamente', 'success');
            setTimeout(() => { document.getElementById('successMessage').classList.remove('show'); }, 5000);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            showToast(data.error || 'Error al actualizar', 'error');
        }
    })
    .catch(() => showToast('Error de conexión', 'error'));
}

// ==========================================
// Cargar datos del usuario desde API
// ==========================================
document.addEventListener('DOMContentLoaded', function() {
    const session = getSession();
    if (!session || !session.id) return;

    fetch(`/api/usuario/perfil?user_id=${session.id}`)
        .then(res => res.json())
        .then(data => {
            if (data.ok) {
                const p = data.perfil;
                document.getElementById('usuarioInput').value = p.usu_user || '';
                document.getElementById('apellido').value = p.usu_apellido || '';
                document.getElementById('nombre').value = p.usu_nombre || '';
                document.getElementById('dni').value = p.usu_dni || '';
                document.getElementById('telefono').value = p.usu_tel || '';
                document.getElementById('email').value = p.usu_email || '';
                document.getElementById('password').value = '';
                if (p.usu_fecha_entrega) {
                    document.getElementById('fechaEntrega').value = p.usu_fecha_entrega.toString().split('T')[0];
                }

                const nombre = `${p.usu_nombre || ''} ${p.usu_apellido || ''}`.trim();
                const ini = ((p.usu_nombre||'')[0]||'') + ((p.usu_apellido||'')[0]||'');
                document.getElementById('profileNombre').textContent = nombre || 'Usuario';
                document.getElementById('profileUser').textContent = p.usu_user || '';
                document.getElementById('profileAvatar').textContent = ini.toUpperCase() || 'US';
            }
        });

    fetch(`/api/usuario/propiedades?user_id=${session.id}`)
        .then(res => res.json())
        .then(data => {
            const list = document.getElementById('propertiesList');
            if (data.ok && data.propiedades.length > 0) {
                list.innerHTML = data.propiedades.map(p => `
                    <div class="property-item">
                        <div class="property-icon">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/>
                            </svg>
                        </div>
                        <div class="property-info">
                            <div class="property-name">${p.edi_nombre || ''} - Piso ${p.depa_piso || ''} ${p.depa_letra || ''}</div>
                            <div class="property-address">${p.edi_dire || ''}</div>
                        </div>
                    </div>
                `).join('');
            } else {
                list.innerHTML = '<p style="color: var(--text-muted); padding: 1rem;">No hay propiedades registradas</p>';
            }
        });
});
