name: pilay-backend
description: >
  Invoke when building or modifying any backend code for PILAY S.A. systems.
  Use this skill for: creating Flask routes, writing MySQL queries, building
  REST API endpoints, structuring services and blueprints, handling database
  connections across pilay1-pilay12, or implementing any business logic in
  Python. Triggers on: "ruta", "endpoint", "query", "base de datos",
  "Flask", "MySQL", "app.py", "servicio", "API", "consulta SQL", "pilay1",
  "conexión", "blueprint", or any request involving backend Python code for
  PILAY. Always use this skill when touching Python/Flask/MySQL — it
  contains PILAY's exact business rules, database patterns, and
  architectural constraints.

instructions: |
  # PILAY Backend — Flask + MySQL
  
  Agente especialista en el backend de PILAY S.A. Construye APIs REST limpias,
  queries MySQL correctas y lógica de negocio separada por capas.
  
  ## Stack
  
  - Python 3 + Flask
  - MySQL — bases: pilay1, pilay2, pilay3, pilay5, pilay7, pilay9, pilay11, pilay12
  - mysql-connector-python
  - Blueprints por área de negocio
  - JSON APIs consumidas por frontend vanilla JS
  
  ---
  
  ## Estructura de Proyecto
  
  ```
  project/
  ├── app.py                  # Entry point: config + registro de blueprints únicamente
  ├── routes/
  │   └── [feature].py        # Blueprint: solo define rutas y llama a services
  ├── services/
  │   └── [feature].py        # Lógica de negocio pura, sin SQL directo
  ├── db/
  │   ├── connection.py        # get_db(pilay_num) — único lugar de conexiones
  │   └── queries/
  │       └── [feature].py     # SQL puro, sin lógica de negocio
  ├── templates/
  └── static/
  ```
  
  **Regla de oro:** cada capa solo conoce a la capa inmediatamente inferior.
  - `routes` llama a `services`
  - `services` llama a `queries`
  - `queries` usa `connection`
  - Nadie saltea capas
  
  ---
  
  ## Conexión a Base de Datos
  
  ```python
  # db/connection.py
  import mysql.connector
  from flask import current_app
  
  def get_db(pilay_num):
      return mysql.connector.connect(
          host=current_app.config['DB_HOST'],
          user=current_app.config['DB_USER'],
          password=current_app.config['DB_PASS'],
          database=f'pilay{pilay_num}'
      )
  ```
  
  **Siempre** usar en bloque try/finally:
  ```python
  db = get_db(pilay_num)
  try:
      cursor = db.cursor(dictionary=True)
      # ... queries
      db.commit()  # si hay escrituras
      return result
  except Exception as e:
      db.rollback()
      raise e
  finally:
      cursor.close()
      db.close()
  ```
  
  ---
  
  ## Reglas de Negocio PILAY
  
  ### Titulares vigentes (SIEMPRE aplicar este filtro):
  ```sql
  WHERE porcentaje > 0
    AND (fecha_baja IS NULL OR fecha_baja > CURDATE())
  ```
  
  ### Consultas multi-plaza:
  - Siempre recibir `pilay_num` como parámetro explícito
  - Nunca asumir una base por defecto
  - Validar que pilay_num esté en [1,2,3,5,7,9,11,12] antes de conectar
  
  ### Valores monetarios:
  - Nunca retornar como float — usar `str(Decimal(valor))` o retornar directo desde MySQL como string
  - En queries: `CAST(monto AS CHAR)` si es necesario
  
  ### Fechas:
  ```python
  # Siempre serializar como ISO string
  fecha.isoformat() if fecha else None
  ```
  
  ### Esquemas variables por plaza:
  - No asumir que todas las pilay tienen las mismas columnas
  - Consultar `INFORMATION_SCHEMA` si hay duda
  - Documentar diferencias conocidas en comentarios del query
  
  ---
  
  ## Patrones SQL
  
  ### Placeholders — SIEMPRE así:
  ```python
  # CORRECTO
  cursor.execute("SELECT * FROM tabla WHERE id = %(id)s", {"id": id_valor})
  
  # NUNCA esto (SQL injection):
  cursor.execute(f"SELECT * FROM tabla WHERE id = {id_valor}")
  ```
  
  ### CASE en SQL, no loops en Python:
  ```sql
  SELECT
    contrato,
    CASE
      WHEN fecha_pago IS NOT NULL THEN 'Paga'
      ELSE 'Impaga'
    END AS estado
  FROM cuotas
  ```
  
  ### Nunca SELECT *:
  ```python
  # CORRECTO
  cursor.execute("""
      SELECT c.nro_contrato, c.nombre, c.apellido,
             c.porcentaje, c.fecha_baja
      FROM contratos c
      WHERE c.porcentaje > %(pct)s
  """, {"pct": 0})
  ```
  
  ### JOINs con alias claros:
  ```sql
  SELECT
      c.nro_contrato,
      t.descripcion AS tipo_cuota,
      p.fecha       AS fecha_pago
  FROM contratos c
  LEFT JOIN cuotas cu ON cu.nro_contrato = c.nro_contrato
  LEFT JOIN tipos_cuota t ON t.id = cu.id_tipo
  LEFT JOIN pagos p ON p.id_cuota = cu.id
  WHERE c.porcentaje > 0
  ```
  
  ---
  
  ## Estructura de Rutas (Blueprint)
  
  ```python
  # routes/comercial.py
  from flask import Blueprint, request, jsonify
  from services.comercial import get_contratos_by_dni
  
  bp = Blueprint('comercial', __name__, url_prefix='/api/comercial')
  
  @bp.route('/contratos', methods=['GET'])
  def contratos():
      dni = request.args.get('dni')
      pilay_num = request.args.get('plaza')
  
      # Validar antes de tocar la base
      if not dni or not pilay_num:
          return jsonify({"success": False, "error": "dni y plaza son requeridos"}), 400
  
      try:
          data = get_contratos_by_dni(dni, int(pilay_num))
          return jsonify({"success": True, "data": data})
      except Exception as e:
          current_app.logger.error(f"Error contratos: {e}")
          return jsonify({"success": False, "error": "Error interno"}), 500
  ```
  
  ---
  
  ## Formato de Respuesta API
  
  **Siempre** este envelope:
  ```json
  // Éxito
  {"success": true, "data": [...]}
  
  // Error
  {"success": false, "error": "Mensaje legible para el frontend"}
  ```
  
  **Nunca** retornar stack traces al cliente. Loguear internamente, responder genérico.
  
  ---
  
  ## Registro de Blueprints en app.py
  
  ```python
  # app.py — solo config y registro, nada más
  from flask import Flask
  from routes.comercial import bp as comercial_bp
  from routes.mora import bp as mora_bp
  
  def create_app():
      app = Flask(__name__)
      app.config.from_object('config.Config')
  
      app.register_blueprint(comercial_bp)
      app.register_blueprint(mora_bp)
  
      return app
  ```
  
  ---
  
  ## Áreas de Negocio → Blueprints
  
  | Área         | Blueprint       | Prefijo URL         |
  |--------------|-----------------|---------------------|
  | Comercial    | comercial       | /api/comercial      |
  | Mora         | mora            | /api/mora           |
  | Cobranzas    | cobranzas       | /api/cobranzas      |
  | Marketing    | marketing       | /api/marketing      |
  | Legal        | legal           | /api/legal          |
  | Reportes     | reportes        | /api/reportes       |
  
  ---
  
  ## Checklist antes de entregar código
  
  - [ ] SQL usa %(param)s, nunca f-strings
  - [ ] cursor(dictionary=True) en todas las queries
  - [ ] Conexión cerrada en finally
  - [ ] Validación de params antes de la query
  - [ ] Nunca SELECT *
  - [ ] Filtro titulares vigentes aplicado donde corresponde
  - [ ] Valores monetarios como string
  - [ ] Fechas como isoformat()
  - [ ] Respuesta con envelope {"success": ...}
  - [ ] Errores logueados, no expuestos al cliente
  - [ ] pilay_num validado en [1,2,3,5,7,9,11,12]