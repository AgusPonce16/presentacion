"""
Blueprint: Admin - Categorías y Proveedores
GET/POST        /api/admin/categorias
PUT/DELETE      /api/admin/categorias/<id>
GET/POST        /api/admin/proveedores
PUT/DELETE      /api/admin/proveedores/<id>
"""
from flask import Blueprint, request, jsonify
from src.database.connection import get_db_for_request, require_plaza

admin_proveedores_bp = Blueprint('admin_proveedores', __name__, url_prefix='/api/admin')


# --- Categorías ---

@admin_proveedores_bp.route('/categorias', methods=['GET'])
@require_plaza
def get_categorias():
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT prove_cat_id, prove_cat_nombre FROM prove_cat ORDER BY prove_cat_nombre")
            categorias = cursor.fetchall()
        return jsonify({'ok': True, 'categorias': categorias})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@admin_proveedores_bp.route('/categorias', methods=['POST'])
@require_plaza
def crear_categoria():
    data = request.get_json()
    nombre = (data.get('nombre', '') if data else '').strip()
    if not nombre:
        return jsonify({'ok': False, 'error': 'Nombre requerido'}), 400

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("INSERT INTO prove_cat (prove_cat_nombre) VALUES (%s)", (nombre,))
            conn.commit()
        return jsonify({'ok': True, 'mensaje': 'Categoría creada'})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@admin_proveedores_bp.route('/categorias/<int:cat_id>', methods=['PUT'])
@require_plaza
def update_categoria(cat_id):
    data = request.get_json()
    nombre = (data.get('nombre', '') if data else '').strip()
    if not nombre:
        return jsonify({'ok': False, 'error': 'Nombre requerido'}), 400

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("UPDATE prove_cat SET prove_cat_nombre = %s WHERE prove_cat_id = %s", (nombre, cat_id))
            conn.commit()
        return jsonify({'ok': True, 'mensaje': 'Categoría actualizada'})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@admin_proveedores_bp.route('/categorias/<int:cat_id>', methods=['DELETE'])
@require_plaza
def delete_categoria(cat_id):
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT COUNT(*) as total FROM proveedor WHERE prove_cat_id = %s", (cat_id,))
            total = cursor.fetchone()['total']
            if total > 0:
                return jsonify({'ok': False, 'error': f'No se puede eliminar: tiene {total} proveedor(es) asociado(s)'}), 400
            cursor.execute("DELETE FROM prove_cat WHERE prove_cat_id = %s", (cat_id,))
            conn.commit()
        return jsonify({'ok': True, 'mensaje': 'Categoría eliminada'})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


# --- Proveedores ---

@admin_proveedores_bp.route('/proveedores', methods=['GET'])
@require_plaza
def get_proveedores():
    categoria = request.args.get('categoria', '')
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            if categoria:
                cursor.execute("""
                    SELECT p.*, c.prove_cat_nombre
                    FROM proveedor p
                    LEFT JOIN prove_cat c ON p.prove_cat_id = c.prove_cat_id
                    WHERE p.prove_cat_id = %s
                    ORDER BY p.prove_nombre
                """, (categoria,))
            else:
                cursor.execute("""
                    SELECT p.*, c.prove_cat_nombre
                    FROM proveedor p
                    LEFT JOIN prove_cat c ON p.prove_cat_id = c.prove_cat_id
                    ORDER BY c.prove_cat_nombre, p.prove_nombre
                """)
            proveedores = cursor.fetchall()
        return jsonify({'ok': True, 'proveedores': proveedores})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@admin_proveedores_bp.route('/proveedores', methods=['POST'])
@require_plaza
def crear_proveedor():
    data = request.get_json()
    if not data or not data.get('nombre') or not data.get('categoria'):
        return jsonify({'ok': False, 'error': 'Nombre y categoría requeridos'}), 400

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                INSERT INTO proveedor (prove_nombre, prove_cat_id, prove_direccion,
                    prove_localidad, prove_tel, prove_mail, prove_adm_id)
                VALUES (%s, %s, %s, %s, %s, %s, 0)
            """, (data['nombre'], data['categoria'],
                  data.get('direccion', ''), data.get('localidad', ''),
                  data.get('telefono', ''), data.get('email', '')))
            conn.commit()
        return jsonify({'ok': True, 'mensaje': 'Proveedor creado'})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@admin_proveedores_bp.route('/proveedores/<int:proveedor_id>', methods=['PUT'])
@require_plaza
def update_proveedor(proveedor_id):
    data = request.get_json()
    if not data:
        return jsonify({'ok': False, 'error': 'Datos requeridos'}), 400

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                UPDATE proveedor SET prove_nombre = %s, prove_cat_id = %s,
                    prove_direccion = %s, prove_localidad = %s,
                    prove_tel = %s, prove_mail = %s
                WHERE prove_id = %s
            """, (data.get('nombre', ''), data.get('categoria', ''),
                  data.get('direccion', ''), data.get('localidad', ''),
                  data.get('telefono', ''), data.get('email', ''),
                  proveedor_id))
            conn.commit()
        return jsonify({'ok': True, 'mensaje': 'Proveedor actualizado'})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@admin_proveedores_bp.route('/proveedores/<int:proveedor_id>', methods=['DELETE'])
@require_plaza
def delete_proveedor(proveedor_id):
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("DELETE FROM proveedor WHERE prove_id = %s", (proveedor_id,))
            conn.commit()
        return jsonify({'ok': True, 'mensaje': 'Proveedor eliminado'})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()
