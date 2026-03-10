"""
Blueprint: Perfil de usuario y propiedades
GET /api/usuario/perfil
PUT /api/usuario/perfil
GET /api/usuario/propiedades
"""
from flask import Blueprint, request, jsonify
from src.database.connection import get_db_for_request, require_plaza

usuario_bp = Blueprint('usuario', __name__, url_prefix='/api/usuario')


@usuario_bp.route('/perfil', methods=['GET'])
@require_plaza
def get_perfil():
    user_id = request.args.get('user_id')
    if not user_id:
        return jsonify({'ok': False, 'error': 'user_id requerido'}), 400

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT adm_id, adm_user, adm_pass, adm_nombre, adm_apellido,
                       adm_dni, adm_tel, adm_email, adm_fecha_entrega
                FROM admin
                WHERE adm_id = %s
            """, (user_id,))
            row = cursor.fetchone()

        if not row:
            return jsonify({'ok': False, 'error': 'Usuario no encontrado'}), 404

        perfil = {
            'usu_id': row['adm_id'],
            'usu_user': row['adm_user'],
            'usu_pass': row['adm_pass'],
            'usu_nombre': row['adm_nombre'],
            'usu_apellido': row['adm_apellido'],
            'usu_dni': row['adm_dni'],
            'usu_tel': row['adm_tel'],
            'usu_email': row['adm_email'],
            'usu_fecha_entrega': row['adm_fecha_entrega']
        }
        return jsonify({'ok': True, 'perfil': perfil})

    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error al obtener perfil'}), 500
    finally:
        if conn:
            conn.close()


@usuario_bp.route('/perfil', methods=['PUT'])
@require_plaza
def update_perfil():
    data = request.get_json()
    user_id = data.get('user_id')
    if not user_id:
        return jsonify({'ok': False, 'error': 'user_id requerido'}), 400

    campo_map = {
        'usu_nombre': 'adm_nombre',
        'usu_apellido': 'adm_apellido',
        'usu_dni': 'adm_dni',
        'usu_tel': 'adm_tel',
        'usu_email': 'adm_email'
    }

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            fields = []
            values = []
            for usu_campo, adm_campo in campo_map.items():
                if usu_campo in data:
                    fields.append(f"{adm_campo} = %s")
                    values.append(data[usu_campo])

            if 'usu_pass' in data and data['usu_pass']:
                fields.append("adm_pass = %s")
                values.append(data['usu_pass'])

            if not fields:
                return jsonify({'ok': False, 'error': 'No hay campos para actualizar'}), 400

            values.append(user_id)
            cursor.execute(
                f"UPDATE admin SET {', '.join(fields)} WHERE adm_id = %s",
                values
            )
            conn.commit()

        return jsonify({'ok': True, 'mensaje': 'Perfil actualizado'})

    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error al actualizar perfil'}), 500
    finally:
        if conn:
            conn.close()


@usuario_bp.route('/propiedades', methods=['GET'])
@require_plaza
def get_propiedades():
    user_id = request.args.get('user_id')
    if not user_id:
        return jsonify({'ok': False, 'error': 'user_id requerido'}), 400

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT a.adm_id, a.adm_piso_depto as depa_piso, '' as depa_letra, '' as depa_condicion,
                       e.edi_id, e.edi_nombre, e.edi_dire
                FROM admin a
                LEFT JOIN edificio e ON a.adm_id_edificio = e.edi_id
                WHERE a.adm_id = %s AND a.adm_id_edificio IS NOT NULL
            """, (user_id,))
            propiedades = cursor.fetchall()

        return jsonify({'ok': True, 'propiedades': propiedades})

    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error al obtener propiedades'}), 500
    finally:
        if conn:
            conn.close()
