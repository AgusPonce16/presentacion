"""
Funciones auxiliares de autenticación.
"""
import hashlib


def check_password(input_password, stored_password):
    """Compara contraseña ingresada con la almacenada.
    Soporta: texto plano, MD5, SHA1"""
    if not stored_password:
        return False
    if input_password == stored_password:
        return True
    md5_hash = hashlib.md5(input_password.encode()).hexdigest()
    if md5_hash == stored_password:
        return True
    sha1_hash = hashlib.sha1(input_password.encode()).hexdigest()
    if sha1_hash == stored_password:
        return True
    return False


def get_iniciales(nombre, apellido):
    """Genera iniciales a partir del nombre y apellido"""
    n = (nombre or '').strip()
    a = (apellido or '').strip()
    ini = ''
    if n:
        ini += n[0].upper()
    if a:
        ini += a[0].upper()
    return ini or 'US'
