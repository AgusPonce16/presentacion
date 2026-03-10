"""
Blueprint: Catálogos (selects en cascada via LRSI + CRUD ABM para Super Admin)
GET /api/catalogos/lugares
GET /api/catalogos/rubros/<lugar_id>
GET /api/catalogos/sectores/<lugar_id>/<rubro_id>
GET /api/catalogos/items/<lugar_id>/<rubro_id>/<sector_id>

CRUD ABM (Super Admin):
POST/PUT/DELETE /api/catalogos/lugares
POST/PUT/DELETE /api/catalogos/rubros
POST/PUT/DELETE /api/catalogos/sectores (con opción múltiple)
POST/PUT/DELETE /api/catalogos/items (con opción múltiple)
"""
from flask import Blueprint, jsonify, request
from src.database.connection import get_db_for_request, require_plaza, get_username_from_request

catalogos_bp = Blueprint('catalogos', __name__, url_prefix='/api/catalogos')


@catalogos_bp.route('/estados', methods=['GET'])
@require_plaza
def get_estados():
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT * FROM estados ORDER BY est_id")
            estados = cursor.fetchall()
        return jsonify({'ok': True, 'estados': estados})
    except Exception as e:
        print(f"[ERROR get_estados] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@catalogos_bp.route('/vinculos', methods=['GET'])
@require_plaza
def get_vinculos():
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT tv_id, tv_nombre FROM tipo_vinculo ORDER BY tv_id")
            vinculos = cursor.fetchall()
        return jsonify({'ok': True, 'vinculos': vinculos})
    except Exception as e:
        print(f"[ERROR get_vinculos] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@catalogos_bp.route('/lugares', methods=['GET'])
@require_plaza
def get_lugares():
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT lugar_id, lugar_nombre FROM lugar ORDER BY lugar_id")
            lugares = cursor.fetchall()
        return jsonify({'ok': True, 'lugares': lugares})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@catalogos_bp.route('/rubros/<int:lugar_id>', methods=['GET'])
@require_plaza
def get_rubros(lugar_id):
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT DISTINCT r.rubro_id, r.rubro_nombre
                FROM lrsi l
                JOIN rubro r ON l.lrsi_rubro = r.rubro_id
                WHERE l.lrsi_lugar = %s
                ORDER BY r.rubro_nombre
            """, (lugar_id,))
            rubros = cursor.fetchall()
        return jsonify({'ok': True, 'rubros': rubros})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@catalogos_bp.route('/sectores/<int:lugar_id>/<int:rubro_id>', methods=['GET'])
@require_plaza
def get_sectores(lugar_id, rubro_id):
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT DISTINCT s.sector_id, s.sector_nombre
                FROM lrsi l
                JOIN sector s ON l.lrsi_sector = s.sector_id
                WHERE l.lrsi_lugar = %s AND l.lrsi_rubro = %s
                ORDER BY s.sector_nombre
            """, (lugar_id, rubro_id))
            sectores = cursor.fetchall()
        return jsonify({'ok': True, 'sectores': sectores})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@catalogos_bp.route('/items/<int:lugar_id>/<int:rubro_id>/<int:sector_id>', methods=['GET'])
@require_plaza
def get_items(lugar_id, rubro_id, sector_id):
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT DISTINCT i.item_id, i.item_nombre
                FROM lrsi l
                JOIN item i ON l.lrsi_item = i.item_id
                WHERE l.lrsi_lugar = %s AND l.lrsi_rubro = %s AND l.lrsi_sector = %s
                ORDER BY i.item_nombre
            """, (lugar_id, rubro_id, sector_id))
            items = cursor.fetchall()
        return jsonify({'ok': True, 'items': items})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


# ============== CRUD ABM (Super Admin) ==============

# ========== LUGAR ==========
@catalogos_bp.route('/lugares', methods=['POST'])
@require_plaza
def crear_lugar():
    data = request.get_json()
    if not data or not data.get('nombre'):
        return jsonify({'ok': False, 'error': 'Nombre requerido'}), 400

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("INSERT INTO lugar (lugar_nombre) VALUES (%s)", (data['nombre'],))
            conn.commit()
            new_id = cursor.lastrowid
        return jsonify({'ok': True, 'lugar_id': new_id})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@catalogos_bp.route('/lugares/<int:lugar_id>', methods=['PUT'])
@require_plaza
def editar_lugar(lugar_id):
    data = request.get_json()
    if not data or not data.get('nombre'):
        return jsonify({'ok': False, 'error': 'Nombre requerido'}), 400

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("UPDATE lugar SET lugar_nombre = %s WHERE lugar_id = %s", (data['nombre'], lugar_id))
            conn.commit()
        return jsonify({'ok': True})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@catalogos_bp.route('/lugares/<int:lugar_id>', methods=['DELETE'])
@require_plaza
def eliminar_lugar(lugar_id):
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            # Primero eliminar LRSI entries
            cursor.execute("DELETE FROM lrsi WHERE lrsi_lugar = %s", (lugar_id,))
            # Luego eliminar el lugar
            cursor.execute("DELETE FROM lugar WHERE lugar_id = %s", (lugar_id,))
            conn.commit()
        return jsonify({'ok': True})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


# ========== RUBRO ==========
@catalogos_bp.route('/rubros', methods=['POST'])
@require_plaza
def crear_rubro():
    data = request.get_json()
    if not data or not data.get('nombre') or not data.get('lugar_id'):
        return jsonify({'ok': False, 'error': 'Nombre y lugar_id requeridos'}), 400

    conn, plaza = get_db_for_request()
    username = get_username_from_request()

    try:
        with conn.cursor() as cursor:
            # Crear o buscar rubro
            cursor.execute("SELECT rubro_id FROM rubro WHERE rubro_nombre = %s", (data['nombre'],))
            existing = cursor.fetchone()

            if existing:
                rubro_id = existing['rubro_id']
            else:
                cursor.execute("INSERT INTO rubro (rubro_nombre) VALUES (%s)", (data['nombre'],))
                conn.commit()
                rubro_id = cursor.lastrowid

            # Crear entrada LRSI básica (sin sector/item)
            cursor.execute("""
                INSERT INTO lrsi (lrsi_lugar, lrsi_rubro, lrsi_sector, lrsi_item, lrsi_creado_por)
                VALUES (%s, %s, NULL, NULL, %s)
            """, (data['lugar_id'], rubro_id, username))
            conn.commit()

        return jsonify({'ok': True, 'rubro_id': rubro_id})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@catalogos_bp.route('/rubros/<int:rubro_id>', methods=['PUT'])
@require_plaza
def editar_rubro(rubro_id):
    data = request.get_json()
    if not data or not data.get('nombre'):
        return jsonify({'ok': False, 'error': 'Nombre requerido'}), 400

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("UPDATE rubro SET rubro_nombre = %s WHERE rubro_id = %s", (data['nombre'], rubro_id))
            conn.commit()
        return jsonify({'ok': True})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@catalogos_bp.route('/rubros/<int:rubro_id>', methods=['DELETE'])
@require_plaza
def eliminar_rubro(rubro_id):
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            # Eliminar LRSI entries
            cursor.execute("DELETE FROM lrsi WHERE lrsi_rubro = %s", (rubro_id,))
            # Eliminar rubro
            cursor.execute("DELETE FROM rubro WHERE rubro_id = %s", (rubro_id,))
            conn.commit()
        return jsonify({'ok': True})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


# ========== SECTOR ==========
@catalogos_bp.route('/sectores', methods=['POST'])
@require_plaza
def crear_sector():
    data = request.get_json()
    if not data or not data.get('nombre') or not data.get('lugar_id'):
        return jsonify({'ok': False, 'error': 'Nombre y lugar_id requeridos'}), 400

    modo = data.get('modo', 'single')  # 'single' o 'multiple'
    lugar_id = data['lugar_id']
    nombre = data['nombre']

    conn, plaza = get_db_for_request()
    username = get_username_from_request()

    try:
        with conn.cursor() as cursor:
            # Crear o buscar sector
            cursor.execute("SELECT sector_id FROM sector WHERE sector_nombre = %s", (nombre,))
            existing = cursor.fetchone()

            if existing:
                sector_id = existing['sector_id']
            else:
                cursor.execute("INSERT INTO sector (sector_nombre) VALUES (%s)", (nombre,))
                conn.commit()
                sector_id = cursor.lastrowid

            if modo == 'single':
                # Agregar a un solo rubro
                if not data.get('rubro_id'):
                    return jsonify({'ok': False, 'error': 'rubro_id requerido para modo single'}), 400

                cursor.execute("""
                    INSERT INTO lrsi (lrsi_lugar, lrsi_rubro, lrsi_sector, lrsi_item, lrsi_creado_por)
                    VALUES (%s, %s, %s, NULL, %s)
                """, (lugar_id, data['rubro_id'], sector_id, username))
            else:
                # Agregar a múltiples rubros
                rubro_ids = data.get('rubro_ids', [])
                if not rubro_ids:
                    return jsonify({'ok': False, 'error': 'rubro_ids requerido para modo multiple'}), 400

                for rubro_id in rubro_ids:
                    cursor.execute("""
                        INSERT INTO lrsi (lrsi_lugar, lrsi_rubro, lrsi_sector, lrsi_item, lrsi_creado_por)
                        VALUES (%s, %s, %s, NULL, %s)
                    """, (lugar_id, rubro_id, sector_id, username))

            conn.commit()

        return jsonify({'ok': True, 'sector_id': sector_id})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@catalogos_bp.route('/sectores/<int:sector_id>', methods=['PUT'])
@require_plaza
def editar_sector(sector_id):
    data = request.get_json()
    if not data or not data.get('nombre'):
        return jsonify({'ok': False, 'error': 'Nombre requerido'}), 400

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("UPDATE sector SET sector_nombre = %s WHERE sector_id = %s", (data['nombre'], sector_id))
            conn.commit()
        return jsonify({'ok': True})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@catalogos_bp.route('/sectores/<int:sector_id>', methods=['DELETE'])
@require_plaza
def eliminar_sector(sector_id):
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            # Eliminar LRSI entries
            cursor.execute("DELETE FROM lrsi WHERE lrsi_sector = %s", (sector_id,))
            # Eliminar sector
            cursor.execute("DELETE FROM sector WHERE sector_id = %s", (sector_id,))
            conn.commit()
        return jsonify({'ok': True})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


# ========== ITEM ==========
@catalogos_bp.route('/items', methods=['POST'])
@require_plaza
def crear_item():
    data = request.get_json()
    if not data or not data.get('nombre') or not data.get('lugar_id') or not data.get('rubro_id'):
        return jsonify({'ok': False, 'error': 'Nombre, lugar_id y rubro_id requeridos'}), 400

    modo = data.get('modo', 'single')  # 'single' o 'multiple'
    lugar_id = data['lugar_id']
    rubro_id = data['rubro_id']
    nombre = data['nombre']

    conn, plaza = get_db_for_request()
    username = get_username_from_request()

    try:
        with conn.cursor() as cursor:
            # Crear o buscar item
            cursor.execute("SELECT item_id FROM item WHERE item_nombre = %s", (nombre,))
            existing = cursor.fetchone()

            if existing:
                item_id = existing['item_id']
            else:
                cursor.execute("INSERT INTO item (item_nombre) VALUES (%s)", (nombre,))
                conn.commit()
                item_id = cursor.lastrowid

            if modo == 'single':
                # Agregar a un solo sector
                if not data.get('sector_id'):
                    return jsonify({'ok': False, 'error': 'sector_id requerido para modo single'}), 400

                cursor.execute("""
                    INSERT INTO lrsi (lrsi_lugar, lrsi_rubro, lrsi_sector, lrsi_item, lrsi_creado_por)
                    VALUES (%s, %s, %s, %s, %s)
                """, (lugar_id, rubro_id, data['sector_id'], item_id, username))
            else:
                # Agregar a múltiples sectores
                sector_ids = data.get('sector_ids', [])
                if not sector_ids:
                    return jsonify({'ok': False, 'error': 'sector_ids requerido para modo multiple'}), 400

                for sector_id in sector_ids:
                    cursor.execute("""
                        INSERT INTO lrsi (lrsi_lugar, lrsi_rubro, lrsi_sector, lrsi_item, lrsi_creado_por)
                        VALUES (%s, %s, %s, %s, %s)
                    """, (lugar_id, rubro_id, sector_id, item_id, username))

            conn.commit()

        return jsonify({'ok': True, 'item_id': item_id})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@catalogos_bp.route('/items/<int:item_id>', methods=['PUT'])
@require_plaza
def editar_item(item_id):
    data = request.get_json()
    if not data or not data.get('nombre'):
        return jsonify({'ok': False, 'error': 'Nombre requerido'}), 400

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("UPDATE item SET item_nombre = %s WHERE item_id = %s", (data['nombre'], item_id))
            conn.commit()
        return jsonify({'ok': True})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@catalogos_bp.route('/items/<int:item_id>', methods=['DELETE'])
@require_plaza
def eliminar_item(item_id):
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            # Eliminar LRSI entries
            cursor.execute("DELETE FROM lrsi WHERE lrsi_item = %s", (item_id,))
            # Eliminar item
            cursor.execute("DELETE FROM item WHERE item_id = %s", (item_id,))
            conn.commit()
        return jsonify({'ok': True})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


# ========== GET ALL (Master Tables) ==========
@catalogos_bp.route('/rubros/all', methods=['GET'])
@require_plaza
def get_all_rubros():
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT rubro_id, rubro_nombre FROM rubro ORDER BY rubro_nombre")
            rubros = cursor.fetchall()
        return jsonify({'ok': True, 'data': rubros})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@catalogos_bp.route('/sectores/all', methods=['GET'])
@require_plaza
def get_all_sectores():
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT sector_id, sector_nombre FROM sector ORDER BY sector_nombre")
            sectores = cursor.fetchall()
        return jsonify({'ok': True, 'data': sectores})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@catalogos_bp.route('/items/all', methods=['GET'])
@require_plaza
def get_all_items():
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT item_id, item_nombre FROM item ORDER BY item_nombre")
            items = cursor.fetchall()
        return jsonify({'ok': True, 'data': items})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


# ========== ASSOCIATE (Create LRSI entries for existing entities) ==========
@catalogos_bp.route('/rubros/associate', methods=['POST'])
@require_plaza
def associate_rubros():
    data = request.get_json()
    if not data or not data.get('lugar_id') or not data.get('rubro_ids'):
        return jsonify({'ok': False, 'error': 'lugar_id y rubro_ids requeridos'}), 400

    lugar_id = data['lugar_id']
    rubro_ids = data['rubro_ids']

    conn, plaza = get_db_for_request()
    username = get_username_from_request()

    try:
        with conn.cursor() as cursor:
            for rubro_id in rubro_ids:
                # Verificar si ya existe la combinación
                cursor.execute("""
                    SELECT COUNT(*) as cnt FROM lrsi
                    WHERE lrsi_lugar = %s AND lrsi_rubro = %s AND lrsi_sector IS NULL AND lrsi_item IS NULL
                """, (lugar_id, rubro_id))
                result = cursor.fetchone()

                if result['cnt'] == 0:
                    cursor.execute("""
                        INSERT INTO lrsi (lrsi_lugar, lrsi_rubro, lrsi_sector, lrsi_item, lrsi_creado_por)
                        VALUES (%s, %s, NULL, NULL, %s)
                    """, (lugar_id, rubro_id, username))

            conn.commit()
        return jsonify({'ok': True})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@catalogos_bp.route('/sectores/associate', methods=['POST'])
@require_plaza
def associate_sectores():
    data = request.get_json()
    if not data or not data.get('lugar_id') or not data.get('rubro_id') or not data.get('sector_ids'):
        return jsonify({'ok': False, 'error': 'lugar_id, rubro_id y sector_ids requeridos'}), 400

    lugar_id = data['lugar_id']
    rubro_id = data['rubro_id']
    sector_ids = data['sector_ids']

    conn, plaza = get_db_for_request()
    username = get_username_from_request()

    try:
        with conn.cursor() as cursor:
            for sector_id in sector_ids:
                # Verificar si ya existe la combinación
                cursor.execute("""
                    SELECT COUNT(*) as cnt FROM lrsi
                    WHERE lrsi_lugar = %s AND lrsi_rubro = %s AND lrsi_sector = %s AND lrsi_item IS NULL
                """, (lugar_id, rubro_id, sector_id))
                result = cursor.fetchone()

                if result['cnt'] == 0:
                    cursor.execute("""
                        INSERT INTO lrsi (lrsi_lugar, lrsi_rubro, lrsi_sector, lrsi_item, lrsi_creado_por)
                        VALUES (%s, %s, %s, NULL, %s)
                    """, (lugar_id, rubro_id, sector_id, username))

            conn.commit()
        return jsonify({'ok': True})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@catalogos_bp.route('/items/associate', methods=['POST'])
@require_plaza
def associate_items():
    data = request.get_json()
    if not data or not data.get('lugar_id') or not data.get('rubro_id') or not data.get('sector_id') or not data.get('item_ids'):
        return jsonify({'ok': False, 'error': 'lugar_id, rubro_id, sector_id y item_ids requeridos'}), 400

    lugar_id = data['lugar_id']
    rubro_id = data['rubro_id']
    sector_id = data['sector_id']
    item_ids = data['item_ids']

    conn, plaza = get_db_for_request()
    username = get_username_from_request()

    try:
        with conn.cursor() as cursor:
            for item_id in item_ids:
                # Verificar si ya existe la combinación
                cursor.execute("""
                    SELECT COUNT(*) as cnt FROM lrsi
                    WHERE lrsi_lugar = %s AND lrsi_rubro = %s AND lrsi_sector = %s AND lrsi_item = %s
                """, (lugar_id, rubro_id, sector_id, item_id))
                result = cursor.fetchone()

                if result['cnt'] == 0:
                    cursor.execute("""
                        INSERT INTO lrsi (lrsi_lugar, lrsi_rubro, lrsi_sector, lrsi_item, lrsi_creado_por)
                        VALUES (%s, %s, %s, %s, %s)
                    """, (lugar_id, rubro_id, sector_id, item_id, username))

            conn.commit()
        return jsonify({'ok': True})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()
