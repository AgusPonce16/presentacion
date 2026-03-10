document.addEventListener('DOMContentLoaded', () => {
    const PLAZA = document.body.dataset.plaza || 'par';
    const STORAGE_KEY = 'pilay_' + PLAZA + '_remember';

    const loginForm = document.getElementById('loginForm');
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const submitBtn = document.getElementById('submitBtn');
    const togglePassword = document.getElementById('togglePassword');
    const rememberCheck = document.getElementById('remember');
    const toast = document.getElementById('toast');

    togglePassword.addEventListener('click', () => {
        const type = passwordInput.type === 'password' ? 'text' : 'password';
        passwordInput.type = type;
        const eyeOpen = togglePassword.querySelector('.eye-open');
        const eyeClosed = togglePassword.querySelector('.eye-closed');
        if (type === 'text') {
            eyeOpen.style.display = 'none';
            eyeClosed.style.display = 'block';
        } else {
            eyeOpen.style.display = 'block';
            eyeClosed.style.display = 'none';
        }
    });

    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
        const data = JSON.parse(saved);
        usernameInput.value = data.username || '';
        rememberCheck.checked = true;
    }

    function validateField(input, errorEl) {
        const value = input.value.trim();
        let isValid = value.length > 0;
        if (input.type === 'email' && value) {
            isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
        }
        if (!isValid) {
            input.classList.add('error');
            input.classList.remove('success');
            errorEl.classList.add('show');
        } else {
            input.classList.remove('error');
            input.classList.add('success');
            errorEl.classList.remove('show');
        }
        return isValid;
    }

    usernameInput.addEventListener('blur', () => validateField(usernameInput, document.getElementById('usernameError')));
    passwordInput.addEventListener('blur', () => validateField(passwordInput, document.getElementById('passwordError')));
    usernameInput.addEventListener('input', () => { usernameInput.classList.remove('error'); document.getElementById('usernameError').classList.remove('show'); });
    passwordInput.addEventListener('input', () => { passwordInput.classList.remove('error'); document.getElementById('passwordError').classList.remove('show'); });

    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const isUsernameValid = validateField(usernameInput, document.getElementById('usernameError'));
        const isPasswordValid = validateField(passwordInput, document.getElementById('passwordError'));
        if (!isUsernameValid || !isPasswordValid) {
            showToast('Por favor complete todos los campos', 'error');
            return;
        }
        if (rememberCheck.checked) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ username: usernameInput.value.trim() }));
        } else {
            localStorage.removeItem(STORAGE_KEY);
        }
        submitBtn.classList.add('loading');

        const username = usernameInput.value.trim();
        const password = passwordInput.value.trim();

        fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, plaza: PLAZA })
        })
        .then(res => res.json())
        .then(data => {
            submitBtn.classList.remove('loading');

            if (data.ok) {
                localStorage.setItem('pilay_session', JSON.stringify({
                    logged: true,
                    user: data.user,
                    plaza: data.plaza,
                    nombre: data.nombre,
                    iniciales: data.iniciales,
                    rol: data.rol,
                    nivel: data.nivel,
                    id: data.id,
                    grupo: data.grupo,
                    grupo_id: data.grupo_id
                }));
                showToast('Inicio de sesión exitoso', 'success');
                setTimeout(() => {
                    if (data.rol === 'superadmin') {
                        window.location.href = '/superadmin/lista-reclamos';
                    } else if (data.rol === 'admin') {
                        window.location.href = '/admin/lista-reclamos';
                    } else {
                        window.location.href = '/user/mis-reclamos';
                    }
                }, 500);
            } else {
                showToast(data.error || 'Usuario o contraseña incorrectos', 'error');
            }
        })
        .catch(err => {
            submitBtn.classList.remove('loading');
            console.error('Error de conexion:', err);
            showToast('Error de conexion con el servidor', 'error');
        });
    });

    function showToast(message, type = 'success') {
        const toastMessage = toast.querySelector('.toast-message');
        const successIcon = toast.querySelector('.success-icon');
        const errorIcon = toast.querySelector('.error-icon');
        toastMessage.textContent = message;
        toast.className = 'toast ' + type;
        successIcon.style.display = type === 'success' ? 'block' : 'none';
        errorIcon.style.display = type === 'error' ? 'block' : 'none';
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 3000);
    }

    document.querySelectorAll('.form-input').forEach(input => {
        input.addEventListener('focus', function() { this.parentElement.style.transform = 'scale(1.02)'; });
        input.addEventListener('blur', function() { this.parentElement.style.transform = 'scale(1)'; });
    });
});
