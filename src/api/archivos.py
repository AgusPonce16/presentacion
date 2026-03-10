"""
Blueprint: Archivos/Evidencias
GET    /api/reclamos/<id>/archivos
POST   /api/reclamos/<id>/archivos
DELETE /api/archivos/<id>
"""
from flask import Blueprint, request, jsonify, current_app
from src.database.connection import get_db_for_request, require_plaza
from werkzeug.utils import secure_filename
import os
import uuid

archivos_bp = Blueprint('archivos', __name__, url_prefix='/api')


@archivos_bp.route('/reclamos/<int:reclamo_id>/archivos', methods=['GET'])
@require_plaza
def get_archivos(reclamo_id):
    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT * FROM archivos
                WHERE arch_reclamo_id = %s
                ORDER BY arch_fecha DESC, arch_hora DESC
            """, (reclamo_id,))
            archivos = cursor.fetchall()
        return jsonify({'ok': True, 'archivos': archivos})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@archivos_bp.route('/reclamos/<int:reclamo_id>/archivos', methods=['POST'])
@require_plaza
def crear_archivo(reclamo_id):
    if 'archivo' not in request.files:
        return jsonify({'ok': False, 'error': 'No se envió archivo'}), 400

    archivo = request.files['archivo']
    tipo_trabajo = request.form.get('tipo_trabajo', '').strip()
    descripcion = request.form.get('descripcion', '').strip()
    usuario = request.form.get('usuario', '')

    if not archivo.filename:
        return jsonify({'ok': False, 'error': 'Archivo vacío'}), 400
    if not tipo_trabajo:
        return jsonify({'ok': False, 'error': 'Tipo de trabajo requerido'}), 400

    ext = archivo.filename.rsplit('.', 1)[-1].lower() if '.' in archivo.filename else ''
    image_exts = {'jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'}
    arch_tipo = 'foto' if ext in image_exts else 'documento'

    upload_folder = current_app.config['UPLOAD_FOLDER']
    unique_name = f"{uuid.uuid4().hex}_{secure_filename(archivo.filename)}"
    filepath = os.path.join(upload_folder, unique_name)
    archivo.save(filepath)

    file_size = os.path.getsize(filepath)

    conn, plaza = get_db_for_request()
    try:
        with conn.cursor() as cursor:
            cursor.execute("""
                INSERT INTO archivos (arch_reclamo_id, arch_tipo, arch_nombre, arch_url,
                    arch_size, arch_descripcion, arch_trabajo, arch_usuario,
                    arch_fecha, arch_hora)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, CURDATE(), CURTIME())
            """, (reclamo_id, arch_tipo, archivo.filename, unique_name,
                  str(file_size), descripcion, tipo_trabajo, usuario))
            conn.commit()
            arch_id = cursor.lastrowid

        return jsonify({'ok': True, 'archivo': {
            'arch_id': arch_id,
            'arch_tipo': arch_tipo,
            'arch_nombre': archivo.filename,
            'arch_url': unique_name
        }})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()


@archivos_bp.route('/archivos/<int:arch_id>', methods=['DELETE'])
@require_plaza
def delete_archivo(arch_id):
    conn, plaza = get_db_for_request()
    try:
        upload_folder = current_app.config['UPLOAD_FOLDER']
        with conn.cursor() as cursor:
            cursor.execute("SELECT arch_url FROM archivos WHERE arch_id = %s", (arch_id,))
            row = cursor.fetchone()
            if row and row['arch_url']:
                filepath = os.path.join(upload_folder, row['arch_url'])
                if os.path.exists(filepath):
                    os.remove(filepath)
            cursor.execute("DELETE FROM archivos WHERE arch_id = %s", (arch_id,))
            conn.commit()
        return jsonify({'ok': True, 'mensaje': 'Archivo eliminado'})
    except Exception as e:
        print(f"[ERROR] {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
    finally:
        if conn:
            conn.close()
