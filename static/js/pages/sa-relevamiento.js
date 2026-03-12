/* ═══════════════════════════════════════════════════════════════════════
   SA-RELEVAMIENTO.JS
   Relevamiento de inmueble: subir Excel → marcar X → descargar modificado
   Flujo: Upload → Parsear (backend) → Checklist interactivo → Exportar
═══════════════════════════════════════════════════════════════════════ */

(function () {
    'use strict';

    /* ── Estado ─────────────────────────────────────────────────────── */
    const state = {
        file: null,           // File object original
        meta: {},             // { edificio, unidad, pack, filename }
        items: [],            // [{ row, seccion, rubro, item, inconveniente, detalle, estado, obs }]
        marks: {},            // { rowNum: { estado: 'x', obs: 'texto' } }
        sections: [],         // secciones en orden (strings)
        activeSection: '',    // sección actualmente visible
        voiceActive: false,
        voiceCurrent: null,   // row number del ítem actualmente resaltado
        obsActive: false,     // true mientras mic de obs está activo
        SR: null,             // SpeechRecognition constructor
        recognition: null,    // instancia activa
        obsRecognition: null, // reconocimiento para obs
    };

    /* ── Mapeo secciones → clase CSS ────────────────────────────────── */
    const SEC_CLASSES = {
        'ESTAR COMEDOR': 'sec-estar',
        'BALCÓN': 'sec-balcon',
        'BALCON': 'sec-balcon',
        'PASILLO': 'sec-pasillo',
        'COCINA-LAVADERO': 'sec-cocina',
        'BAÑO': 'sec-bano',
        'BANO': 'sec-bano',
        'DORMITORIO 1': 'sec-dorm1',
        'DORMITORIO 2': 'sec-dorm2',
    };

    function secClass(name) {
        if (!name) return 'sec-default';
        const upper = name.toUpperCase();
        for (const [k, v] of Object.entries(SEC_CLASSES)) {
            if (upper.includes(k)) return v;
        }
        return 'sec-default';
    }

    /* ── Helpers ────────────────────────────────────────────────────── */
    function showScreen(id) {
        // Display values per screen
        const displayMap = {
            screenUpload:    'block',
            screenChecklist: 'flex',
            screenDone:      'flex',
        };
        Object.keys(displayMap).forEach(s => {
            const el = document.getElementById(s);
            if (!el) return;
            el.style.display = (s === id) ? displayMap[s] : 'none';
        });
    }

    function showNotif(type, title, msg) {
        const overlay = document.getElementById('notifOverlay');
        const icons = {
            success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><polyline points="20 6 9 17 4 12"/></svg>',
            error:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
            warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
        };
        document.getElementById('notifIcon').className = `toast-icon toast-icon-${type}`;
        document.getElementById('notifIcon').innerHTML = icons[type] || icons.error;
        document.getElementById('notifTitle').textContent = title;
        document.getElementById('notifMessage').textContent = msg;
        overlay.classList.add('active');
    }

    /* ── Inicialización ──────────────────────────────────────────────── */
    document.addEventListener('DOMContentLoaded', () => {
        initUpload();
        initTopbarButtons();
        initModals();
        initVoiceEngine();
    });

    /* ══════════════════════════════════════════════════════════════════
       PANTALLA 1: UPLOAD
    ══════════════════════════════════════════════════════════════════ */

    function initUpload() {
        const dropzone  = document.getElementById('upDropzone');
        const input     = document.getElementById('inputFile');
        const clearBtn  = document.getElementById('upFileClear');
        const startBtn  = document.getElementById('btnVerChecklist');
        const errorBox  = document.getElementById('upError');

        // Click on dropzone triggers file input
        dropzone.addEventListener('click', (e) => {
            if (e.target === clearBtn) return;
            input.click();
        });

        // Drag & drop
        dropzone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropzone.classList.add('drag-over');
        });
        dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
        dropzone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropzone.classList.remove('drag-over');
            const f = e.dataTransfer.files[0];
            if (f) applyFile(f);
        });

        // File input change
        input.addEventListener('change', () => {
            if (input.files[0]) applyFile(input.files[0]);
        });

        // Clear selection
        clearBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            clearFile();
        });

        // Start button
        startBtn.addEventListener('click', () => {
            if (!state.file) return;
            parseExcel(state.file);
        });

        function applyFile(f) {
            const ext = f.name.split('.').pop().toLowerCase();
            if (!['xlsx', 'xls'].includes(ext)) {
                showError('Solo se aceptan archivos Excel (.xlsx, .xls)');
                return;
            }
            hideError();
            state.file = f;
            document.getElementById('upFileName').textContent = f.name;
            document.getElementById('upFileSelected').style.display = 'flex';
            startBtn.disabled = false;
        }

        function clearFile() {
            state.file = null;
            input.value = '';
            document.getElementById('upFileSelected').style.display = 'none';
            startBtn.disabled = true;
            hideError();
        }

        function showError(msg) {
            errorBox.textContent = msg;
            errorBox.style.display = 'block';
        }

        function hideError() {
            errorBox.style.display = 'none';
        }
    }

    /* ── Parsear Excel via API ───────────────────────────────────────── */
    async function parseExcel(file) {
        const btn = document.getElementById('btnVerChecklist');
        const origText = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<svg class="spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg> Procesando...';

        try {
            const formData = new FormData();
            formData.append('file', file);

            // Use raw fetch (no X-Plaza needed for file processing)
            const resp = await fetch('/api/relevamiento/parsear', {
                method: 'POST',
                body: formData,
                headers: {
                    'X-Plaza': (window.getSession ? window.getSession().plaza : 'par') || 'par'
                }
            });

            const data = await resp.json();

            if (!data.ok) {
                showNotif('error', 'Error al procesar', data.error || 'No se pudo leer el archivo');
                btn.disabled = false;
                btn.innerHTML = origText;
                return;
            }

            if (!data.items || data.items.length === 0) {
                showNotif('warning', 'Archivo vacío', 'No se encontraron ítems en el checklist');
                btn.disabled = false;
                btn.innerHTML = origText;
                return;
            }

            // Store state
            state.meta  = data.meta;
            state.items = data.items;
            state.marks = {};

            // Pre-load existing X marks from Excel
            data.items.forEach(item => {
                if (item.estado === 'x') {
                    state.marks[item.row] = { estado: 'x', obs: item.obs || '' };
                }
            });

            showChecklist();

        } catch (err) {
            console.error(err);
            showNotif('error', 'Error de conexión', 'No se pudo contactar el servidor');
            btn.disabled = false;
            btn.innerHTML = origText;
        }
    }

    /* ══════════════════════════════════════════════════════════════════
       PANTALLA 2: CHECKLIST
    ══════════════════════════════════════════════════════════════════ */

    function showChecklist() {
        // Extract unique sections in order
        const seen = new Set();
        state.sections = [];
        state.items.forEach(item => {
            if (item.seccion && !seen.has(item.seccion)) {
                seen.add(item.seccion);
                state.sections.push(item.seccion);
            }
        });

        // Set metadata display
        const meta = state.meta;
        let metaHtml = '';
        if (meta.edificio) metaHtml += `<strong>${meta.edificio}</strong>`;
        if (meta.unidad)   metaHtml += `<span class="meta-sep">—</span>${meta.unidad}`;
        if (meta.pack && meta.pack.toUpperCase() === 'SI') {
            metaHtml += `<span class="meta-pack"> · Pack incluido</span>`;
        }
        document.getElementById('chkMeta').innerHTML = metaHtml || 'Checklist';

        // Total items
        document.getElementById('progTotal').textContent = state.items.length;

        // Render sections sidebar
        renderSectionsSidebar();

        // Show first section
        const firstSec = state.sections[0] || '';
        state.activeSection = firstSec;
        renderItems(firstSec);
        updateProgress();

        showScreen('screenChecklist');
    }

    /* ── Render sections sidebar ─────────────────────────────────────── */
    function renderSectionsSidebar() {
        const nav = document.getElementById('chkSections');
        nav.innerHTML = '';

        state.sections.forEach(sec => {
            const itemsInSec = state.items.filter(i => i.seccion === sec);
            const pill = document.createElement('div');
            pill.className = `chk-section-pill ${secClass(sec)}`;
            pill.dataset.section = sec;
            pill.innerHTML = `
                <div class="sec-pill-dot"></div>
                <div class="sec-pill-name">${sec}</div>
                <div class="sec-pill-badges">
                    <span class="sec-badge-total">${itemsInSec.length}</span>
                    <span class="sec-badge-x" id="secBadgeX_${sec.replace(/\s+/g,'_')}" data-sec="${sec}"></span>
                </div>
            `;
            pill.addEventListener('click', () => {
                state.activeSection = sec;
                document.querySelectorAll('.chk-section-pill').forEach(p => p.classList.remove('active'));
                pill.classList.add('active');
                renderItems(sec);
                stopVoice();
            });
            if (sec === state.activeSection) pill.classList.add('active');
            nav.appendChild(pill);
        });
    }

    /* ── Render items for a section ─────────────────────────────────── */
    function renderItems(seccion) {
        const list = document.getElementById('chkItemsList');
        const header = document.getElementById('chkSectionHeader');
        list.innerHTML = '';

        const secItems = state.items.filter(i => i.seccion === seccion);
        const xCount = secItems.filter(i => state.marks[i.row] && state.marks[i.row].estado === 'x').length;

        // Section header
        header.style.setProperty('--sec-color', getSecColor(seccion));
        header.innerHTML = `
            <h2>
                <span class="sec-dot ${secClass(seccion)}" style="background:${getSecColor(seccion)}"></span>
                ${seccion}
            </h2>
            <p class="sec-subtitle">${secItems.length} ítems${xCount > 0 ? ` · <span style="color:#ef4444">${xCount} con problema</span>` : ''}</p>
        `;

        // Group items by rubro
        let lastRubro = null;
        secItems.forEach(item => {
            if (item.rubro !== lastRubro) {
                lastRubro = item.rubro;
                const rubHeader = document.createElement('div');
                rubHeader.className = 'chk-rubro-header';
                rubHeader.textContent = item.rubro;
                list.appendChild(rubHeader);
            }

            const wrap = createItemWrap(item);
            list.appendChild(wrap);
        });
    }

    /* ── Create single item DOM element ────────────────────────────── */
    function createItemWrap(item) {
        const mark = state.marks[item.row];
        const isX  = mark && mark.estado === 'x';
        const obs  = mark ? (mark.obs || '') : '';

        const wrap = document.createElement('div');
        wrap.className = `chk-item-wrap${isX ? ' is-x' : ''}`;
        wrap.id = `wrap_${item.row}`;

        // Build text: "item → inconveniente · detalle"
        let textParts = [];
        if (item.item) textParts.push(`<span class="chk-item-inconveniente">${escHtml(item.item)}</span>`);
        let sub = [item.inconveniente, item.detalle].filter(Boolean).join(' · ');
        if (sub) textParts.push(`<span>${escHtml(sub)}</span>`);

        wrap.innerHTML = `
            <div class="chk-item-row">
                <div class="chk-item-label">
                    <div class="chk-item-text">${textParts.join(' → ')}</div>
                </div>
                <button class="chk-item-x-btn" title="${isX ? 'Quitar marca' : 'Marcar como problema'}" data-row="${item.row}">
                    ✕
                </button>
            </div>
            <div class="chk-item-obs-row">
                <input type="text" class="chk-obs-input" placeholder="Observación (opcional)..." value="${escAttr(obs)}" data-row="${item.row}">
                <button class="chk-obs-mic" data-row="${item.row}" title="Dictar observación">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12"><path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z"/><path d="M19 10v2a7 7 0 01-14 0v-2"/></svg>
                    Obs
                </button>
            </div>
        `;

        // X button click → toggle
        wrap.querySelector('.chk-item-x-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            toggleMark(item.row);
        });

        // Obs input change
        wrap.querySelector('.chk-obs-input').addEventListener('input', (e) => {
            if (!state.marks[item.row]) return;
            state.marks[item.row].obs = e.target.value;
        });

        // Obs mic button
        wrap.querySelector('.chk-obs-mic').addEventListener('click', (e) => {
            e.stopPropagation();
            startObsVoice(item.row, wrap.querySelector('.chk-obs-input'), e.currentTarget);
        });

        return wrap;
    }

    /* ── Toggle X mark ──────────────────────────────────────────────── */
    function toggleMark(rowNum) {
        const wrap = document.getElementById(`wrap_${rowNum}`);
        if (!wrap) return;

        if (state.marks[rowNum] && state.marks[rowNum].estado === 'x') {
            // Remove X
            delete state.marks[rowNum];
            wrap.classList.remove('is-x');
        } else {
            // Add X
            state.marks[rowNum] = { estado: 'x', obs: '' };
            wrap.classList.add('is-x');
            // Focus obs input (solo cuando no está activo el modo voz)
            const obsInput = wrap.querySelector('.chk-obs-input');
            if (obsInput && !state.voiceActive) setTimeout(() => obsInput.focus(), 50);
        }

        updateProgress();
        updateSectionBadge(state.activeSection);
        updateSectionHeader(state.activeSection);
    }

    function setMarkObs(rowNum, text) {
        if (!state.marks[rowNum]) return;
        state.marks[rowNum].obs = text;
        const input = document.querySelector(`.chk-obs-input[data-row="${rowNum}"]`);
        if (input) input.value = text;
    }

    /* ── Update progress counter ─────────────────────────────────────── */
    function updateProgress() {
        const count = Object.keys(state.marks).length;
        const progX = document.getElementById('progX');
        progX.textContent = count;
        progX.classList.remove('bump');
        void progX.offsetWidth; // reflow
        progX.classList.add('bump');
    }

    function updateSectionBadge(sec) {
        const xItems = state.items.filter(i => i.seccion === sec && state.marks[i.row] && state.marks[i.row].estado === 'x');
        const badgeId = `secBadgeX_${sec.replace(/\s+/g,'_')}`;
        const badge = document.getElementById(badgeId);
        if (!badge) return;
        if (xItems.length > 0) {
            badge.textContent = `${xItems.length}✕`;
            badge.classList.add('has-x');
        } else {
            badge.textContent = '';
            badge.classList.remove('has-x');
        }
    }

    function updateSectionHeader(sec) {
        const secItems = state.items.filter(i => i.seccion === sec);
        const xCount = secItems.filter(i => state.marks[i.row] && state.marks[i.row].estado === 'x').length;
        const sub = document.querySelector('#chkSectionHeader .sec-subtitle');
        if (sub) {
            sub.innerHTML = `${secItems.length} ítems${xCount > 0 ? ` · <span style="color:#ef4444">${xCount} con problema</span>` : ''}`;
        }
    }

    function getSecColor(sec) {
        const cls = secClass(sec);
        const map = {
            'sec-estar':   '#8b5cf6',
            'sec-balcon':  '#10b981',
            'sec-pasillo': '#f59e0b',
            'sec-cocina':  '#f97316',
            'sec-bano':    '#3b82f6',
            'sec-dorm1':   '#ec4899',
            'sec-dorm2':   '#f43f5e',
            'sec-default': '#64748b',
        };
        return map[cls] || '#64748b';
    }

    /* ── Top bar buttons ─────────────────────────────────────────────── */
    function initTopbarButtons() {
        document.getElementById('btnBack').addEventListener('click', () => {
            document.getElementById('backOverlay').classList.add('active');
        });

        document.getElementById('btnDescargar').addEventListener('click', exportar);

        document.getElementById('btnVozToggle').addEventListener('click', () => {
            if (state.voiceActive) stopVoice();
            else startVoice();
        });

        document.getElementById('vozBarStop').addEventListener('click', stopVoice);

        document.getElementById('btnNuevo').addEventListener('click', resetAll);
    }

    /* ── Modals ──────────────────────────────────────────────────────── */
    function initModals() {
        document.getElementById('notifClose').addEventListener('click', () => {
            document.getElementById('notifOverlay').classList.remove('active');
        });

        document.getElementById('backBtnConfirm').addEventListener('click', () => {
            document.getElementById('backOverlay').classList.remove('active');
            resetAll();
        });

        document.getElementById('backBtnCancelar').addEventListener('click', () => {
            document.getElementById('backOverlay').classList.remove('active');
        });
    }

    function resetAll() {
        stopVoice();
        state.file = null;
        state.meta = {};
        state.items = [];
        state.marks = {};
        state.sections = [];
        state.activeSection = '';
        // Reset upload form
        const input = document.getElementById('inputFile');
        if (input) input.value = '';
        document.getElementById('upFileSelected').style.display = 'none';
        document.getElementById('btnVerChecklist').disabled = true;
        document.getElementById('upError').style.display = 'none';
        showScreen('screenUpload');
    }

    /* ══════════════════════════════════════════════════════════════════
       EXPORTAR: enviar al backend → descargar
    ══════════════════════════════════════════════════════════════════ */

    async function exportar() {
        if (!state.file) {
            showNotif('error', 'Error', 'No hay archivo para exportar');
            return;
        }

        const btn = document.getElementById('btnDescargar');
        const origHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `<svg class="spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg> Generando...`;

        try {
            const formData = new FormData();
            formData.append('file', state.file);
            formData.append('marks', JSON.stringify(state.marks));

            const resp = await fetch('/api/relevamiento/exportar', {
                method: 'POST',
                body: formData,
                headers: {
                    'X-Plaza': (window.getSession ? window.getSession().plaza : 'par') || 'par'
                }
            });

            if (!resp.ok) {
                const err = await resp.json().catch(() => ({ error: 'Error desconocido' }));
                showNotif('error', 'Error al exportar', err.error || 'No se pudo generar el archivo');
                btn.disabled = false;
                btn.innerHTML = origHtml;
                return;
            }

            // Trigger download
            const blob = await resp.blob();
            const url  = URL.createObjectURL(blob);
            const a    = document.createElement('a');
            a.href     = url;
            a.download = state.meta.filename || 'checklist.xlsx';
            document.body.appendChild(a);
            a.click();
            setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);

            stopVoice();
            showDone();

        } catch (err) {
            console.error(err);
            showNotif('error', 'Error de conexión', 'No se pudo contactar el servidor');
            btn.disabled = false;
            btn.innerHTML = origHtml;
        }
    }

    /* ══════════════════════════════════════════════════════════════════
       PANTALLA 3: DONE
    ══════════════════════════════════════════════════════════════════ */

    function showDone() {
        const xCount  = Object.keys(state.marks).length;
        const okCount = state.items.length - xCount;
        const meta    = state.meta;

        document.getElementById('doneSubtitle').textContent =
            [meta.edificio, meta.unidad].filter(Boolean).join(' — ') || '';

        document.getElementById('doneStats').innerHTML = `
            <div class="done-stat-chip chip-ok" style="animation-delay:0.1s">✓ ${okCount} sin problema</div>
            <div class="done-stat-chip chip-x"  style="animation-delay:0.2s">✕ ${xCount} con problema</div>
            <div class="done-stat-chip"          style="animation-delay:0.3s">📄 ${state.items.length} ítems total</div>
        `;

        showScreen('screenDone');
    }

    /* ══════════════════════════════════════════════════════════════════
       VOICE ENGINE
    ══════════════════════════════════════════════════════════════════ */

    function initVoiceEngine() {
        const SRC = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SRC) {
            document.getElementById('btnVozToggle').title = 'Voz no disponible en este navegador (usar Chrome)';
            document.getElementById('btnVozToggle').style.opacity = '0.4';
            document.getElementById('btnVozToggle').style.cursor = 'not-allowed';
            return;
        }
        state.SR = SRC;
    }

    /* ── Modo voz por comandos libres ────────────────────────────────── */

    /*
     * El usuario habla libremente: "pasillo, tomacorrientes, problema"
     * El sistema identifica: sección → ítem → acción, en cualquier orden
     * dentro del mismo enunciado.
     *
     * Comandos reconocidos:
     *   Sección  : "pasillo", "cocina", "baño", "estar", "balcón", "dormitorio"
     *   Acción   : "problema" / "falla" / "mal" / "roto"  → marca X al ítem actual
     *              "quitar" / "borrar"                     → quita la X
     *              "siguiente"                             → avanza al próximo ítem
     *              "parar" / "fin" / "detener" / "salir"  → sale del modo voz
     *   Ítem     : cualquier otra palabra se usa para buscar el ítem más cercano
     */

    function startVoice() {
        if (!state.SR) {
            showNotif('warning', 'Voz no disponible', 'Usá Chrome o Edge para el modo voz');
            return;
        }
        if (state.items.length === 0) return;

        state.voiceActive = true;
        state.voiceCurrent = null;

        document.getElementById('btnVozToggle').classList.add('voz-active');
        document.getElementById('btnVozLabel').textContent = 'Detener';
        document.getElementById('vozFloatPanel').style.display = 'flex';
        document.getElementById('vozFloatStatus').textContent = 'Escuchando...';
        document.getElementById('vozFloatItem').textContent = 'Decí el ambiente y el ítem';
        document.getElementById('vozFloatProgress').textContent = '';

        startContinuousListen();
    }

    function stopVoice() {
        state.voiceActive = false;
        state.voiceCurrent = null;
        if (state.recognition) {
            try { state.recognition.abort(); } catch (e) {}
            state.recognition = null;
        }
        document.getElementById('btnVozToggle').classList.remove('voz-active');
        document.getElementById('btnVozLabel').textContent = 'Voz';
        document.getElementById('vozFloatPanel').style.display = 'none';
        document.querySelectorAll('.voice-current').forEach(el => el.classList.remove('voice-current'));
    }

    /* ── Reconocimiento continuo (reinicia automáticamente) ──────────── */
    function startContinuousListen() {
        if (!state.voiceActive || !state.SR || state.obsActive) return;
        if (state.recognition) {
            try { state.recognition.abort(); } catch (e) {}
        }

        const rec = new state.SR();
        rec.lang = 'es-AR';
        rec.continuous = false;
        rec.interimResults = false;
        state.recognition = rec;

        rec.onresult = (e) => {
            const txt = e.results[0][0].transcript;
            parseVoiceCommand(txt);
        };

        rec.onerror = () => {
            if (state.voiceActive && !state.obsActive) setTimeout(startContinuousListen, 300);
        };

        rec.onend = () => {
            if (state.voiceActive && !state.obsActive) setTimeout(startContinuousListen, 200);
        };

        try { rec.start(); } catch (e) {}
    }

    /* ── Parsear enunciado del usuario ───────────────────────────────── */
    function parseVoiceCommand(transcript) {
        if (!state.voiceActive) return;

        const t = normStr(transcript);
        document.getElementById('vozFloatItem').textContent = `"${transcript}"`;
        document.getElementById('vozFloatStatus').textContent = 'Procesando...';

        // Detectar intenciones
        const hasParar    = /\b(parar|detener|fin|salir|stop)\b/.test(t);
        const hasProblema = /\b(problema|falla|fallando|mal|roto|rota|sucio|sucia|rajado|rajada)\b/.test(t) || /^x$/.test(t.trim());
        const hasQuitar   = /\b(quitar|borrar|desmarcar|sacar)\b/.test(t);
        const hasSiguiente = /\b(siguiente|proximo|proxima|continuar|saltear)\b/.test(t);

        if (hasParar) { stopVoice(); return; }

        // Detectar sección
        const sec = findMatchingSection(t);
        if (sec) navigateVoiceSection(sec);

        // Detectar ítem (quitando palabras de acción para no confundir la búsqueda)
        const itemText = t
            .replace(/\b(problema|falla|fallando|mal|roto|rota|sucio|sucia|rajado|rajada|siguiente|proximo|proxima|quitar|borrar|desmarcar|sacar|continuar|saltear)\b/g, '')
            .trim();
        if (itemText.length > 2) {
            const item = findMatchingItem(itemText);
            if (item) highlightVoiceItem(item);
        }

        // Aplicar acción
        if (hasProblema && state.voiceCurrent !== null) {
            if (!state.marks[state.voiceCurrent] || state.marks[state.voiceCurrent].estado !== 'x') {
                toggleMark(state.voiceCurrent);
            }
        } else if (hasQuitar && state.voiceCurrent !== null) {
            if (state.marks[state.voiceCurrent] && state.marks[state.voiceCurrent].estado === 'x') {
                toggleMark(state.voiceCurrent);
            }
        }

        if (hasSiguiente) goToNextVoiceItem();

        setTimeout(() => {
            if (state.voiceActive) document.getElementById('vozFloatStatus').textContent = 'Escuchando...';
        }, 700);
    }

    /* ── Navegar a sección por voz ───────────────────────────────────── */
    function navigateVoiceSection(sec) {
        if (sec === state.activeSection) return;
        state.activeSection = sec;
        document.querySelectorAll('.chk-section-pill').forEach(p => {
            p.classList.toggle('active', p.dataset.section === sec);
        });
        renderItems(sec);
        state.voiceCurrent = null;
        document.querySelectorAll('.voice-current').forEach(el => el.classList.remove('voice-current'));
        document.getElementById('vozFloatItem').textContent = sec;
    }

    /* ── Resaltar ítem por voz ───────────────────────────────────────── */
    function highlightVoiceItem(item) {
        document.querySelectorAll('.voice-current').forEach(el => el.classList.remove('voice-current'));
        if (item.seccion !== state.activeSection) navigateVoiceSection(item.seccion);
        state.voiceCurrent = item.row;
        const wrap = document.getElementById(`wrap_${item.row}`);
        if (wrap) {
            wrap.classList.add('voice-current');
            wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        const label = [item.inconveniente, item.detalle].filter(Boolean).join(' · ');
        document.getElementById('vozFloatItem').textContent = label || item.item;
    }

    /* ── Avanzar al próximo ítem ─────────────────────────────────────── */
    function goToNextVoiceItem() {
        const sectionItems = state.items.filter(i => i.seccion === state.activeSection);
        if (sectionItems.length === 0) return;
        if (state.voiceCurrent === null) {
            highlightVoiceItem(sectionItems[0]);
            return;
        }
        const idx = sectionItems.findIndex(i => i.row === state.voiceCurrent);
        if (idx >= 0 && idx < sectionItems.length - 1) {
            highlightVoiceItem(sectionItems[idx + 1]);
        }
    }

    /* ── Buscar sección coincidente ──────────────────────────────────── */
    function findMatchingSection(text) {
        let best = null;
        let bestScore = 0;
        for (const sec of state.sections) {
            const secWords = normStr(sec).split(/\s+/).filter(w => w.length > 2);
            const score = secWords.filter(w => text.includes(w)).length;
            if (score > bestScore) { bestScore = score; best = sec; }
        }
        return bestScore > 0 ? best : null;
    }

    /* ── Buscar ítem coincidente (fuzzy por palabras) ────────────────── */
    function findMatchingItem(text) {
        const words = text.split(/\s+/).filter(w => w.length > 3);
        if (words.length === 0) return null;

        let best = null;
        let bestScore = 0;

        // Primero buscar en la sección activa, luego en todo
        const pools = [
            state.items.filter(i => i.seccion === state.activeSection),
            state.items,
        ];

        for (const pool of pools) {
            for (const item of pool) {
                const itemNorm = normStr([item.item, item.inconveniente, item.detalle].join(' '));
                const score = words.filter(w => itemNorm.includes(w)).length;
                if (score > bestScore) { bestScore = score; best = item; }
            }
            if (bestScore > 0) break;
        }

        return bestScore > 0 ? best : null;
    }

    /* ── Normalizar string para comparación ─────────────────────────── */
    function normStr(s) {
        return (s || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')  // quitar acentos
            .replace(/[^a-z0-9\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    /* ── Voice para obs individual (mic en cada item) ─────────────────── */
    function startObsVoice(rowNum, inputEl, micBtn) {
        if (!state.SR) {
            showNotif('warning', 'Voz no disponible', 'Usá Chrome o Edge');
            return;
        }
        if (state.obsRecognition) {
            try { state.obsRecognition.stop(); } catch (e) {}
        }

        // Pausar el listener continuo para liberar el mic
        state.obsActive = true;
        if (state.recognition) {
            try { state.recognition.abort(); } catch (e) {}
            state.recognition = null;
        }

        micBtn.classList.add('listening');
        const rec = new state.SR();
        rec.lang = 'es-AR';
        rec.continuous = false;
        rec.interimResults = false;
        state.obsRecognition = rec;

        let done = false;
        function finish(txt) {
            if (done) return;
            done = true;
            state.obsActive = false;
            micBtn.classList.remove('listening');
            if (txt && txt.trim()) {
                inputEl.value = txt.trim();
                if (state.marks[rowNum]) {
                    state.marks[rowNum].obs = txt.trim();
                }
            }
            // Reanudar listener continuo si el modo voz sigue activo
            if (state.voiceActive) setTimeout(startContinuousListen, 300);
        }

        rec.onresult = (e) => finish(e.results[0][0].transcript);
        rec.onerror  = () => finish('');
        rec.onend    = () => finish('');
        rec.start();
        setTimeout(() => { try { rec.stop(); } catch (e) {} finish(''); }, 8000);
    }

    /* ── Escape helpers ──────────────────────────────────────────────── */
    function escHtml(s) {
        return String(s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function escAttr(s) {
        return String(s || '').replace(/"/g, '&quot;');
    }

})();
