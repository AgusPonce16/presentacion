"""
Blueprint: Admin/SuperAdmin - Gestión de Reclamos
GET  /api/admin/reclamos
GET  /api/admin/reclamos/papelera
POST /api/admin/reclamos/<id>/eliminar
POST /api/admin/reclamos/<id>/restaurar
PUT  /api/admin/reclamos/<id>/config
POST /api/admin/reclamos/<id>/derivar
POST /api/admin/reclamos/<id>/aceptar
POST /api/admin/reclamos/<id>/reasignar
PUT  /api/admin/reclamos/<id>/certificacion
"""
from flask import Blueprint, request, jsonify, current_app
from src.database.connection import get_db_for_request, require_plaza

admin_reclamos_bp = Blueprint('admin_reclamos', __name__, url_prefix='/api/admin/reclamos')


@admin_reclamos_bp.route('', methods=['GET'])
@require_plaza
def get_admin_reclamos():
    page = int(request.args.get('page', 1))
    limit = int(request.args.get('limit', 25))
    estado = request.args.get('estado', '')
    anio = request.args.get('anio', '')
    search = request.args.get('search', '')
    grupo = request.args.get('grupo', '')
    export = request.args.get('export', '') == 'true'

    offset = (page - 1) * limit
    conn, plaza = get_db_for_request()
    try:
        where = ["p.pro_visible = '1'"]
        params = []

        # Resolver filtro de estado desde tabla estados (evita hardcodeo de IDs)
        with conn.cursor() as cursor:
            cursor.execute("SELECT est_id, est_valor FROM estados WHERE est_calculado = 0")
            estados_rows = cursor.fetchall()
        estados_lookup = {row['est_valor']: row['est_id'] for row in estados_rows}
        desestimado_id = estados_lookup.get('desestimado', 3)

        # Determinar nivel y grupo del usuario que hace la request
        username = request.headers.get('X-Username', '')
        user_level = None
        user_grupo_id = None   # INT (grupo_id real)
        if username:
            with conn.cursor() as cursor:
                cursor.execute(
                    "SELECT adm_level_id, adm_grupo FROM admin WHERE adm_user = %s LIMIT 1",
                    (username,)
                )
                user_row = cursor.fetchone()
            if user_row:
                user_level = user_row['adm_level_id']
                # adm_grupo puede almacenar el ID numérico O el nombre del grupo
                raw_grupo = user_row['adm_grupo']
                if raw_grupo:
                    try:
                        # Si es un número → es el grupo_id directamente
                        user_grupo_id = int(raw_grupo)
                    except (ValueError, TypeError):
                        # Es un nombre → buscar el ID
                        with conn.cursor() as cursor:
                            cursor.execute(
                                "SELECT grupo_id FROM grupo WHERE grupo_nombre = %s LIMIT 1",
                                (raw_grupo,)
                            )
                            grow = cursor.fetchone()
                        if grow:
                            user_grupo_id = grow['grupo_id']

        # Filtro de grupo según nivel del usuario
        if user_level in (1, 4):
            # SuperAdmin / Encargado: ven todo; filtro grupo por query param es opcional
            if grupo:
                if grupo == '__none__':
                    where.append("1 = 0")
                else:
                    with conn.cursor() as cursor:
                        cursor.execute("SELECT grupo_id FROM grupo WHERE grupo_nombre = %s LIMIT 1", (grupo,))
                        grow = cursor.fetchone()
                    if grow:
                        where.append("p.pro_grupo_usuario = %s")
                        params.append(grow['grupo_id'])
                    else:
                        where.append("1 = 0")
        else:
            # Admin u otros niveles no-user: filtrar por su grupo
            if user_grupo_id:
                where.append("p.pro_grupo_usuario = %s")
                params.append(user_grupo_id)
            else:
                # Sin grupo asignado → no ve ningún reclamo
                where.append("1 = 0")

        if estado and estado != 'todos':
            est_id = estados_lookup.get(estado)
            if est_id is not None:
                where.append("p.pro_estado = %s")
                params.append(est_id)
            else:
                where.append("p.pro_estado != %s")
                params.append(desestimado_id)
        else:
            # Sin filtro de estado: ocultar desestimados de la lista principal
            where.append("p.pro_estado != %s")
            params.append(desestimado_id)

        if anio:
            where.append("YEAR(COALESCE(p.pro_dia_creado, p.pro_dia_ini)) = %s")
            params.append(int(anio))

        if search:
            where.append("""(
                CAST(p.pro_id AS CHAR) LIKE %s OR
                usr.adm_user LIKE %s OR usr.adm_nombre LIKE %s OR usr.adm_apellido LIKE %s OR
                e.edi_nombre LIKE %s OR
                r.rubro_nombre LIKE %s OR
                l.lugar_nombre LIKE %s OR
                s.sector_nombre LIKE %s
            )""")
            sv = f"%{search}%"
            params.extend([sv, sv, sv, sv, sv, sv, sv, sv])

        where_sql = " AND ".join(where)

        with conn.cursor() as cursor:
            cursor.execute(f"""
                SELECT COUNT(*) as total FROM problema p
                LEFT JOIN edificio e ON p.pro_edificio = e.edi_id
                LEFT JOIN rubro r ON p.pro_rubro = r.rubro_id
                LEFT JOIN lugar l ON p.pro_lugar = l.lugar_id
                LEFT JOIN sector s ON p.pro_sector = s.sector_id
                LEFT JOIN admin usr ON usr.adm_id = p.pro_usuario
                WHERE {where_sql}
            """, params)
            total = cursor.fetchone()['total']

        with conn.cursor() as cursor:
            cursor.execute(f"""
                SELECT p.pro_id, p.pro_dia_ini, p.pro_dia_fin, p.pro_dia_creado,
                       p.pro_dia_derivado, p.pro_estado, p.pro_usuario,
                       p.pro_prioridad, p.pro_garantia, p.pro_certi,
                       p.pro_grupo_usuario, p.pro_informe, p.pro_nota, p.pro_leido,
                       p.pro_a_cargo,
                       r.rubro_nombre, l.lugar_nombre, s.sector_nombre, i.item_nombre,
                       e.edi_nombre,
                       g.grupo_nombre
                FROM problema p
                LEFT JOIN rubro r ON p.pro_rubro = r.rubro_id
                LEFT JOIN lugar l ON p.pro_lugar = l.lugar_id
                LEFT JOIN sector s ON p.pro_sector = s.sector_id
                LEFT JOIN item i ON p.pro_item = i.item_id
                LEFT JOIN edificio e ON p.pro_edificio = e.edi_id
                LEFT JOIN grupo g ON p.pro_grupo_usuario = g.grupo_id
                LEFT JOIN admin usr ON usr.adm_id = p.pro_usuario
                WHERE {where_sql}
                ORDER BY p.pro_id DESC
                {'' if export else 'LIMIT %s OFFSET %s'}
            """, params if export else params + [limit, offset])
            reclamos = cursor.fetchall()

        # Enriquecer en batch (evita subqueries correlacionadas lentas y problemas de collation)
        # pro_usuario guarda adm_id (INT), pro_a_cargo guarda adm_user (VARCHAR)
        pro_ids = [r['pro_id'] for r in reclamos]
        usuario_ids = set()   # adm_id integers (de pro_usuario — VARCHAR que guarda adm_id como string)
        cargo_users = set()   # adm_user strings (de pro_a_cargo)
        for r in reclamos:
            if r.get('pro_usuario'):
                try:
                    usuario_ids.add(int(r['pro_usuario']))
                except (ValueError, TypeError):
                    pass
            if r.get('pro_a_cargo'): cargo_users.add(r['pro_a_cargo'])

        chat_map = {}
        archivos_map = {}  # pro_id -> total_archivos count
        usuario_map = {}   # adm_id -> {adm_user, adm_nombre, adm_apellido}
        cargo_map = {}     # adm_user -> {adm_nombre, adm_apellido}

        if pro_ids:
            id_placeholders = ','.join(['%s'] * len(pro_ids))
            with conn.cursor() as cursor:
                cursor.execute(
                    f"""SELECT chat_reclamo_id,
                               COUNT(*) as total_mensajes,
                               SUM(CASE WHEN chat_leido = 0 AND chat_user != ''
                                        AND chat_user NOT LIKE '%%admin%%' THEN 1 ELSE 0 END) as mensajes_no_leidos
                        FROM chat WHERE chat_reclamo_id IN ({id_placeholders})
                        GROUP BY chat_reclamo_id""",
                    pro_ids
                )
                for row in cursor.fetchall():
                    chat_map[row['chat_reclamo_id']] = row

            with conn.cursor() as cursor:
                cursor.execute(
                    f"SELECT arch_reclamo_id, COUNT(*) as total_archivos FROM archivos WHERE arch_reclamo_id IN ({id_placeholders}) GROUP BY arch_reclamo_id",
                    pro_ids
                )
                for row in cursor.fetchall():
                    archivos_map[row['arch_reclamo_id']] = int(row['total_archivos'])

        if usuario_ids:
            uid_placeholders = ','.join(['%s'] * len(usuario_ids))
            with conn.cursor() as cursor:
                cursor.execute(
                    f"SELECT adm_id, adm_user, adm_nombre, adm_apellido FROM admin WHERE adm_id IN ({uid_placeholders})",
                    list(usuario_ids)
                )
                for row in cursor.fetchall():
                    usuario_map[row['adm_id']] = row

        if cargo_users:
            cu_placeholders = ','.join(['%s'] * len(cargo_users))
            with conn.cursor() as cursor:
                cursor.execute(
                    f"SELECT adm_user, adm_nombre, adm_apellido FROM admin WHERE adm_user IN ({cu_placeholders})",
                    list(cargo_users)
                )
                for row in cursor.fetchall():
                    cargo_map[row['adm_user']] = row

        for r in reclamos:
            chat = chat_map.get(r['pro_id'], {})
            r['total_mensajes'] = int(chat.get('total_mensajes') or 0)
            r['mensajes_no_leidos'] = int(chat.get('mensajes_no_leidos') or 0)
            r['total_archivos'] = archivos_map.get(r['pro_id'], 0)
            try:
                uid = int(r['pro_usuario']) if r.get('pro_usuario') else None
            except (ValueError, TypeError):
                uid = None
            u = usuario_map.get(uid, {}) if uid is not None else {}
            r['usuario_username'] = u.get('adm_user', '')
            r['usuario_nombre'] = u.get('adm_nombre', '')
            r['usuario_apellido'] = u.get('adm_apellido', '')
            a = cargo_map.get(r.get('pro_a_cargo') or '', {})
            r['a_cargo_nombre'] = a.get('adm_nombre', '')
            r['a_cargo_apellido'] = a.get('adm_apellido', '')

        with conn.cursor() as cursor:
            cursor.execute("SELECT DISTINCT YEAR(COALESCE(pro_dia_creado, pro_dia_ini)) as anio FROM problema WHERE pro_dia_ini IS NOT NULL OR pro_dia_creado IS NOT NULL ORDER BY anio DESC")
            anios = [r['anio'] for r in cursor.fetchall()]

        return jsonify({
            'ok': True, 'reclamos': reclamos,
            'total': total, 'page': page, 'limit': limit,
            'pages': max(1, (total + limit - 1) // limit),
            'anios': anios
        })
    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error interno del servidor'}), 500
    finally:
        if conn:
            conn.close()

@admin_reclamos_bp.route('/papelera', methods=['GET'])
@require_plaza
def get_papelera():
    grupo = request.args.get('grupo', '')
    conn, plaza = get_db_for_request()
    try:
        level_filter = "a2.adm_level_id IN (1, 2)"

        where = ["p.pro_visible = '0'"]
        params = []
        if grupo:
            where.append("p.pro_grupo_usuario = %s")
            params.append(int(grupo))
        where_sql = " AND ".join(where)

        with conn.cursor() as cursor:
            cursor.execute(f"""
                SELECT p.pro_id, p.pro_dia_ini, p.pro_estado, p.pro_usuario,
                       p.pro_certi, p.pro_grupo_usuario, p.pro_nota, p.pro_informe,
                       e.edi_nombre, g.grupo_nombre,
                       r.re_fecha, r.re_motivo,
                       (SELECT COUNT(*) FROM chat c WHERE c.chat_reclamo_id = p.pro_id) as total_mensajes,
                       (SELECT COUNT(*) FROM chat c WHERE c.chat_reclamo_id = p.pro_id AND c.chat_leido = 0
                        AND c.chat_user != '' AND c.chat_user NOT LIKE '%%admin%%'
                        AND NOT EXISTS (SELECT 1 FROM admin a2 WHERE a2.adm_user = c.chat_user AND {level_filter})
                       ) as mensajes_no_leidos
                FROM problema p
                LEFT JOIN edificio e ON p.pro_edificio = e.edi_id
                LEFT JOIN grupo g ON p.pro_grupo_usuario = g.grupo_id
                LEFT JOIN rechazado r ON r.re_pro_id = p.pro_id
                WHERE {where_sql}
                ORDER BY p.pro_id DESC
            """, params)
            reclamos = cursor.fetchall()
        return jsonify({'ok': True, 'reclamos': reclamos})
    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error interno del servidor'}), 500
    finally:
        if conn:
            conn.close()


@admin_reclamos_bp.route('/<int:reclamo_id>/eliminar', methods=['POST'])
@require_plaza
def eliminar_reclamo(reclamo_id):
    data = request.get_json()
    motivo = (data.get('motivo', '') if data else '').strip()
    usuario = (data.get('usuario', '') if data else '').strip()

    if not motivo:
        return jsonify({'ok': False, 'error': 'El motivo es obligatorio'}), 400

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("UPDATE problema SET pro_visible = '0' WHERE pro_id = %s", (reclamo_id,))
            cursor.execute("""
                INSERT INTO rechazado (re_pro_id, re_fecha, re_usuario, re_motivo)
                VALUES (%s, CURDATE(), %s, %s)
            """, (reclamo_id, usuario or '', motivo))
            conn.commit()
        return jsonify({'ok': True, 'mensaje': 'Reclamo enviado a papelera'})
    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error interno del servidor'}), 500
    finally:
        if conn:
            conn.close()


@admin_reclamos_bp.route('/<int:reclamo_id>/restaurar', methods=['POST'])
@require_plaza
def restaurar_reclamo(reclamo_id):
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("UPDATE problema SET pro_visible = '1' WHERE pro_id = %s", (reclamo_id,))
            cursor.execute("DELETE FROM rechazado WHERE re_pro_id = %s", (reclamo_id,))
            conn.commit()
        return jsonify({'ok': True, 'mensaje': 'Reclamo restaurado'})
    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error interno del servidor'}), 500
    finally:
        if conn:
            conn.close()


@admin_reclamos_bp.route('/<int:reclamo_id>/config', methods=['PUT'])
@require_plaza
def update_reclamo_config(reclamo_id):
    data = request.get_json()
    if not data:
        return jsonify({'ok': False, 'error': 'Datos requeridos'}), 400

    conn, plaza = get_db_for_request()
    try:
        fields = []
        values = []

        campo_map = {
            'estado': 'pro_estado',
            'prioridad': 'pro_prioridad',
            'garantia': 'pro_garantia',
            'pack_mejoras': 'pro_pack_mejoras',
        }

        for key, col in campo_map.items():
            if key in data:
                fields.append(f"{col} = %s")
                values.append(data[key])

        # motivo_cierre se guarda en pro_certi_obs para ambos: cerrado y desestimado
        if 'motivo_cierre' in data and data['motivo_cierre']:
            with conn.cursor() as cursor:
                cursor.execute("SELECT est_id, est_valor FROM estados WHERE est_calculado = 0 AND est_id = %s LIMIT 1", (data.get('estado'),))
                est_row = cursor.fetchone()
            est_valor = est_row['est_valor'] if est_row else ''
            if est_valor == 'cerrado':
                fields.append("pro_dia_fin = CURDATE()")
            fields.append("pro_certi_obs = %s")
            values.append(data['motivo_cierre'])

        if not fields:
            return jsonify({'ok': False, 'error': 'No hay campos para actualizar'}), 400

        values.append(reclamo_id)
        with conn.cursor() as cursor:
            cursor.execute(f"UPDATE problema SET {', '.join(fields)} WHERE pro_id = %s", values)
            conn.commit()

        return jsonify({'ok': True, 'mensaje': 'Configuración actualizada'})
    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error interno del servidor'}), 500
    finally:
        if conn:
            conn.close()


@admin_reclamos_bp.route('/<int:reclamo_id>/derivar', methods=['POST'])
@require_plaza
def derivar_reclamo(reclamo_id):
    data = request.get_json()
    grupo_id = data.get('grupo_id') if data else None

    if not grupo_id:
        return jsonify({'ok': False, 'error': 'grupo_id requerido'}), 400

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            # Al re-derivar a un grupo, resetear pro_a_cargo
            cursor.execute("""
                UPDATE problema SET pro_grupo_usuario = %s, pro_dia_derivado = CURDATE(), pro_a_cargo = NULL
                WHERE pro_id = %s
            """, (grupo_id, reclamo_id))
            conn.commit()
        return jsonify({'ok': True, 'mensaje': 'Reclamo derivado'})
    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error interno del servidor'}), 500
    finally:
        if conn:
            conn.close()


@admin_reclamos_bp.route('/<int:reclamo_id>/aceptar', methods=['POST'])
@require_plaza
def aceptar_reclamo(reclamo_id):
    data = request.get_json()
    usuario = (data.get('usuario', '') if data else '').strip()

    if not usuario:
        return jsonify({'ok': False, 'error': 'usuario requerido'}), 400

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            # Solo aceptar si aún no tiene a_cargo
            cursor.execute("""
                UPDATE problema SET pro_a_cargo = %s
                WHERE pro_id = %s AND (pro_a_cargo IS NULL OR pro_a_cargo = '')
            """, (usuario, reclamo_id))
            if cursor.rowcount == 0:
                return jsonify({'ok': False, 'error': 'El reclamo ya fue tomado por otro usuario'}), 409
            conn.commit()
        return jsonify({'ok': True, 'mensaje': 'Reclamo aceptado'})
    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error interno del servidor'}), 500
    finally:
        if conn:
            conn.close()


@admin_reclamos_bp.route('/<int:reclamo_id>/reasignar', methods=['POST'])
@require_plaza
def reasignar_reclamo(reclamo_id):
    data = request.get_json()
    nuevo_usuario = (data.get('usuario', '') if data else '').strip()
    usuario_actual = (data.get('usuario_actual', '') if data else '').strip()

    if not nuevo_usuario:
        return jsonify({'ok': False, 'error': 'usuario requerido'}), 400

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            # Cualquier miembro del grupo puede tomar/reasignar el reclamo
            cursor.execute("""
                UPDATE problema SET pro_a_cargo = %s
                WHERE pro_id = %s
            """, (nuevo_usuario, reclamo_id))
            conn.commit()
        return jsonify({'ok': True, 'mensaje': 'Reclamo reasignado'})
    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error interno del servidor'}), 500
    finally:
        if conn:
            conn.close()


@admin_reclamos_bp.route('/<int:reclamo_id>/certificacion', methods=['PUT'])
@require_plaza
def update_certificacion(reclamo_id):
    data = request.get_json()
    if not data:
        return jsonify({'ok': False, 'error': 'Datos requeridos'}), 400

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                UPDATE problema SET pro_certi = %s, pro_certi_obs = %s, pro_certi_fecha = CURDATE()
                WHERE pro_id = %s
            """, (data.get('certificado', 0), data.get('detalle', ''), reclamo_id))
            conn.commit()
        return jsonify({'ok': True, 'mensaje': 'Certificación actualizada'})
    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error interno del servidor'}), 500
    finally:
        if conn:
            conn.close()
