var chartInstances = {};

document.addEventListener('DOMContentLoaded', function() {
    // Cargar nombre de usuario desde sesión
    var session = JSON.parse(localStorage.getItem('pilay_session') || '{}');
    document.querySelector('.user-name').textContent = session.nombre || 'Super Administrador';

    cargarEdificios();
    cargarEstados();
    cargarEstadisticas();

    document.getElementById('btnActualizar').addEventListener('click', function() { cargarEstadisticas(); });
    document.getElementById('selectPeriodo').addEventListener('change', function() { cargarEstadisticas(); });
    document.getElementById('selectEdificioFiltro').addEventListener('change', function() { cargarEstadisticas(); });
    document.getElementById('selectEstadoFiltro').addEventListener('change', function() { cargarEstadisticas(); });

    var now = new Date();
    document.getElementById('footerText').textContent = 'Pilay ' + now.getFullYear() + ' | Dashboard generado el ' + now.toLocaleDateString('es-AR') + ' ' + now.toLocaleTimeString('es-AR');
});

function cargarEstados() {
    fetch('/api/catalogos/estados').then(function(r) { return r.json(); }).then(function(data) {
        if (!data.ok) return;
        var sel = document.getElementById('selectEstadoFiltro');
        data.estados.filter(function(e) { return !e.est_calculado; }).forEach(function(e) {
            var opt = document.createElement('option');
            opt.value = e.est_valor;
            opt.textContent = e.est_nombre;
            sel.appendChild(opt);
        });
    }).catch(function() {});
}

function cargarEdificios() {
    fetch('/api/admin/estadisticas/edificios').then(function(r) { return r.json(); }).then(function(data) {
        if (!data.ok) return;
        var sel = document.getElementById('selectEdificioFiltro');
        data.edificios.forEach(function(e) {
            var opt = document.createElement('option');
            opt.value = e.edi_id;
            opt.textContent = e.edi_nombre;
            sel.appendChild(opt);
        });
    });
}

function cargarEstadisticas() {
    var periodo = document.getElementById('selectPeriodo').value;
    var edificio = document.getElementById('selectEdificioFiltro').value;
    var estado = document.getElementById('selectEstadoFiltro').value;

    document.getElementById('loadingOverlay').classList.remove('hidden');
    document.getElementById('subtituloPeriodo').textContent = 'Cargando datos...';

    var url = '/api/admin/estadisticas?periodo=' + periodo + '&edificio=' + edificio + '&estado=' + estado;

    fetch(url).then(function(r) { return r.json(); }).then(function(d) {
        document.getElementById('loadingOverlay').classList.add('hidden');
        if (!d.ok) { alert('Error: ' + (d.error || 'Error desconocido')); return; }

        document.getElementById('subtituloPeriodo').textContent = 'Datos en tiempo real - Periodo seleccionado: ultimos ' + periodo + ' dias';

        // Cards
        var total = d.totalReclamos || 0;
        var enP = d.enProceso || 0;
        var fin = d.finalizados || 0;
        var des = d.desestimados || 0;
        var tp = d.tiempoPromedio || 0;

        document.getElementById('totalReclamos').textContent = total;
        document.getElementById('enProceso').textContent = enP;
        document.getElementById('finalizados').textContent = fin;
        document.getElementById('tiempoPromedio').textContent = tp;
        document.getElementById('enProcesoPct').textContent = total > 0 ? (((enP / total) * 100).toFixed(1) + '% del total') : '0%';
        document.getElementById('finalizadosPct').textContent = total > 0 ? (((fin / total) * 100).toFixed(1) + '% del total') : '0%';

        // Metricas
        var tasaCierre = total > 0 ? ((fin / total) * 100).toFixed(1) : 0;
        var tasaDes = total > 0 ? ((des / total) * 100).toFixed(1) : 0;
        var eficiencia = total > 0 ? (((fin * 100 + (total - enP) * 50) / total)).toFixed(1) : 0;

        document.getElementById('metricTasaCierre').textContent = tasaCierre + '%';
        document.getElementById('barTasaCierre').style.width = tasaCierre + '%';
        document.getElementById('metricDesestimados').textContent = tasaDes + '%';
        document.getElementById('barDesestimados').style.width = tasaDes + '%';
        document.getElementById('metricTiempo').textContent = tp + ' dias';
        document.getElementById('barTiempo').style.width = Math.min(100, Math.max(0, 100 - (tp * 2))) + '%';
        document.getElementById('metricEficiencia').textContent = Math.min(100, eficiencia) + '%';
        document.getElementById('barEficiencia').style.width = Math.min(100, eficiencia) + '%';

        // Tablas
        var tbEdif = document.getElementById('tablaEdificios');
        tbEdif.innerHTML = (d.edificiosDetalle || []).map(function(e) {
            return '<tr><td><strong>' + esc(e.nombre) + '</strong></td><td>' + e.total + '</td>' +
                '<td><span class="badge badge-warning">' + e.proceso + '</span></td>' +
                '<td><span class="badge badge-success">' + e.finalizados + '</span></td>' +
                '<td>' + e.tiempo + ' dias</td></tr>';
        }).join('') || '<tr><td colspan="5" style="text-align:center;color:#9ca3af;">Sin datos</td></tr>';

        var tbAnt = document.getElementById('tablaAntiguos');
        tbAnt.innerHTML = (d.reclamosAntiguos || []).map(function(r) {
            var badgeDias = r.dias > 30 ? 'badge-danger' : 'badge-warning';
            var badgePrio = r.prioridad === 'Alta' ? 'badge-danger' : (r.prioridad === 'Media' ? 'badge-warning' : 'badge-success');
            return '<tr><td><a href="/superadmin/detalle-reclamo?id=' + r.id + '" class="link-reclamo">#' + r.id + '</a></td>' +
                '<td>' + esc(r.edificio) + '</td>' +
                '<td><span class="badge ' + badgeDias + '">' + r.dias + ' dias</span></td>' +
                '<td><span class="badge ' + badgePrio + '">' + esc(r.prioridad) + '</span></td>' +
                '<td>' + esc(r.grupo) + '</td></tr>';
        }).join('') || '<tr><td colspan="5" style="text-align:center;color:#9ca3af;">Sin datos</td></tr>';

        // Graficos
        renderCharts(d);

    }).catch(function(err) {
        document.getElementById('loadingOverlay').classList.add('hidden');
        console.error(err);
        alert('Error al cargar estadisticas');
    });
}

function esc(t) { var d = document.createElement('div'); d.textContent = t || ''; return d.innerHTML; }

function destroyChart(id) {
    if (chartInstances[id]) { chartInstances[id].destroy(); delete chartInstances[id]; }
}

function renderCharts(d) {
    var colores5 = ['rgba(127,86,217,0.7)', 'rgba(20,184,166,0.7)', 'rgba(255,176,32,0.7)', 'rgba(249,112,102,0.7)', 'rgba(101,116,139,0.7)'];
    var bordes5 = ['#7F56D9', '#14B8A6', '#FFB020', '#F97066', '#65748B'];
    var coloresEstado = ['#FFB020', '#14B8A6', '#F97066', '#7F56D9'];

    // 1. Evolucion Mensual
    destroyChart('chartEvolucionMensual');
    var meses = (d.evolucionMensual.meses || []).slice().reverse();
    var nuevos = (d.evolucionMensual.nuevos || []).slice().reverse();
    var cerrados = (d.evolucionMensual.cerrados || []).slice().reverse();
    var ctx1 = document.getElementById('chartEvolucionMensual').getContext('2d');
    chartInstances['chartEvolucionMensual'] = new Chart(ctx1, {
        type: 'line',
        data: {
            labels: meses,
            datasets: [
                { label: 'Nuevos', data: nuevos, borderColor: '#7F56D9', backgroundColor: 'rgba(127,86,217,0.1)', borderWidth: 2, fill: true, tension: 0.4 },
                { label: 'Cerrados', data: cerrados, borderColor: '#14B8A6', backgroundColor: 'rgba(20,184,166,0.1)', borderWidth: 2, fill: true, tension: 0.4 }
            ]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
    });

    // 2. Distribucion Estado
    destroyChart('chartDistribucionEstado');
    var ctx2 = document.getElementById('chartDistribucionEstado').getContext('2d');
    if (d.distribucionEstado.labels.length > 0) {
        chartInstances['chartDistribucionEstado'] = new Chart(ctx2, {
            type: 'doughnut',
            data: { labels: d.distribucionEstado.labels, datasets: [{ data: d.distribucionEstado.datos, backgroundColor: coloresEstado, borderWidth: 1 }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
        });
    }

    // 3. Por Edificio
    destroyChart('chartPorEdificio');
    var ctx3 = document.getElementById('chartPorEdificio').getContext('2d');
    if (d.porEdificio.labels.length > 0) {
        chartInstances['chartPorEdificio'] = new Chart(ctx3, {
            type: 'bar',
            data: { labels: d.porEdificio.labels, datasets: [{ label: 'Reclamos', data: d.porEdificio.datos, backgroundColor: colores5, borderColor: bordes5, borderWidth: 1 }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
        });
    }

    // 4. Por Rubro
    destroyChart('chartPorRubro');
    var ctx4 = document.getElementById('chartPorRubro').getContext('2d');
    if (d.porRubro.labels.length > 0) {
        chartInstances['chartPorRubro'] = new Chart(ctx4, {
            type: 'bar',
            data: { labels: d.porRubro.labels, datasets: [{ label: 'Cantidad', data: d.porRubro.datos, backgroundColor: 'rgba(20,184,166,0.7)', borderColor: '#14B8A6', borderWidth: 1 }] },
            options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true } } }
        });
    }

    // 5. Tiempo Resolucion
    destroyChart('chartTiempoResolucion');
    var ctx5 = document.getElementById('chartTiempoResolucion').getContext('2d');
    if (d.tiempoResolucion.labels.length > 0) {
        chartInstances['chartTiempoResolucion'] = new Chart(ctx5, {
            type: 'bar',
            data: { labels: d.tiempoResolucion.labels, datasets: [{ label: 'Reclamos', data: d.tiempoResolucion.datos, backgroundColor: colores5 }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
        });
    }
}
