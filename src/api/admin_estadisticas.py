"""
Blueprint: Admin - Estadísticas Dashboard
GET /api/admin/estadisticas
GET /api/admin/estadisticas/edificios  (para el filtro select)
"""
from flask import Blueprint, request, jsonify
from src.database.connection import get_db_for_request, require_plaza

admin_estadisticas_bp = Blueprint('admin_estadisticas', __name__, url_prefix='/api/admin/estadisticas')


@admin_estadisticas_bp.route('', methods=['GET'])
@require_plaza
def get_estadisticas():
    periodo = int(request.args.get('periodo', 90))
    edificio = request.args.get('edificio', 'todos')
    estado = request.args.get('estado', 'todos')
    certificacion = request.args.get('certificacion', 'todos')

    conn, plaza = get_db_for_request()
    try:
        where = ["pro_visible = '1'"]
        params = []

        where.append("pro_dia_creado >= DATE_SUB(CURDATE(), INTERVAL %s DAY)")
        params.append(periodo)

        if edificio != 'todos':
            where.append("pro_edificio = %s")
            params.append(edificio)

        if estado == 'analisis':
            where.append("pro_estado = 1")
        elif estado == 'en_proceso':
            where.append("pro_estado = 2")
        elif estado == 'desestimado':
            where.append("pro_estado = 3")
        elif estado == 'finalizado' or estado == 'cerrado':
            where.append("pro_estado = 4")

        if certificacion == 'si':
            where.append("pro_certi = 1")
        elif certificacion == 'no':
            where.append("(pro_certi = 0 OR pro_certi IS NULL)")

        where_sql = " AND ".join(where)

        with conn.cursor() as cursor:
            # Stats básicas
            cursor.execute(f"""
                SELECT
                    COUNT(*) as total,
                    SUM(CASE WHEN pro_estado IN (1, 2) THEN 1 ELSE 0 END) as en_proceso,
                    SUM(CASE WHEN pro_estado = 4 THEN 1 ELSE 0 END) as finalizados,
                    SUM(CASE WHEN pro_estado = 3 THEN 1 ELSE 0 END) as desestimados,
                    AVG(GREATEST(0, DATEDIFF(COALESCE(pro_dia_fin, CURDATE()), COALESCE(pro_dia_creado, pro_dia_ini)))) as tiempo_promedio
                FROM problema WHERE {where_sql}
            """, params)
            stats = cursor.fetchone()

            # Evolución mensual
            cursor.execute(f"""
                SELECT DATE_FORMAT(pro_dia_creado, '%%Y-%%m') as mes,
                       COUNT(*) as nuevos,
                       SUM(CASE WHEN pro_dia_fin IS NOT NULL THEN 1 ELSE 0 END) as cerrados
                FROM problema WHERE {where_sql}
                GROUP BY DATE_FORMAT(pro_dia_creado, '%%Y-%%m')
                ORDER BY mes DESC LIMIT 12
            """, params)
            evolucion = cursor.fetchall()

            # Distribución por estado
            cursor.execute(f"""
                SELECT
                    CASE
                        WHEN pro_estado = 1 THEN 'En análisis'
                        WHEN pro_estado = 2 THEN 'En proceso'
                        WHEN pro_estado = 3 THEN 'Desestimados'
                        WHEN pro_estado = 4 THEN 'Finalizados'
                        ELSE 'Otros'
                    END as estado,
                    COUNT(*) as cantidad
                FROM problema WHERE {where_sql}
                GROUP BY estado
            """, params)
            distribucion = cursor.fetchall()

            # Por edificio (top 5)
            cursor.execute(f"""
                SELECT e.edi_nombre as edificio, COUNT(*) as total,
                       SUM(CASE WHEN p.pro_estado IN (1, 2) THEN 1 ELSE 0 END) as en_proceso,
                       SUM(CASE WHEN p.pro_estado = 4 THEN 1 ELSE 0 END) as finalizados,
                       AVG(GREATEST(0, DATEDIFF(COALESCE(p.pro_dia_fin, CURDATE()), COALESCE(p.pro_dia_creado, p.pro_dia_ini)))) as tiempo_promedio
                FROM problema p
                JOIN edificio e ON p.pro_edificio = e.edi_id
                WHERE {where_sql.replace('pro_', 'p.pro_')}
                GROUP BY e.edi_id, e.edi_nombre
                ORDER BY total DESC LIMIT 5
            """, params)
            edificios_detalle = cursor.fetchall()

            # Top rubros
            cursor.execute(f"""
                SELECT r.rubro_nombre as rubro, COUNT(*) as cantidad
                FROM problema p
                JOIN rubro r ON p.pro_rubro = r.rubro_id
                WHERE {where_sql.replace('pro_', 'p.pro_')}
                GROUP BY r.rubro_id, r.rubro_nombre
                ORDER BY cantidad DESC LIMIT 7
            """, params)
            rubros = cursor.fetchall()

            # Tiempo de resolución
            cursor.execute(f"""
                SELECT
                    CASE
                        WHEN DATEDIFF(pro_dia_fin, pro_dia_creado) < 3 THEN '< 3 dias'
                        WHEN DATEDIFF(pro_dia_fin, pro_dia_creado) BETWEEN 3 AND 7 THEN '3-7 dias'
                        WHEN DATEDIFF(pro_dia_fin, pro_dia_creado) BETWEEN 8 AND 15 THEN '8-15 dias'
                        WHEN DATEDIFF(pro_dia_fin, pro_dia_creado) BETWEEN 16 AND 30 THEN '16-30 dias'
                        ELSE '> 30 dias'
                    END as rango,
                    COUNT(*) as cantidad
                FROM problema
                WHERE pro_dia_fin IS NOT NULL AND {where_sql}
                GROUP BY rango
                ORDER BY MIN(DATEDIFF(pro_dia_fin, pro_dia_creado))
            """, params)
            tiempo_resolucion = cursor.fetchall()

            # Reclamos más antiguos en proceso
            cursor.execute(f"""
                SELECT p.pro_id, e.edi_nombre,
                       DATEDIFF(CURDATE(), p.pro_dia_creado) as dias,
                       COALESCE(p.pro_prioridad, 'Media') as prioridad,
                       COALESCE(g.grupo_nombre, 'Sin asignar') as grupo
                FROM problema p
                LEFT JOIN edificio e ON p.pro_edificio = e.edi_id
                LEFT JOIN grupo g ON p.pro_grupo_usuario = g.grupo_id
                WHERE p.pro_estado IN (1, 2) AND {where_sql.replace('pro_', 'p.pro_')}
                ORDER BY p.pro_dia_creado ASC LIMIT 5
            """, params)
            antiguos = cursor.fetchall()

        total = stats['total'] or 0
        en_proceso = stats['en_proceso'] or 0
        finalizados = stats['finalizados'] or 0
        desestimados = stats['desestimados'] or 0
        tiempo_promedio = round(float(stats['tiempo_promedio'] or 0), 1)

        return jsonify({
            'ok': True,
            'totalReclamos': total,
            'enProceso': en_proceso,
            'finalizados': finalizados,
            'desestimados': desestimados,
            'tiempoPromedio': tiempo_promedio,
            'evolucionMensual': {
                'meses': [r['mes'] for r in evolucion],
                'nuevos': [r['nuevos'] for r in evolucion],
                'cerrados': [r['cerrados'] for r in evolucion]
            },
            'distribucionEstado': {
                'labels': [r['estado'] for r in distribucion],
                'datos': [r['cantidad'] for r in distribucion]
            },
            'porEdificio': {
                'labels': [r['edificio'] for r in edificios_detalle],
                'datos': [r['total'] for r in edificios_detalle]
            },
            'edificiosDetalle': [{
                'nombre': r['edificio'],
                'total': r['total'],
                'proceso': r['en_proceso'],
                'finalizados': r['finalizados'],
                'tiempo': round(float(r['tiempo_promedio'] or 0), 1)
            } for r in edificios_detalle],
            'porRubro': {
                'labels': [r['rubro'] for r in rubros],
                'datos': [r['cantidad'] for r in rubros]
            },
            'tiempoResolucion': {
                'labels': [r['rango'] for r in tiempo_resolucion],
                'datos': [r['cantidad'] for r in tiempo_resolucion]
            },
            'reclamosAntiguos': [{
                'id': r['pro_id'],
                'edificio': r['edi_nombre'] or '-',
                'dias': r['dias'],
                'prioridad': r['prioridad'],
                'grupo': r['grupo']
            } for r in antiguos]
        })

    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@admin_estadisticas_bp.route('/edificios', methods=['GET'])
@require_plaza
def get_edificios_lista():
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT edi_id, edi_nombre FROM edificio ORDER BY edi_nombre")
            edificios = cursor.fetchall()
        return jsonify({'ok': True, 'edificios': edificios})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()
