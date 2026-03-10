"""
Blueprint: Autenticación
POST /api/auth/login
"""
from flask import Blueprint, request, jsonify
from src.database.connection import get_db
from src.database.config import VALID_PLAZAS
from src.helpers.auth_helpers import check_password, get_iniciales
from src.helpers.extensions import limiter

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')


@auth_bp.route('/login', methods=['POST'])
@limiter.limit("10 per minute")
def login():
    data = request.get_json()
    if not data:
        return jsonify({'ok': False, 'error': 'Datos no proporcionados'}), 400

    username = data.get('username', '').strip()
    password = data.get('password', '').strip()
    plaza = data.get('plaza', '').strip().lower()

    if not username or not password:
        return jsonify({'ok': False, 'error': 'Usuario y contraseña requeridos'}), 400

    if plaza not in VALID_PLAZAS:
        return jsonify({'ok': False, 'error': 'Plaza no válida'}), 400

    conn = None
    try:
        conn = get_db(plaza)

        with conn.cursor() as cursor:
            cursor.execute("SELECT * FROM admin WHERE adm_user = %s", (username,))
            admin = cursor.fetchone()

        if admin and check_password(password, admin['adm_pass']):
            iniciales = get_iniciales(admin.get('adm_nombre', ''), admin.get('adm_apellido', ''))
            nombre = f"{admin.get('adm_nombre', '')} {admin.get('adm_apellido', '')}".strip()
            level_id = int(admin.get('adm_level_id', 3))
            if level_id == 1:
                rol = 'superadmin'
            elif level_id == 2:
                rol = 'admin'
            else:
                rol = 'usuario'  # level 3 = usuario, level 4 = Encargado (portal usuario, puede ver Espacios comunes)

            # adm_grupo puede almacenar el ID numérico O el nombre del grupo
            raw_grupo = admin.get('adm_grupo') or None
            grupo_nombre = None
            grupo_id = None
            if raw_grupo:
                try:
                    # Si es un número → es el grupo_id directamente
                    grupo_id = int(raw_grupo)
                    with conn.cursor() as cursor:
                        cursor.execute(
                            "SELECT grupo_nombre FROM grupo WHERE grupo_id = %s LIMIT 1",
                            (grupo_id,)
                        )
                        grow = cursor.fetchone()
                    if grow:
                        grupo_nombre = grow['grupo_nombre']
                except (ValueError, TypeError):
                    # Es un nombre → buscar el ID
                    grupo_nombre = raw_grupo
                    with conn.cursor() as cursor:
                        cursor.execute(
                            "SELECT grupo_id FROM grupo WHERE grupo_nombre = %s LIMIT 1",
                            (grupo_nombre,)
                        )
                        grow = cursor.fetchone()
                    if grow:
                        grupo_id = grow['grupo_id']

            return jsonify({
                'ok': True,
                'rol': rol,
                'nivel': level_id,
                'user': username,
                'nombre': nombre,
                'iniciales': iniciales,
                'plaza': plaza,
                'id': admin['adm_id'],
                'grupo': grupo_nombre,
                'grupo_id': grupo_id
            })

        return jsonify({'ok': False, 'error': 'Usuario o contraseña incorrectos'}), 401

    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': 'Error de conexión a la base de datos'}), 500
    finally:
        if conn:
            conn.close()
