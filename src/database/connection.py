"""
Conexión a base de datos dinámica por plaza.
Usa DBUtils PooledDB para reutilizar conexiones entre requests.
"""
import threading
import pymysql
from dbutils.pooled_db import PooledDB
from flask import request, jsonify
from functools import wraps
from src.database.config import PLAZA_DB_CONFIGS, VALID_PLAZAS

_pools: dict = {}
_pool_lock = threading.Lock()


def _get_pool(plaza: str) -> PooledDB:
    """Lazy-initialize y retorna el pool de conexiones para una plaza."""
    if plaza not in _pools:
        with _pool_lock:
            if plaza not in _pools:
                cfg = PLAZA_DB_CONFIGS[plaza]
                _pools[plaza] = PooledDB(
                    creator=pymysql,
                    mincached=2,
                    maxcached=10,
                    maxconnections=20,
                    blocking=True,
                    cursorclass=pymysql.cursors.DictCursor,
                    host=cfg['host'],
                    port=cfg['port'],
                    user=cfg['user'],
                    password=cfg['password'],
                    database=cfg['database'],
                    charset=cfg['charset'],
                )
    return _pools[plaza]


def get_db(plaza):
    """Obtiene una conexión del pool para una plaza específica."""
    if plaza not in VALID_PLAZAS:
        raise ValueError(f"Plaza desconocida: {plaza}")
    return _get_pool(plaza).connection()


def get_plaza_from_request():
    """Extrae la plaza del request (header X-Plaza o query param)."""
    plaza = request.headers.get('X-Plaza') or request.args.get('plaza') or ''
    plaza = plaza.strip().lower()
    if plaza not in VALID_PLAZAS:
        return None
    return plaza


def get_username_from_request():
    """Extrae el username del request (header X-Username)."""
    username = request.headers.get('X-Username', '').strip()
    return username if username else None


def get_db_for_request():
    """Obtiene conexión BD para la plaza del request actual."""
    plaza = get_plaza_from_request()
    if not plaza:
        return None, None
    return get_db(plaza), plaza


def require_plaza(f):
    """Decorator: requiere header X-Plaza válido en el request."""
    @wraps(f)
    def decorated(*args, **kwargs):
        plaza = get_plaza_from_request()
        if not plaza:
            return jsonify({'ok': False, 'error': 'Plaza no especificada o inválida'}), 400
        return f(*args, **kwargs)
    return decorated
