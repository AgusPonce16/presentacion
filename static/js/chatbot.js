/**
 * Chatbot Widget Flotante - PILAY Post-Entrega
 * Consume SSE streaming desde POST /api/chatbot/mensaje
 */
(function () {
    'use strict';

    // Historial de mensajes (se resetea al recargar la página)
    let messages = [];
    let isStreaming = false;

    // --- DOM refs ---
    const fab = document.getElementById('chatbotFab');
    const panel = document.getElementById('chatbotPanel');
    const closeBtn = document.getElementById('chatbotClose');
    const messagesEl = document.getElementById('chatbotMessages');
    const input = document.getElementById('chatbotInput');
    const sendBtn = document.getElementById('chatbotSend');

    if (!fab || !panel) return; // Widget no presente en esta página

    // --- Toggle panel ---
    fab.addEventListener('click', function () {
        panel.classList.toggle('open');
        if (panel.classList.contains('open')) {
            input.focus();
            scrollToBottom();
        }
    });

    closeBtn.addEventListener('click', function () {
        panel.classList.remove('open');
    });

    // Cerrar al hacer clic fuera
    document.addEventListener('click', function (e) {
        if (panel.classList.contains('open') &&
            !panel.contains(e.target) &&
            e.target !== fab) {
            panel.classList.remove('open');
        }
    });

    // --- Enviar con Enter ---
    input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey && !isStreaming) {
            e.preventDefault();
            sendMessage();
        }
    });

    sendBtn.addEventListener('click', function () {
        if (!isStreaming) sendMessage();
    });

    // --- Enviar mensaje ---
    function sendMessage() {
        const text = input.value.trim();
        if (!text) return;

        input.value = '';
        appendBubble('user', text);
        messages.push({ role: 'user', content: text });

        setLoading(true);

        const assistantBubble = appendBubble('assistant', '...', true);

        // Obtener rol desde sesión
        const session = (typeof getSession === 'function') ? getSession() : null;
        const rol = session && session.rol ? session.rol : 'admin';

        // Consumir SSE via fetch + ReadableStream (permite POST con body)
        fetchSSE('/api/chatbot/mensaje', { messages, rol }, assistantBubble);
    }

    function fetchSSE(url, body, bubbleEl) {
        let accumulatedText = '';

        fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Plaza': getPlazaHeader()
            },
            body: JSON.stringify(body)
        })
        .then(function (response) {
            if (!response.ok) {
                throw new Error('Error ' + response.status);
            }
            const reader = response.body.getReader();
            const decoder = new TextDecoder();

            function read() {
                return reader.read().then(function ({ done, value }) {
                    if (done) {
                        finishStreaming(bubbleEl, accumulatedText);
                        return;
                    }

                    const chunk = decoder.decode(value, { stream: true });
                    const lines = chunk.split('\n');

                    for (const line of lines) {
                        if (!line.startsWith('data: ')) continue;
                        const data = line.slice(6);
                        if (data === '[DONE]') {
                            finishStreaming(bubbleEl, accumulatedText);
                            return;
                        }
                        if (data.startsWith('[ERROR]')) {
                            bubbleEl.textContent = 'Error: ' + data.slice(8);
                            bubbleEl.classList.remove('typing');
                            setLoading(false);
                            return;
                        }
                        // Revertir el escape de saltos de línea
                        accumulatedText += data.replace(/\\n/g, '\n');
                        bubbleEl.textContent = accumulatedText;
                        scrollToBottom();
                    }

                    return read();
                });
            }

            return read();
        })
        .catch(function (err) {
            bubbleEl.textContent = 'No se pudo conectar con el asistente.';
            bubbleEl.classList.remove('typing');
            setLoading(false);
            console.error('[Chatbot]', err);
        });
    }

    function finishStreaming(bubbleEl, text) {
        bubbleEl.textContent = text || '(Sin respuesta)';
        bubbleEl.classList.remove('typing');
        if (text) {
            messages.push({ role: 'assistant', content: text });
        }
        setLoading(false);
        scrollToBottom();
    }

    // --- Helpers ---
    function appendBubble(role, text, isTyping) {
        const div = document.createElement('div');
        div.className = 'chatbot-bubble ' + role + (isTyping ? ' typing' : '');
        div.textContent = text;
        messagesEl.appendChild(div);
        scrollToBottom();
        return div;
    }

    function scrollToBottom() {
        messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function setLoading(loading) {
        isStreaming = loading;
        input.disabled = loading;
        sendBtn.disabled = loading;
    }

    function getPlazaHeader() {
        try {
            const session = JSON.parse(localStorage.getItem('pilay_session') || '{}');
            return session.plaza || '';
        } catch (e) {
            return '';
        }
    }

})();
