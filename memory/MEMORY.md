# Memoria del Proyecto - Post Entrega PILAY

## Entorno Docker (servidor ARGDOCKER01)

- **Servidor:** 10.10.240.4, usuario SSH: pilay → sudo su deploy
- **Proyecto en servidor:** `/var/www/post-entrega/dev/post-entrega`
- **Compose:** `/var/www/post-entrega/_infra/dev/compose.yaml`
- **Red Docker:** `arkay_net` (externa, compartida entre contenedores)
- **Flask container:** `post_entrega_dev_app` → puerto `127.0.0.1:5001`
- **MySQL container:** `mysql_pilay` → solo accesible dentro de `arkay_net` (sin puerto expuesto al host)
- **Deploy:** `git pull && docker restart post_entrega_dev_app`

## MySQL 8 vs MySQL 5.7 (XAMPP local)

El servidor usa `mysql:latest` (MySQL 8) con strict mode activado. XAMPP local usa MySQL 5.7.

### Problemas conocidos y fixes:

1. **`NULLIF(col, '0000-00-00')`** → falla en MySQL 8 (error 1525).
   Fix: `NULLIF(DATE_FORMAT(col, '%%Y-%%m-%%d'), '0000-00-00')`
   - Los `%%` son necesarios porque PyMySQL interpreta `%` como formato Python en queries con parámetros.

2. **`UPDATE` con fechas `0000-00-00`** → falla en MySQL 8 strict mode.
   Fix: `SET SESSION sql_mode = ''; UPDATE ... WHERE CAST(col AS CHAR) = '0000-00-00';`

3. **Limpiar fechas inválidas en BD:**
   ```bash
   docker exec -it mysql_pilay mysql -u entrega -pentregaPASS cba_test -e "SET SESSION sql_mode = ''; UPDATE admin SET adm_fecha_entrega = NULL WHERE CAST(adm_fecha_entrega AS CHAR) = '0000-00-00';"
   ```

## Ramas Git

- `dev` → desarrollo diario (rama activa)
- `test` → staging/QA
- `master` → producción (hosting compartido)
- Flujo: `dev → test → master`

## Debug en servidor

- Los `print()` de Flask están bufferizados en Docker → no aparecen en `docker logs`
- Para ver errores reales: cambiar `return jsonify({'ok': False, 'error': 'msg'})` a `str(e)` temporalmente, pushear y testear con curl
- Curl de prueba: `curl -s "http://127.0.0.1:5001/api/..." -H "X-Plaza: cba"`
