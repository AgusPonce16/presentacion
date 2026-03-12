"""
Blueprint: Admin - ABM Usuarios
POST /api/admin/usuarios (crear individual)
POST /api/admin/usuarios/bulk (carga masiva Excel)
POST /api/admin/usuarios/checklist/buscar (preview usuarios por usernames)
POST /api/admin/usuarios/checklist (subir archivos checklist)
"""
from flask import Blueprint, request, jsonify, current_app
from src.database.connection import get_db_for_request, require_plaza, get_username_from_request
from werkzeug.utils import secure_filename
import os
import re
import uuid

admin_usuarios_bp = Blueprint('admin_usuarios', __name__, url_prefix='/api/admin')


@admin_usuarios_bp.route('/usuarios', methods=['GET'])
@require_plaza
def listar_usuarios():
    """Listar todos los usuarios de la plaza"""
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT a.adm_id, a.adm_user, a.adm_pass, a.adm_nombre, a.adm_apellido,
                       a.adm_dni, a.adm_tel, a.adm_email,
                       NULLIF(DATE_FORMAT(a.adm_fecha_entrega, '%%Y-%%m-%%d'), '0000-00-00') as adm_fecha_entrega,
                       a.adm_level_id, a.adm_grupo, a.adm_id_edificio,
                       al.level_nombre, e.edi_nombre,
                       COALESCE(rc.reclamos_activos, 0) as reclamos_activos,
                       COALESCE(
                           (SELECT g.grupo_nombre FROM grupo g WHERE g.grupo_id = a.adm_grupo LIMIT 1),
                           NULLIF(a.adm_grupo, '')
                       ) as grupo_nombre
                FROM admin a
                LEFT JOIN adm_level al ON a.adm_level_id = al.level_id
                LEFT JOIN edificio e ON a.adm_id_edificio = e.edi_id
                LEFT JOIN (
                    SELECT pro_usuario, COUNT(*) as reclamos_activos
                    FROM problema
                    WHERE pro_visible = '1'
                    GROUP BY pro_usuario
                ) rc ON rc.pro_usuario = a.adm_user
                WHERE a.adm_level_id > 1
                ORDER BY a.adm_level_id ASC, a.adm_apellido ASC, a.adm_nombre ASC
            """)
            usuarios = cursor.fetchall()
        return jsonify({'ok': True, 'usuarios': usuarios})
    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error interno del servidor'}), 500
    finally:
        if conn:
            conn.close()


@admin_usuarios_bp.route('/usuarios', methods=['POST'])
@require_plaza
def crear_usuario():
    """Crear usuario individual"""
    data = request.get_json()
    if not data:
        return jsonify({'ok': False, 'error': 'Datos no proporcionados'}), 400

    # Validar campos obligatorios
    required = ['adm_user', 'adm_pass', 'adm_nombre', 'adm_level_id']
    for field in required:
        if not data.get(field):
            return jsonify({'ok': False, 'error': f'Campo {field} es obligatorio'}), 400

    username = get_username_from_request()
    conn, plaza = get_db_for_request()

    try:
        # Preparar datos
        adm_level_id = int(data['adm_level_id'])
        adm_grupo = None
        adm_id_edificio = None

        if adm_level_id == 2:  # Admin
            adm_grupo = data.get('adm_grupo')
            if not adm_grupo:
                return jsonify({'ok': False, 'error': 'El campo grupo es obligatorio para Admin'}), 400
        elif adm_level_id in (3, 4):  # User / Encargado
            adm_id_edificio = data.get('adm_id_edificio')
            if not adm_id_edificio:
                return jsonify({'ok': False, 'error': 'El campo edificio es obligatorio'}), 400

        with conn.cursor() as cursor:
            # Verificar si el usuario ya existe
            cursor.execute("SELECT adm_id FROM admin WHERE adm_user = %s", (data['adm_user'],))
            if cursor.fetchone():
                return jsonify({'ok': False, 'error': 'El usuario ya existe'}), 400

            cursor.execute("""
                INSERT INTO admin
                (adm_user, adm_pass, adm_nombre, adm_apellido, adm_dni, adm_tel,
                 adm_email, adm_fecha_entrega, adm_level_id, adm_grupo, adm_id_edificio, adm_creado_por)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """, (
                data['adm_user'],
                data['adm_pass'],
                data['adm_nombre'],
                data.get('adm_apellido'),
                data.get('adm_dni'),
                data.get('adm_tel'),
                data.get('adm_email'),
                data.get('adm_fecha_entrega'),
                adm_level_id,
                adm_grupo,
                adm_id_edificio,
                username
            ))
            conn.commit()
            usuario_id = cursor.lastrowid

        return jsonify({'ok': True, 'mensaje': 'Usuario creado correctamente', 'id': usuario_id})

    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error al crear usuario'}), 500
    finally:
        if conn:
            conn.close()


@admin_usuarios_bp.route('/usuarios/bulk', methods=['POST'])
@require_plaza
def crear_usuarios_bulk():
    """Carga masiva de usuarios desde Excel"""
    data = request.get_json()
    if not data or 'usuarios' not in data or 'edificio_id' not in data:
        return jsonify({'ok': False, 'error': 'Datos no proporcionados'}), 400

    usuarios = data['usuarios']
    edificio_id = data['edificio_id']

    if not usuarios or len(usuarios) == 0:
        return jsonify({'ok': False, 'error': 'No hay usuarios para insertar'}), 400

    username = get_username_from_request()
    conn, plaza = get_db_for_request()

    try:
        insertados = 0
        errores = []

        with conn.cursor() as cursor:
            for idx, user in enumerate(usuarios):
                try:
                    # Validar campos obligatorios
                    if not all([user.get('adm_user'), user.get('adm_pass'), user.get('adm_nombre')]):
                        errores.append(f"Fila {idx+1}: Faltan campos obligatorios")
                        continue

                    # Verificar si el usuario ya existe
                    cursor.execute("SELECT adm_id FROM admin WHERE adm_user = %s", (user['adm_user'],))
                    if cursor.fetchone():
                        errores.append(f"Fila {idx+1}: Usuario {user['adm_user']} ya existe")
                        continue

                    # Determinar nivel: PAR/STA/ROS con usuario que empiece con "Admin-" o "Admin - " → level 4
                    user_raw = user.get('adm_user', '') or ''
                    es_admin_encargado = plaza in ('par', 'sta', 'ros') and bool(re.match(r'^admin\s*-', user_raw, re.IGNORECASE))
                    nivel = 4 if es_admin_encargado else 3

                    # Insertar usuario
                    cursor.execute("""
                        INSERT INTO admin
                        (adm_user, adm_pass, adm_nombre, adm_apellido, adm_dni, adm_tel,
                         adm_email, adm_fecha_entrega, adm_level_id, adm_grupo, adm_id_edificio, adm_creado_por)
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, NULL, %s, %s)
                    """, (
                        user['adm_user'],
                        user['adm_pass'],
                        user['adm_nombre'],
                        user.get('adm_apellido', ''),
                        user.get('adm_dni', ''),
                        user.get('adm_tel', ''),
                        user.get('adm_email', ''),
                        user.get('adm_fecha_entrega'),
                        nivel,
                        edificio_id,
                        username
                    ))
                    insertados += 1

                except Exception as e:
                    errores.append(f"Fila {idx+1}: {str(e)}")
                    continue

            conn.commit()

        return jsonify({
            'ok': True,
            'mensaje': f'{insertados} usuarios insertados correctamente',
            'insertados': insertados,
            'errores': errores
        })

    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error al insertar usuarios'}), 500
    finally:
        if conn:
            conn.close()


@admin_usuarios_bp.route('/usuarios/<int:usuario_id>', methods=['PUT'])
@require_plaza
def editar_usuario(usuario_id):
    """Editar usuario individual (sin cambiar contraseña)"""
    data = request.get_json()
    if not data:
        return jsonify({'ok': False, 'error': 'Datos no proporcionados'}), 400

    username = get_username_from_request()
    conn, plaza = get_db_for_request()

    try:
        adm_level_id = int(data.get('adm_level_id', 3))
        adm_grupo = None
        adm_id_edificio = None

        if adm_level_id == 2:  # Admin
            adm_grupo = data.get('adm_grupo') or None
        elif adm_level_id in (3, 4):  # User / Encargado
            adm_id_edificio = data.get('adm_id_edificio') or None

        with conn.cursor() as cursor:
            cursor.execute("""
                UPDATE admin SET
                    adm_user = %s,
                    adm_nombre = %s,
                    adm_apellido = %s,
                    adm_dni = %s,
                    adm_tel = %s,
                    adm_email = %s,
                    adm_fecha_entrega = %s,
                    adm_level_id = %s,
                    adm_grupo = %s,
                    adm_id_edificio = %s
                WHERE adm_id = %s AND adm_level_id > 1
            """, (
                data.get('adm_user'),
                data.get('adm_nombre'),
                data.get('adm_apellido') or None,
                data.get('adm_dni') or None,
                data.get('adm_tel') or None,
                data.get('adm_email') or None,
                data.get('adm_fecha_entrega') or None,
                adm_level_id,
                adm_grupo,
                adm_id_edificio,
                usuario_id
            ))
            conn.commit()

            if cursor.rowcount == 0:
                return jsonify({'ok': False, 'error': 'Usuario no encontrado'}), 404

        return jsonify({'ok': True, 'mensaje': 'Usuario actualizado correctamente'})

    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error al actualizar usuario'}), 500
    finally:
        if conn:
            conn.close()


@admin_usuarios_bp.route('/usuarios/checklist/buscar', methods=['POST'])
@require_plaza
def buscar_usuarios_checklist():
    """Buscar usuarios por lista de usernames para preview antes de subir checklists"""
    data = request.get_json()
    if not data or 'usernames' not in data:
        return jsonify({'ok': False, 'error': 'Lista de usernames requerida'}), 400

    usernames = data['usernames']
    if not usernames:
        return jsonify({'ok': False, 'error': 'Lista vacía'}), 400

    conn, plaza = get_db_for_request()
    try:
        # Verificar si la columna adm_checklist existe en esta BD
        with conn.cursor() as cursor:
            cursor.execute("SHOW COLUMNS FROM admin LIKE 'adm_checklist'")
            has_checklist = cursor.fetchone() is not None

        select_sql = (
            "SELECT adm_id, adm_user, adm_nombre, adm_apellido, adm_checklist FROM admin WHERE adm_user = %s LIMIT 1"
            if has_checklist else
            "SELECT adm_id, adm_user, adm_nombre, adm_apellido FROM admin WHERE adm_user = %s LIMIT 1"
        )

        results = []
        with conn.cursor() as cursor:
            for username in usernames:
                cursor.execute(select_sql, (username,))
                row = cursor.fetchone()
                if row:
                    results.append({
                        'found': True,
                        'adm_id': row['adm_id'],
                        'adm_user': row['adm_user'],
                        'adm_nombre': ((row['adm_nombre'] or '') + ' ' + (row['adm_apellido'] or '')).strip(),
                        'adm_checklist': row.get('adm_checklist') if has_checklist else None
                    })
                else:
                    results.append({'found': False, 'adm_user': username, 'adm_nombre': '', 'adm_checklist': None})
        return jsonify({'ok': True, 'results': results})
    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error interno del servidor'}), 500
    finally:
        if conn:
            conn.close()


@admin_usuarios_bp.route('/usuarios/checklist', methods=['POST'])
@require_plaza
def subir_checklist():
    """Subir hasta 100 archivos checklist y asociarlos a usuarios por filename"""
    files = request.files.getlist('files')
    usernames = request.form.getlist('usernames')

    if not files or not usernames or len(files) != len(usernames):
        return jsonify({'ok': False, 'error': 'Datos incompletos'}), 400
    if len(files) > 100:
        return jsonify({'ok': False, 'error': 'Máximo 100 archivos permitidos'}), 400

    upload_folder = current_app.config['UPLOAD_FOLDER']
    conn, plaza = get_db_for_request()
    try:
        # Verificar si la columna adm_checklist existe
        with conn.cursor() as cursor:
            cursor.execute("SHOW COLUMNS FROM admin LIKE 'adm_checklist'")
            if not cursor.fetchone():
                return jsonify({'ok': False, 'error': 'Columna adm_checklist no existe. Ejecute: ALTER TABLE admin ADD COLUMN adm_checklist VARCHAR(255) NULL DEFAULT NULL'}), 500

        resultados = []
        with conn.cursor() as cursor:
            for f, adm_user in zip(files, usernames):
                adm_user = adm_user.strip()
                cursor.execute("SELECT adm_id FROM admin WHERE adm_user = %s LIMIT 1", (adm_user,))
                row = cursor.fetchone()
                if not row:
                    resultados.append({'adm_user': adm_user, 'ok': False, 'error': 'Usuario no encontrado'})
                    continue
                unique_name = f"{uuid.uuid4().hex}_{secure_filename(f.filename)}"
                filepath = os.path.join(upload_folder, unique_name)
                f.save(filepath)
                cursor.execute("UPDATE admin SET adm_checklist = %s WHERE adm_user = %s", (unique_name, adm_user))
                resultados.append({'adm_user': adm_user, 'ok': True})
        conn.commit()
        ok_count = sum(1 for r in resultados if r['ok'])
        return jsonify({
            'ok': True,
            'mensaje': f'{ok_count} checklist(s) guardados correctamente',
            'resultados': resultados
        })
    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error interno del servidor'}), 500
    finally:
        if conn:
            conn.close()
