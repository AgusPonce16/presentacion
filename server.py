"""
PILAY Post Entrega - Entry Point
Servidor Flask con Blueprints modulares, Jinja2 templates y soporte multi-plaza.
"""
from dotenv import load_dotenv
load_dotenv()

from flask import Flask
from flask_cors import CORS
from src.helpers.json_provider import CustomJSONProvider
from src.helpers.extensions import limiter
import os

# --- App ---
app = Flask(
    __name__,
    static_folder='static',
    static_url_path='/static',
    template_folder='templates'
)
app.json_provider_class = CustomJSONProvider
app.json = CustomJSONProvider(app)
app.secret_key = os.environ.get('SECRET_KEY', 'dev-only-key-change-in-prod')

# --- CORS ---
cors_origins = os.environ.get('CORS_ORIGINS', 'http://localhost:5000').split(',')
CORS(app, origins=cors_origins)

# --- Rate Limiting ---
limiter.init_app(app)

# --- Uploads ---
UPLOAD_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'uploads')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

# --- Registrar Blueprints (API) ---
from src.api.auth import auth_bp
from src.api.reclamos import reclamos_bp
from src.api.catalogos import catalogos_bp
from src.api.usuario import usuario_bp
from src.api.admin_reclamos import admin_reclamos_bp
from src.api.admin_edificios import admin_edificios_bp
from src.api.admin_usuarios import admin_usuarios_bp
from src.api.admin_proveedores import admin_proveedores_bp
from src.api.boleta_proveedor import boleta_proveedor_bp
from src.api.archivos import archivos_bp
from src.api.admin_estadisticas import admin_estadisticas_bp
from src.api.relevamiento import relevamiento_bp
from src.api.chatbot import chatbot_bp

app.register_blueprint(auth_bp)
app.register_blueprint(reclamos_bp)
app.register_blueprint(catalogos_bp)
app.register_blueprint(usuario_bp)
app.register_blueprint(admin_reclamos_bp)
app.register_blueprint(admin_edificios_bp)
app.register_blueprint(admin_usuarios_bp)
app.register_blueprint(admin_proveedores_bp)
app.register_blueprint(boleta_proveedor_bp)
app.register_blueprint(archivos_bp)
app.register_blueprint(admin_estadisticas_bp)
app.register_blueprint(relevamiento_bp)
app.register_blueprint(chatbot_bp)

# --- Registrar Blueprint de vistas (Jinja2) ---
from src.views.routes import views_bp
app.register_blueprint(views_bp)

# --- Ruta para uploads ---
from flask import send_from_directory

@app.route('/uploads/<path:filename>')
def serve_uploads(filename):
    return send_from_directory(UPLOAD_FOLDER, filename)


# --- Iniciar ---
if __name__ == '__main__':
    from src.database.config import PLAZA_DB_CONFIGS
    print("=" * 50)
    print("  PILAY Post Entrega - Servidor Multi-Plaza")
    print("  Plazas configuradas:")
    for plaza, cfg in PLAZA_DB_CONFIGS.items():
        print(f"    {plaza.upper()}: {cfg['database']}@{cfg['host']}:{cfg['port']}")
    debug = os.environ.get('FLASK_DEBUG', 'false').lower() == 'true'
    host = os.environ.get('FLASK_HOST', '0.0.0.0')
    port = int(os.environ.get('FLASK_PORT', 5000))
    print(f"  URL: http://localhost:{port}")
    print(f"  Debug: {debug}")
    print("=" * 50)
    app.run(debug=debug, host=host, port=port)
