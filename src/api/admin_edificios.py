"""
Blueprint: Admin - Edificios, Usuarios y Grupos
GET /api/admin/edificios
POST /api/admin/edificios (crear edificio)
PUT /api/admin/edificios/<id> (actualizar edificio)
GET /api/admin/edificios/<id>/usuarios
GET /api/admin/grupos
POST /api/admin/grupos (crear grupo)
PUT /api/admin/grupos/<id> (editar grupo)
DELETE /api/admin/grupos/<id> (eliminar grupo, solo si no tiene admins)
"""
from flask import Blueprint, request, jsonify
from src.database.connection import get_db_for_request, require_plaza, get_username_from_request

admin_edificios_bp = Blueprint('admin_edificios', __name__, url_prefix='/api/admin')


@admin_edificios_bp.route('/edificios', methods=['GET', 'POST'])
@require_plaza
def edificios():
    conn, plaza = get_db_for_request()

    if request.method == 'GET':
        # Listar todos los edificios
        try:
            with conn.cursor() as cursor:
                cursor.execute("""
                    SELECT edi_id, edi_nombre, edi_dire, edi_pcia, edi_loca,
                           edi_compa, edi_fecha_entrega, edi_fecha_creacion, edi_creado_por
                    FROM edificio
                    ORDER BY edi_nombre
                """)
                edificios = cursor.fetchall()
            return jsonify({'ok': True, 'edificios': edificios})
        except Exception as e:
            print(f"[ERROR] {e}")
            return jsonify({'ok': False, 'error': str(e)}), 500
        finally:
            if conn:
                conn.close()

    elif request.method == 'POST':
        # Crear nuevo edificio
        data = request.get_json()
        if not data:
            return jsonify({'ok': False, 'error': 'Datos no proporcionados'}), 400

        # Validar campos obligatorios
        required = ['edi_nombre', 'edi_dire', 'edi_pcia', 'edi_loca', 'edi_compa', 'edi_fecha_entrega']
        for field in required:
            if not data.get(field):
                return jsonify({'ok': False, 'error': f'Campo {field} es obligatorio'}), 400

        username = get_username_from_request()

        try:
            with conn.cursor() as cursor:
                cursor.execute("""
                    INSERT INTO edificio
                    (edi_nombre, edi_dire, edi_pcia, edi_loca, edi_compa, edi_fecha_entrega, edi_creado_por)
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                """, (
                    data['edi_nombre'],
                    data['edi_dire'],
                    data['edi_pcia'],
                    data['edi_loca'],
                    data['edi_compa'],
                    data['edi_fecha_entrega'],
                    username
                ))
                conn.commit()
                edificio_id = cursor.lastrowid
            return jsonify({'ok': True, 'mensaje': 'Edificio creado', 'id': edificio_id})
        except Exception as e:
            print(f"[ERROR] {e}")
            return jsonify({'ok': False, 'error': 'Error al crear edificio'}), 500
        finally:
            if conn:
                conn.close()


@admin_edificios_bp.route('/edificios/<int:edificio_id>', methods=['PUT'])
@require_plaza
def update_edificio(edificio_id):
    data = request.get_json()
    if not data:
        return jsonify({'ok': False, 'error': 'Datos no proporcionados'}), 400

    # Validar que al menos un campo está presente
    editable_fields = ['edi_nombre', 'edi_dire', 'edi_pcia', 'edi_loca', 'edi_compa', 'edi_fecha_entrega']
    if not any(field in data for field in editable_fields):
        return jsonify({'ok': False, 'error': 'No hay campos para actualizar'}), 400

    username = get_username_from_request()
    conn, plaza = get_db_for_request()

    try:
        fields = []
        values = []

        for field in editable_fields:
            if field in data:
                fields.append(f"{field} = %s")
                values.append(data[field])

        # Agregar auditoría
        fields.append("edi_modificado_por = %s")
        values.append(username)

        values.append(edificio_id)

        with conn.cursor() as cursor:
            cursor.execute(f"UPDATE edificio SET {', '.join(fields)} WHERE edi_id = %s", values)
            conn.commit()

            if cursor.rowcount == 0:
                return jsonify({'ok': False, 'error': 'Edificio no encontrado'}), 404

        return jsonify({'ok': True, 'mensaje': 'Edificio actualizado'})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error al actualizar edificio'}), 500
    finally:
        if conn:
            conn.close()


@admin_edificios_bp.route('/edificios/<int:edificio_id>/usuarios', methods=['GET'])
@require_plaza
def get_usuarios_edificio(edificio_id):
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT adm_id, adm_user, adm_nombre, adm_apellido,
                       adm_email, adm_fecha_entrega, adm_piso_depto
                FROM admin
                WHERE adm_id_edificio = %s AND adm_level_id = 3
                ORDER BY adm_user
            """, (edificio_id,))
            usuarios = cursor.fetchall()
        return jsonify({'ok': True, 'usuarios': usuarios})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@admin_edificios_bp.route('/usuarios/<int:usuario_id>/fecha-entrega', methods=['PUT'])
@require_plaza
def update_fecha_entrega(usuario_id):
    data = request.get_json()
    if not data:
        return jsonify({'ok': False, 'error': 'Datos requeridos'}), 400

    conn, plaza = get_db_for_request()
    try:
        fields = []
        values = []

        if 'fecha_entrega' in data:
            fields.append("adm_fecha_entrega = %s")
            values.append(data['fecha_entrega'])
        if 'email' in data:
            fields.append("adm_email = %s")
            values.append(data['email'])

        if not fields:
            return jsonify({'ok': False, 'error': 'No hay campos para actualizar'}), 400

        values.append(usuario_id)
        with conn.cursor() as cursor:
            cursor.execute(f"UPDATE admin SET {', '.join(fields)} WHERE adm_id = %s", values)
            conn.commit()
        return jsonify({'ok': True, 'mensaje': 'Datos actualizados'})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@admin_edificios_bp.route('/grupos/<int:grupo_id>/usuarios', methods=['GET'])
@require_plaza
def get_usuarios_grupo(grupo_id):
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            # Dos queries separadas evitan el cruce de collations entre adm_grupo y grupo_nombre
            cursor.execute("SELECT grupo_nombre FROM grupo WHERE grupo_id = %s LIMIT 1", (grupo_id,))
            row = cursor.fetchone()
            if not row:
                return jsonify({'ok': True, 'usuarios': []})
            grupo_nombre = row['grupo_nombre']
            # adm_grupo puede almacenar el ID numérico (ej: "2") o el nombre del grupo ("constructora")
            cursor.execute("""
                SELECT adm_id, adm_user, adm_nombre, adm_apellido
                FROM admin
                WHERE (adm_grupo = %s OR adm_grupo = %s) AND adm_level_id IN (2, 4)
                ORDER BY adm_nombre, adm_apellido
            """, (grupo_nombre, str(grupo_id)))
            usuarios = cursor.fetchall()
        return jsonify({'ok': True, 'usuarios': usuarios})
    except Exception as e:
        print(f"[ERROR get_usuarios_grupo] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@admin_edificios_bp.route('/grupos', methods=['GET'])
@require_plaza
def get_grupos():
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT g.grupo_id, g.grupo_nombre, g.grupo_detalle,
                       COUNT(a.adm_id) as total_admins
                FROM grupo g
                LEFT JOIN admin a ON CONVERT(a.adm_grupo USING utf8mb4) = CONVERT(g.grupo_nombre USING utf8mb4) AND a.adm_level_id = 2
                GROUP BY g.grupo_id, g.grupo_nombre, g.grupo_detalle
                ORDER BY g.grupo_nombre
            """)
            grupos = cursor.fetchall()
        return jsonify({'ok': True, 'grupos': grupos})
    except Exception as e:
        print(f"[ERROR get_grupos] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@admin_edificios_bp.route('/grupos', methods=['POST'])
@require_plaza
def crear_grupo():
    data = request.get_json()
    if not data or not data.get('grupo_nombre', '').strip():
        return jsonify({'ok': False, 'error': 'El nombre del grupo es obligatorio'}), 400

    nombre = data['grupo_nombre'].strip()
    detalle = (data.get('grupo_detalle') or '').strip() or None

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT grupo_id FROM grupo WHERE grupo_nombre = %s", (nombre,))
            if cursor.fetchone():
                return jsonify({'ok': False, 'error': 'Ya existe un grupo con ese nombre'}), 400
            cursor.execute(
                "INSERT INTO grupo (grupo_nombre, grupo_detalle) VALUES (%s, %s)",
                (nombre, detalle)
            )
            conn.commit()
            grupo_id = cursor.lastrowid
        return jsonify({'ok': True, 'mensaje': 'Grupo creado correctamente', 'id': grupo_id})
    except Exception as e:
        print(f"[ERROR crear_grupo] {e}")
        return jsonify({'ok': False, 'error': 'Error al crear grupo'}), 500
    finally:
        if conn:
            conn.close()


@admin_edificios_bp.route('/grupos/<int:grupo_id>', methods=['PUT'])
@require_plaza
def editar_grupo(grupo_id):
    data = request.get_json()
    if not data or not data.get('grupo_nombre', '').strip():
        return jsonify({'ok': False, 'error': 'El nombre del grupo es obligatorio'}), 400

    nombre = data['grupo_nombre'].strip()
    detalle = (data.get('grupo_detalle') or '').strip() or None

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT grupo_id FROM grupo WHERE grupo_nombre = %s AND grupo_id != %s",
                (nombre, grupo_id)
            )
            if cursor.fetchone():
                return jsonify({'ok': False, 'error': 'Ya existe otro grupo con ese nombre'}), 400

            # Obtener nombre anterior para actualizar admins
            cursor.execute("SELECT grupo_nombre FROM grupo WHERE grupo_id = %s", (grupo_id,))
            row = cursor.fetchone()
            if not row:
                return jsonify({'ok': False, 'error': 'Grupo no encontrado'}), 404
            nombre_anterior = row['grupo_nombre']

            cursor.execute(
                "UPDATE grupo SET grupo_nombre = %s, grupo_detalle = %s WHERE grupo_id = %s",
                (nombre, detalle, grupo_id)
            )
            # Actualizar adm_grupo en admin si cambió el nombre
            if nombre_anterior != nombre:
                cursor.execute(
                    "UPDATE admin SET adm_grupo = %s WHERE CONVERT(adm_grupo USING utf8mb4) = CONVERT(%s USING utf8mb4)",
                    (nombre, nombre_anterior)
                )
            conn.commit()
        return jsonify({'ok': True, 'mensaje': 'Grupo actualizado correctamente'})
    except Exception as e:
        print(f"[ERROR editar_grupo] {e}")
        return jsonify({'ok': False, 'error': 'Error al editar grupo'}), 500
    finally:
        if conn:
            conn.close()


@admin_edificios_bp.route('/grupos/<int:grupo_id>', methods=['DELETE'])
@require_plaza
def eliminar_grupo(grupo_id):
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT grupo_nombre FROM grupo WHERE grupo_id = %s", (grupo_id,))
            row = cursor.fetchone()
            if not row:
                return jsonify({'ok': False, 'error': 'Grupo no encontrado'}), 404
            nombre = row['grupo_nombre']

            cursor.execute(
                "SELECT COUNT(*) as cnt FROM admin WHERE CONVERT(adm_grupo USING utf8mb4) = CONVERT(%s USING utf8mb4) AND adm_level_id = 2",
                (nombre,)
            )
            cnt = cursor.fetchone()['cnt']
            if cnt > 0:
                return jsonify({'ok': False, 'error': f'No se puede eliminar: {cnt} admin(s) pertenecen a este grupo'}), 400

            cursor.execute("DELETE FROM grupo WHERE grupo_id = %s", (grupo_id,))
            conn.commit()
        return jsonify({'ok': True, 'mensaje': 'Grupo eliminado correctamente'})
    except Exception as e:
        print(f"[ERROR eliminar_grupo] {e}")
        return jsonify({'ok': False, 'error': 'Error al eliminar grupo'}), 500
    finally:
        if conn:
            conn.close()
