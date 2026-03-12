"""
Blueprint: Reclamos del usuario
GET /api/reclamos
POST /api/reclamos
GET /api/reclamos/<id>
POST /api/reclamos/<id>/mensaje
"""
from flask import Blueprint, request, jsonify, current_app
from src.database.connection import get_db_for_request, require_plaza
import os
import uuid

reclamos_bp = Blueprint('reclamos', __name__, url_prefix='/api/reclamos')


@reclamos_bp.route('', methods=['GET'])
@require_plaza
def get_reclamos():
    user_id = request.args.get('user_id')
    if not user_id:
        return jsonify({'ok': False, 'error': 'user_id requerido'}), 400

    conn, plaza = get_db_for_request()
    try:
        # Obtener el username (adm_user) del user_id (adm_id) para comparar con chat_user
        username = ''
        with conn.cursor() as cursor:
            cursor.execute("SELECT adm_user FROM admin WHERE adm_id = %s LIMIT 1", (user_id,))
            row = cursor.fetchone()
            if row:
                username = row['adm_user'] or ''

        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT p.pro_id, p.pro_dia_ini, p.pro_dia_fin, p.pro_estado,
                       p.pro_comentario, p.pro_prioridad,
                       r.rubro_nombre, l.lugar_nombre, s.sector_nombre, i.item_nombre,
                       e.edi_nombre,
                       (SELECT COUNT(*) FROM chat c
                        WHERE c.chat_reclamo_id = p.pro_id
                        AND c.chat_leido = 0
                        AND c.chat_user != %s) as mensajes_no_leidos
                FROM problema p
                LEFT JOIN rubro r ON p.pro_rubro = r.rubro_id
                LEFT JOIN lugar l ON p.pro_lugar = l.lugar_id
                LEFT JOIN sector s ON p.pro_sector = s.sector_id
                LEFT JOIN item i ON p.pro_item = i.item_id
                LEFT JOIN edificio e ON p.pro_edificio = e.edi_id
                WHERE p.pro_usuario = %s AND p.pro_visible = '1'
                ORDER BY p.pro_id DESC
            """, (username, user_id))
            reclamos = cursor.fetchall()

        return jsonify({'ok': True, 'reclamos': reclamos})

    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error al obtener reclamos'}), 500
    finally:
        if conn:
            conn.close()


@reclamos_bp.route('', methods=['POST'])
@require_plaza
def crear_reclamo():
    user_id = request.form.get('user_id')
    if not user_id:
        return jsonify({'ok': False, 'error': 'user_id requerido'}), 400

    rubro = request.form.get('rubro', '')
    lugar = request.form.get('lugar', '')
    sector = request.form.get('sector', '')
    item = request.form.get('item', '')
    fecha_inicio = request.form.get('fecha_inicio', '')
    descripcion = request.form.get('descripcion', '')
    telefono = request.form.get('telefono', '')
    nombre_contacto = request.form.get('nombre_contacto', '')
    tipo_vinculo = request.form.get('tipo_vinculo', '') or None

    # Validación según tipo de lugar:
    # - Cochera (3) y Local comercial (4): solo lugar
    # - Espacios comunes (1): lugar + rubro
    # - Departamento (2): lugar + rubro + sector + item
    if not all([lugar, fecha_inicio, descripcion]):
        return jsonify({'ok': False, 'error': 'Campos obligatorios faltantes'}), 400

    if lugar in ('1', '2') and not rubro:
        return jsonify({'ok': False, 'error': 'Rubro requerido para este tipo de lugar'}), 400

    if lugar == '2' and (not sector or not item):
        return jsonify({'ok': False, 'error': 'Sector e item requeridos para departamento'}), 400

    upload_folder = current_app.config['UPLOAD_FOLDER']
    fotos = request.files.getlist('fotos')
    foto_nombres = [None, None, None, None]
    for i, foto in enumerate(fotos[:4]):
        if foto and foto.filename:
            ext = os.path.splitext(foto.filename)[1].lower()
            nombre = f"{uuid.uuid4().hex[:12]}{ext}"
            foto.save(os.path.join(upload_folder, nombre))
            foto_nombres[i] = nombre

    conn, plaza = get_db_for_request()
    try:
        edificio_id = 0
        with conn.cursor() as cursor:
            cursor.execute("SELECT adm_id_edificio FROM admin WHERE adm_id = %s LIMIT 1", (user_id,))
            prop = cursor.fetchone()
            if prop and prop['adm_id_edificio']:
                edificio_id = prop['adm_id_edificio']

        with conn.cursor() as cursor:
            cursor.execute("""
                INSERT INTO problema
                (pro_rubro, pro_lugar, pro_usuario, pro_sector, pro_item,
                 pro_foto1, pro_foto2, pro_foto3, pro_foto4,
                 pro_comentario, pro_dia_ini, pro_estado, pro_visible,
                 pro_edificio, pro_medio, pro_tel_reclamo,
                 pro_nombre_contacto, pro_prioridad, pro_garantia, pro_dia_creado,
                 pro_tipo_vinculo)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
                        1, '1', %s, 'Aplicacion', %s, %s, 'Baja', 'no', CURDATE(), %s)
            """, (
                rubro or 0, lugar, user_id, sector or 0, item or 0,
                foto_nombres[0], foto_nombres[1], foto_nombres[2], foto_nombres[3],
                descripcion, fecha_inicio,
                edificio_id, telefono, nombre_contacto, tipo_vinculo
            ))
            conn.commit()
            new_id = cursor.lastrowid

        return jsonify({'ok': True, 'reclamo_id': new_id, 'mensaje': 'Reclamo registrado'})

    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error al crear reclamo'}), 500
    finally:
        if conn:
            conn.close()


@reclamos_bp.route('/<int:reclamo_id>', methods=['GET'])
@require_plaza
def get_reclamo_detalle(reclamo_id):
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute(f"""
                SELECT p.*,
                       r.rubro_nombre, l.lugar_nombre, s.sector_nombre, i.item_nombre,
                       e.edi_nombre, e.edi_dire,
                       a.adm_nombre as usu_nombre, a.adm_apellido as usu_apellido,
                       a.adm_tel as usu_tel, a.adm_email as usu_email, a.adm_dni as usu_dni,
                       NULLIF(DATE_FORMAT(a.adm_fecha_entrega, '%%Y-%%m-%%d'), '0000-00-00') as adm_fecha_entrega,
                       a.adm_checklist,
                       tv.tv_nombre as tipo_vinculo_nombre,
                       g.grupo_nombre
                FROM problema p
                LEFT JOIN rubro r ON p.pro_rubro = r.rubro_id
                LEFT JOIN lugar l ON p.pro_lugar = l.lugar_id
                LEFT JOIN sector s ON p.pro_sector = s.sector_id
                LEFT JOIN item i ON p.pro_item = i.item_id
                LEFT JOIN edificio e ON p.pro_edificio = e.edi_id
                LEFT JOIN admin a ON p.pro_usuario = a.adm_id
                LEFT JOIN tipo_vinculo tv ON p.pro_tipo_vinculo = tv.tv_id
                LEFT JOIN grupo g ON p.pro_grupo_usuario = g.grupo_id
                WHERE p.pro_id = %s
            """, (reclamo_id,))
            reclamo = cursor.fetchone()

        if not reclamo:
            return jsonify({'ok': False, 'error': 'Reclamo no encontrado'}), 404

        # Obtener nombre del a_cargo en query separada (evita conflicto de collation con alias doble de admin)
        if reclamo.get('pro_a_cargo'):
            with conn.cursor() as cursor:
                cursor.execute(
                    "SELECT adm_nombre, adm_apellido FROM admin WHERE adm_user = %s LIMIT 1",
                    (reclamo['pro_a_cargo'],)
                )
                ac_row = cursor.fetchone()
            reclamo['a_cargo_nombre'] = ac_row['adm_nombre'] if ac_row else ''
            reclamo['a_cargo_apellido'] = ac_row['adm_apellido'] if ac_row else ''
        else:
            reclamo['a_cargo_nombre'] = ''
            reclamo['a_cargo_apellido'] = ''

        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT c.*,
                       CASE WHEN a.adm_id IS NULL THEN
                           CASE WHEN c.chat_user = '' OR c.chat_user LIKE '%%admin%%' THEN 'Admin'
                                ELSE 'User' END
                       ELSE
                           CASE WHEN a.adm_level_id IN (1, 2) THEN 'Admin'
                                ELSE 'User' END
                       END as adm_level,
                       a.adm_nombre, a.adm_apellido
                FROM chat c
                LEFT JOIN admin a ON c.chat_user = a.adm_user
                WHERE c.chat_reclamo_id = %s
                ORDER BY c.chat_dia ASC, c.chat_hora ASC
            """, (reclamo_id,))
            mensajes = cursor.fetchall()

        return jsonify({'ok': True, 'reclamo': reclamo, 'mensajes': mensajes})

    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error al obtener detalle'}), 500
    finally:
        if conn:
            conn.close()


@reclamos_bp.route('/<int:reclamo_id>/marcar-leidos', methods=['POST'])
@require_plaza
def marcar_leidos(reclamo_id):
    data = request.get_json()
    if not data or not data.get('user'):
        return jsonify({'ok': False, 'error': 'user requerido'}), 400

    user = data['user']
    rol = data.get('rol', 'usuario')

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            if rol in ('admin', 'superadmin'):
                cursor.execute("""
                    UPDATE chat c SET c.chat_leido = 1
                    WHERE c.chat_reclamo_id = %s AND c.chat_leido = 0
                    AND c.chat_user != '' AND c.chat_user NOT LIKE '%%admin%%'
                    AND NOT EXISTS (
                        SELECT 1 FROM admin a2
                        WHERE a2.adm_user = c.chat_user
                        AND a2.adm_level_id IN (1, 2)
                    )
                """, (reclamo_id,))
            else:
                cursor.execute("""
                    UPDATE chat SET chat_leido = 1
                    WHERE chat_reclamo_id = %s AND chat_leido = 0
                    AND chat_user != %s
                """, (reclamo_id, user))
            conn.commit()

        return jsonify({'ok': True})
    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error interno del servidor'}), 500
    finally:
        if conn:
            conn.close()


@reclamos_bp.route('/<int:reclamo_id>/mensaje', methods=['POST'])
@require_plaza
def enviar_mensaje(reclamo_id):
    data = request.get_json()
    if not data or not data.get('mensaje') or not data.get('user'):
        return jsonify({'ok': False, 'error': 'Datos incompletos'}), 400

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                INSERT INTO chat (chat_reclamo_id, chat_user, chat_msg, chat_dia, chat_hora, chat_leido)
                VALUES (%s, %s, %s, CURDATE(), CURTIME(), 0)
            """, (reclamo_id, data['user'], data['mensaje'][:720]))
            conn.commit()

        return jsonify({'ok': True, 'mensaje': 'Mensaje enviado'})

    except Exception as e:
        current_app.logger.error(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error al enviar mensaje'}), 500
    finally:
        if conn:
            conn.close()
