"""
Blueprint: Boleta Proveedor (asignar proveedores a reclamos)
GET    /api/reclamos/<id>/proveedores
POST   /api/reclamos/<id>/proveedores
DELETE /api/boleta-proveedor/<id>
"""
from flask import Blueprint, request, jsonify
from src.database.connection import get_db_for_request, require_plaza

boleta_proveedor_bp = Blueprint('boleta_proveedor', __name__, url_prefix='/api')


@boleta_proveedor_bp.route('/reclamos/<int:reclamo_id>/proveedores', methods=['GET'])
@require_plaza
def get_boleta_proveedores(reclamo_id):
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT bp.*, p.prove_nombre, c.prove_cat_nombre
                FROM boleta_proveedor bp
                LEFT JOIN proveedor p ON bp.bol_pro_empresa = p.prove_id
                LEFT JOIN prove_cat c ON bp.bol_pro_rubro = c.prove_cat_id
                WHERE bp.bol_pro_reclamo = %s
                ORDER BY bp.bol_pro_id DESC
            """, (reclamo_id,))
            boletas = cursor.fetchall()
        return jsonify({'ok': True, 'boletas': boletas})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@boleta_proveedor_bp.route('/reclamos/<int:reclamo_id>/proveedores', methods=['POST'])
@require_plaza
def asignar_proveedor_reclamo(reclamo_id):
    data = request.get_json()
    if not data or not data.get('rubro') or not data.get('empresa'):
        return jsonify({'ok': False, 'error': 'Rubro y empresa son obligatorios'}), 400

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                INSERT INTO boleta_proveedor (bol_pro_reclamo, bol_pro_rubro, bol_pro_empresa,
                    bol_pro_date_in, bol_pro_date_out, bol_pro_factura)
                VALUES (%s, %s, %s, %s, %s, %s)
            """, (reclamo_id, data['rubro'], data['empresa'],
                  data.get('fecha_inicio'), data.get('fecha_fin'),
                  data.get('factura', '')))
            conn.commit()
        return jsonify({'ok': True, 'mensaje': 'Proveedor asignado'})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@boleta_proveedor_bp.route('/boleta-proveedor/<int:boleta_id>', methods=['DELETE'])
@require_plaza
def eliminar_boleta_proveedor(boleta_id):
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("DELETE FROM boleta_proveedor WHERE bol_pro_id = %s", (boleta_id,))
            conn.commit()
        return jsonify({'ok': True, 'mensaje': 'Proveedor desasignado'})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()
