// ==========================================
// Estado
// ==========================================
let currentImageIndex = 0;
let images = [];
let reclamoId = new URLSearchParams(window.location.search).get('id');
let estadosData = [];

function formatFecha(fecha) {
    if (!fecha) return '-';
    const parts = fecha.toString().split('T')[0].split('-');
    if (parts.length !== 3) return fecha;
    return `${parts[0]}/${parts[1]}/${parts[2]}`;
}

// ==========================================
// Galería de imágenes
// ==========================================
function selectImage(index, src) {
    if (!src) return;
    currentImageIndex = index;
    document.getElementById('mainImage').src = src;
    document.querySelectorAll('.gallery-thumb').forEach((thumb, i) => {
        thumb.classList.toggle('active', i === index);
    });
}

function openImageModal() {
    if (images.length === 0) return;
    document.getElementById('modalImage').src = images[currentImageIndex];
    document.getElementById('imageModal').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeImageModal(event) {
    if (event.target === event.currentTarget || event.target.closest('.image-modal-close')) {
        document.getElementById('imageModal').classList.remove('active');
        document.body.style.overflow = '';
    }
}

function prevImage(event) {
    event.stopPropagation();
    if (images.length <= 1) return;
    currentImageIndex = (currentImageIndex - 1 + images.length) % images.length;
    document.getElementById('modalImage').src = images[currentImageIndex];
    selectImage(currentImageIndex, images[currentImageIndex]);
}

function nextImage(event) {
    event.stopPropagation();
    if (images.length <= 1) return;
    currentImageIndex = (currentImageIndex + 1) % images.length;
    document.getElementById('modalImage').src = images[currentImageIndex];
    selectImage(currentImageIndex, images[currentImageIndex]);
}

document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        document.getElementById('imageModal').classList.remove('active');
        document.body.style.overflow = '';
    }
});

// ==========================================
// Renderizar fotos
// ==========================================
function renderGallery(reclamo) {
    images = [];
    for (let i = 1; i <= 4; i++) {
        const foto = reclamo['pro_foto' + i];
        if (foto) images.push(foto);
    }

    const mainImg = document.getElementById('mainImage');
    const thumbsContainer = document.querySelector('.gallery-thumbs');

    if (images.length > 0) {
        mainImg.src = images[0];
        thumbsContainer.innerHTML = '';
        for (let i = 0; i < 4; i++) {
            if (i < images.length) {
                thumbsContainer.innerHTML += `<div class="gallery-thumb ${i === 0 ? 'active' : ''}" onclick="selectImage(${i}, '${images[i]}')"><img src="${images[i]}" alt="Miniatura ${i+1}"></div>`;
            } else {
                thumbsContainer.innerHTML += `<div class="gallery-thumb empty"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg></div>`;
            }
        }
    } else {
        mainImg.parentElement.classList.add('no-image');
        mainImg.parentElement.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg><span>Sin fotos</span>';
    }
}

// ==========================================
// Renderizar mensajes del chat
// ==========================================
function renderMensajes(mensajes) {
    const chatMessages = document.getElementById('chatMessages');
    const session = getSession();
    const currentUser = session ? session.user : '';

    if (!mensajes || mensajes.length === 0) {
        chatMessages.innerHTML = `<div class="chat-empty"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg><p>No hay mensajes aún</p></div>`;
        return;
    }

    chatMessages.innerHTML = mensajes.map(m => {
        const isMe = m.chat_user === currentUser;
        const fecha = m.chat_dia ? formatFecha(m.chat_dia) : '';
        const hora = m.chat_hora || '';
        let senderName;
        if (isMe) {
            senderName = 'Yo';
        } else if ((m.adm_level || '').toLowerCase() === 'user') {
            senderName = [m.adm_nombre, m.adm_apellido].filter(Boolean).join(' ') || m.chat_user || 'Usuario';
        } else {
            senderName = [m.adm_nombre, m.adm_apellido].filter(Boolean).join(' ') || 'Administrador';
        }
        return `<div class="chat-message ${isMe ? 'chat-message-user' : 'chat-message-admin'}">
            <div class="message-bubble">${escapeHtml(m.chat_msg || '')}</div>
            <div class="message-meta">
                <span class="message-sender">${escapeHtml(senderName)}</span>
                <span>•</span>
                <span>${fecha} ${hora}</span>
            </div>
        </div>`;
    }).join('');
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// ==========================================
// Chat - enviar y actualizar
// ==========================================
function updateCharCount() {
    const input = document.getElementById('chatInput');
    const counter = document.getElementById('charCounter');
    const remaining = 720 - input.value.length;
    counter.textContent = remaining;
    counter.classList.remove('warning', 'error');
    if (remaining <= 50) counter.classList.add('error');
    else if (remaining <= 100) counter.classList.add('warning');
}

function sendMessage() {
    const input = document.getElementById('chatInput');
    const message = input.value.trim();
    if (!message) { showToast('Por favor, escriba un mensaje', 'error'); return; }

    const btn = document.querySelector('.chat-footer .btn-primary');
    if (btn) { btn.disabled = true; btn.textContent = 'Enviando...'; }

    const session = getSession();
    fetch(`/api/reclamos/${reclamoId}/mensaje`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensaje: message, user: session ? session.user : 'usuario' })
    })
    .then(res => res.json())
    .then(data => {
        if (data.ok) {
            input.value = '';
            updateCharCount();
            showToast('Mensaje enviado', 'success');
            refreshChat();
        } else {
            showToast('Error al enviar mensaje', 'error');
        }
    })
    .catch(() => showToast('Error de conexión', 'error'))
    .finally(() => {
        if (btn) { btn.disabled = false; btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg> Enviar Mensaje'; }
    });
}

function marcarLeidos() {
    const session = getSession();
    if (!session || !reclamoId) return;
    fetch(`/api/reclamos/${reclamoId}/marcar-leidos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user: session.user, rol: session.rol || 'usuario' })
    }).catch(() => {});
}

function refreshChat() {
    if (!reclamoId) return;
    fetch(`/api/reclamos/${reclamoId}`)
        .then(res => res.json())
        .then(data => {
            if (data.ok) {
                renderMensajes(data.mensajes);
                marcarLeidos();
            }
        })
        .catch(err => console.error('Error al cargar mensajes:', err));
}

// ==========================================
// Cargar detalle desde API
// ==========================================
document.addEventListener('DOMContentLoaded', function() {
    if (!reclamoId) { showToast('Reclamo no especificado', 'error'); return; }

    Promise.all([
        fetch('/api/catalogos/estados').then(r => r.json()),
        fetch(`/api/reclamos/${reclamoId}`).then(r => r.json())
    ]).then(([estResp, data]) => {
        estadosData = estResp.estados || [];

        if (!data.ok) { showToast('Reclamo no encontrado', 'error'); return; }

        const r = data.reclamo;
        const estadoNum = parseInt(r.pro_estado);

        document.getElementById('reclamoNumero').textContent = '#' + r.pro_id;
        document.title = `Detalle Reclamo #${r.pro_id} - PILAY Post Entrega`;
        document.getElementById('reclamoFecha').textContent = formatFecha(r.pro_dia_ini);

        const badge = document.getElementById('reclamoEstadoBadge');
        const diasTranscurridos = r.pro_dia_ini ? (new Date() - new Date(r.pro_dia_ini)) / 86400000 : 0;
        let badgeCfg = null;
        for (const e of estadosData) {
            if (e.est_calculado && e.est_estado_base == estadoNum && e.est_dias_limite && diasTranscurridos > e.est_dias_limite) {
                badgeCfg = e; break;
            }
        }
        if (!badgeCfg) badgeCfg = estadosData.find(e => e.est_id == estadoNum);
        if (!badgeCfg) badgeCfg = { est_clase_usuario: 'badge-analisis', est_icono_path: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z', est_nombre: 'En análisis', est_valor: 'analisis' };
        badge.className = 'badge badge-status ' + badgeCfg.est_clase_usuario;
        badge.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="' + badgeCfg.est_icono_path + '"/></svg> ' + badgeCfg.est_nombre;

        document.getElementById('detFechaInicio').textContent = formatFecha(r.pro_dia_ini);
        document.getElementById('detEdificio').textContent = r.edi_nombre || '-';
        document.getElementById('detDomicilio').textContent = r.edi_dire || '-';
        document.getElementById('detRubro').textContent = r.rubro_nombre || '-';
        document.getElementById('detLugar').textContent = r.lugar_nombre || '-';
        document.getElementById('detSector').textContent = r.sector_nombre || '-';
        document.getElementById('detItem').textContent = r.item_nombre || '-';
        document.getElementById('detComentario').textContent = r.pro_comentario || 'Sin comentario';

        // Aviso de finalización o desestimado
        var estadoCerrado = estadosData.find(function(e) { return e.est_valor === 'cerrado'; });
        var estadoDesestimado = estadosData.find(function(e) { return e.est_valor === 'desestimado'; });
        var estadoActualId = parseInt(r.pro_estado);
        var esCerrado = estadoCerrado && estadoActualId === parseInt(estadoCerrado.est_id);
        var esDesestimado = estadoDesestimado && estadoActualId === parseInt(estadoDesestimado.est_id);
        if (esCerrado || esDesestimado) {
            var avisoCierre = document.getElementById('avisoCierre');
            var avisoCierreMotivo = document.getElementById('avisoCierreMotivo');
            if (avisoCierre) {
                avisoCierre.style.display = '';
                if (avisoCierreMotivo) {
                    var motivoTexto = r.pro_certi_obs || '';
                    if (esDesestimado) {
                        avisoCierreMotivo.textContent = motivoTexto
                            ? 'Motivo: ' + motivoTexto
                            : 'Tu reclamo ha sido desestimado por el equipo de PILAY.';
                    } else {
                        avisoCierreMotivo.textContent = motivoTexto
                            ? 'Motivo: ' + motivoTexto
                            : 'El equipo de PILAY ha dado por resuelto tu reclamo.';
                    }
                }
            }
        }

        renderGallery(r);
        renderMensajes(data.mensajes);
        marcarLeidos();
    }).catch(err => {
        console.error('Error:', err);
        showToast('Error de conexión', 'error');
    });

    setInterval(refreshChat, 30000);
});
