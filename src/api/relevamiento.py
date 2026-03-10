"""
Blueprint: Relevamiento de Inmueble
POST /api/relevamiento/parsear  - Lee Excel subido y devuelve JSON con items
POST /api/relevamiento/exportar - Escribe marcas X al Excel y devuelve el archivo
"""
from flask import Blueprint, request, jsonify, send_file
import openpyxl
import zipfile
import re
import io
import json as json_lib
import traceback

relevamiento_bp = Blueprint('relevamiento', __name__, url_prefix='/api')


def _sv(val):
    """String value: convierte valor de celda a string limpio."""
    return str(val).strip() if val is not None else ''


def _is_section_header(a, b, d, e):
    """
    True si la fila es un encabezado de sección (ej: ESTAR COMEDOR, BAÑO).
    Condición: col A tiene texto, cols B/D/E están vacías, y el texto
    contiene alguna palabra clave de habitación.
    """
    if not a or b or d or e:
        return False
    a_str = _sv(a).upper()
    keywords = ['ESTAR', 'BALC', 'PASILLO', 'COCINA', 'BA\xd1O', 'BANO', 'DORMITORIO']
    return any(k in a_str for k in keywords)


ALLOWED_EXT = ('.xlsx', '.xls')


@relevamiento_bp.route('/relevamiento/parsear', methods=['POST'])
def parsear_excel():
    """
    Recibe el Excel de checklist, lo parsea con openpyxl y devuelve:
    {
      ok: true,
      meta: { edificio, unidad, pack, filename },
      items: [{ row, seccion, rubro, item, inconveniente, detalle, estado, obs }]
    }
    """
    if 'file' not in request.files:
        return jsonify({'ok': False, 'error': 'No se recibió archivo'}), 400

    uploaded = request.files['file']
    fn = uploaded.filename or ''
    if not any(fn.lower().endswith(ext) for ext in ALLOWED_EXT):
        return jsonify({'ok': False, 'error': 'Solo se aceptan archivos Excel (.xlsx, .xls)'}), 400

    try:
        raw = uploaded.read()
        wb = openpyxl.load_workbook(io.BytesIO(raw), data_only=True)
        ws = wb.active

        # ── Extraer metadata (primeras 5 filas) ──────────────────────────────
        meta = {'edificio': '', 'unidad': '', 'pack': '', 'filename': fn}
        for row in ws.iter_rows(min_row=1, max_row=5, values_only=True):
            row = list(row) + [None] * 15  # garantizar largo
            l_val = _sv(row[11]).upper()   # col L
            m_val = _sv(row[12])           # col M
            if 'EDIFICIO' in l_val:
                meta['edificio'] = m_val
            elif 'PISO' in l_val or 'DEPTO' in l_val:
                meta['unidad'] = m_val
            elif 'PACK' in l_val:
                meta['pack'] = m_val

        # ── Parsear items (desde fila 9) ──────────────────────────────────────
        items = []
        seccion = ''
        rubro = ''
        item_name = ''

        for row_idx, row in enumerate(ws.iter_rows(min_row=9, max_row=ws.max_row, values_only=True), 9):
            row = list(row) + [None] * 15  # garantizar largo
            a = row[0]
            b = row[1]
            # c = row[2]  (no usado)
            d = row[3]
            e = row[4]
            f_val = row[5]   # Columna F = OK
            k_val = row[10]  # Columna K = Especificación/Observación

            # Fila completamente vacía
            if not any([a, b, d, e, f_val]):
                continue

            # Encabezado de sección (ej: ESTAR COMEDOR)
            if _is_section_header(a, b, d, e):
                seccion = _sv(a)
                continue

            # Actualizar contexto acumulativo
            if a:
                rubro = _sv(a)
            if b:
                item_name = _sv(b).replace('\n', ' ').strip()

            # Fila checkeable: tiene D (inconveniente) o E (detalle)
            if d or e:
                f_str = _sv(f_val)
                k_str = _sv(k_val)
                has_x = f_str.upper().strip() == 'X'

                items.append({
                    'row': row_idx,
                    'seccion': seccion,
                    'rubro': rubro,
                    'item': item_name,
                    'inconveniente': _sv(d),
                    'detalle': _sv(e),
                    'estado': 'x' if has_x else '',
                    'obs': k_str,
                })

        return jsonify({'ok': True, 'meta': meta, 'items': items})

    except Exception:
        traceback.print_exc()
        return jsonify({'ok': False, 'error': 'Error al procesar el archivo Excel'}), 500


def _xml_escape(val):
    """Escapa caracteres especiales XML."""
    return (str(val)
            .replace('&', '&amp;')
            .replace('<', '&lt;')
            .replace('>', '&gt;')
            .replace('"', '&quot;')
            .replace("'", '&apos;'))


def _write_cell(xml_str, cell_ref, row_num, value):
    """
    Inserta o reemplaza una celda en el XML del sheet usando formato inlineStr.
    Busca si la celda ya existe; si no, la inyecta en la fila correspondiente.
    Si la fila tampoco existe, la crea en sheetData.
    """
    safe_val = _xml_escape(value)
    new_cell = f'<c r="{cell_ref}" t="inlineStr"><is><t>{safe_val}</t></is></c>'

    # ¿La celda ya existe? (self-closing o con contenido)
    existing = re.search(rf'<c r="{re.escape(cell_ref)}"[^/]*/>', xml_str)
    if existing is None:
        existing = re.search(
            rf'<c r="{re.escape(cell_ref)}"[^>]*>.*?</c>', xml_str, re.DOTALL
        )

    if existing:
        xml_str = xml_str[:existing.start()] + new_cell + xml_str[existing.end():]
    else:
        # Buscar la fila e inyectar antes de </row>
        row_match = re.search(
            rf'(<row\b[^>]*\br="{row_num}"[^>]*>)(.*?)(</row>)',
            xml_str, re.DOTALL
        )
        if row_match:
            xml_str = (xml_str[:row_match.start(3)]
                       + new_cell
                       + xml_str[row_match.start(3):])
        else:
            # La fila no existe: crear antes de </sheetData>
            sheet_end = xml_str.rfind('</sheetData>')
            if sheet_end >= 0:
                new_row = f'<row r="{row_num}">{new_cell}</row>'
                xml_str = xml_str[:sheet_end] + new_row + xml_str[sheet_end:]

    return xml_str


def _patch_xml(xml_str, marks):
    """Aplica todas las marcas al XML del sheet."""
    for row_key, mark_data in marks.items():
        try:
            row_num = int(row_key)
            estado = (mark_data.get('estado') or '').upper().strip()
            obs = (mark_data.get('obs') or '').strip()
            if estado == 'X':
                xml_str = _write_cell(xml_str, f'F{row_num}', row_num, 'X')
            if obs:
                xml_str = _write_cell(xml_str, f'K{row_num}', row_num, obs)
        except (ValueError, TypeError):
            continue
    return xml_str


@relevamiento_bp.route('/relevamiento/exportar', methods=['POST'])
def exportar_excel():
    """
    Recibe el Excel original + JSON de marcas, escribe las marcas X en las
    celdas correspondientes (col F = X, col K = observación) y devuelve
    el archivo modificado preservando imágenes, dibujos y formato original.

    Usa enfoque zipfile para no perder los binarios del xlsx (plano EMF, etc.).

    Marks format (form field 'marks'):
    { "11": { "estado": "x", "obs": "texto" }, "85": { "estado": "x", "obs": "" } }
    """
    if 'file' not in request.files:
        return jsonify({'ok': False, 'error': 'No se recibió archivo'}), 400

    uploaded = request.files['file']
    marks_raw = request.form.get('marks', '{}')

    try:
        marks = json_lib.loads(marks_raw)
    except Exception:
        marks = {}

    try:
        raw = uploaded.read()
        out = io.BytesIO()

        # ── Zipfile: copia todo intacto, solo parchea sheet1.xml ─────────────
        with zipfile.ZipFile(io.BytesIO(raw), 'r') as zin:
            with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as zout:
                for item in zin.infolist():
                    data = zin.read(item.filename)
                    if item.filename == 'xl/worksheets/sheet1.xml':
                        xml_str = data.decode('utf-8')
                        xml_str = _patch_xml(xml_str, marks)
                        data = xml_str.encode('utf-8')
                    zout.writestr(item, data)

        out.seek(0)
        filename = uploaded.filename or 'checklist.xlsx'
        return send_file(
            out,
            as_attachment=True,
            download_name=filename,
            mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )

    except Exception:
        traceback.print_exc()
        return jsonify({'ok': False, 'error': 'Error al generar el archivo'}), 500
