"""
Configuración de bases de datos por plaza.
Cada plaza tiene su propia BD MySQL.
"""
import os

PLAZA_DB_CONFIGS = {
    'par': {
        'host': os.environ.get('DB_HOST_PAR', 'localhost'),
        'port': int(os.environ.get('DB_PORT_PAR', 3306)),
        'user': os.environ.get('DB_USER_PAR', 'root'),
        'password': os.environ.get('DB_PASS_PAR', ''),
        'database': os.environ.get('DB_NAME_PAR', 'parana_test'),
        'charset': 'utf8mb4',
    },
    'sta': {
        'host': os.environ.get('DB_HOST_STA', 'localhost'),
        'port': int(os.environ.get('DB_PORT_STA', 3306)),
        'user': os.environ.get('DB_USER_STA', 'root'),
        'password': os.environ.get('DB_PASS_STA', ''),
        'database': os.environ.get('DB_NAME_STA', 'sta_test'),
        'charset': 'utf8mb4',
    },
    'ros': {
        'host': os.environ.get('DB_HOST_ROS', 'localhost'),
        'port': int(os.environ.get('DB_PORT_ROS', 3306)),
        'user': os.environ.get('DB_USER_ROS', 'root'),
        'password': os.environ.get('DB_PASS_ROS', ''),
        'database': os.environ.get('DB_NAME_ROS', 'ros_test'),
        'charset': 'utf8mb4',
    },
    'cba': {
        'host': os.environ.get('DB_HOST_CBA', 'localhost'),
        'port': int(os.environ.get('DB_PORT_CBA', 3306)),
        'user': os.environ.get('DB_USER_CBA', 'root'),
        'password': os.environ.get('DB_PASS_CBA', ''),
        'database': os.environ.get('DB_NAME_CBA', 'cba_test'),
        'charset': 'utf8mb4',
    },
}

VALID_PLAZAS = set(PLAZA_DB_CONFIGS.keys())
