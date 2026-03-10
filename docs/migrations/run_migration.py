"""Script de migración para sta_test y ros_test"""
import pymysql

def migrate_db(db_name):
    print(f'\n{"="*60}')
    print(f'  MIGRANDO: {db_name}')
    print(f'{"="*60}')

    conn = pymysql.connect(host='localhost', port=3306, user='root', password='', database=db_name, charset='utf8mb4', autocommit=True)
    cursor = conn.cursor()

    def run(desc, sql):
        try:
            cursor.execute(sql)
            print(f'  OK: {desc}')
            return True
        except Exception as e:
            print(f'  ERROR ({desc}): {e}')
            return False

    # PASO 1: Archivos
    run('Crear tabla archivos', """CREATE TABLE IF NOT EXISTS archivos (
      arch_id int(11) NOT NULL AUTO_INCREMENT, arch_reclamo_id int(11) NOT NULL DEFAULT 0,
      arch_tipo enum('foto','documento','nota') NOT NULL, arch_nombre varchar(255) DEFAULT NULL,
      arch_url varchar(255) DEFAULT NULL, arch_size varchar(30) DEFAULT NULL,
      arch_descripcion text DEFAULT NULL, arch_descripcion2 text DEFAULT NULL,
      arch_trabajo text DEFAULT NULL, arch_usuario varchar(60) DEFAULT NULL,
      arch_fecha date DEFAULT NULL, arch_hora time DEFAULT NULL, arch_leido varchar(60) DEFAULT NULL,
      PRIMARY KEY (arch_id), KEY idx_arch_reclamo (arch_reclamo_id), KEY idx_arch_tipo (arch_tipo)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8""")

    cursor.execute('SHOW TABLES LIKE "files"')
    if cursor.fetchone():
        run('Migrar files', """INSERT INTO archivos (arch_reclamo_id, arch_tipo, arch_nombre, arch_url, arch_size, arch_descripcion, arch_usuario, arch_fecha)
        SELECT 0, 'foto', f.name, f.url, f.size, CONCAT_WS(' - ', f.title, f.description), NULL, NULL FROM files f WHERE f.name IS NOT NULL""")

    cursor.execute('SHOW TABLES LIKE "files_doc"')
    if cursor.fetchone():
        run('Migrar files_doc', """INSERT INTO archivos (arch_reclamo_id, arch_tipo, arch_nombre, arch_url, arch_size, arch_descripcion, arch_usuario, arch_fecha)
        SELECT COALESCE(fd.doc_pro_id, 0), 'documento', fd.doc_nombre, fd.doc_nombre, fd.doc_size, NULL, fd.doc_subido, NULL FROM files_doc fd""")

    cursor.execute('SHOW TABLES LIKE "notas"')
    if cursor.fetchone():
        run('Migrar notas', """INSERT INTO archivos (arch_reclamo_id, arch_tipo, arch_nombre, arch_url, arch_size, arch_descripcion, arch_descripcion2, arch_trabajo, arch_usuario, arch_fecha, arch_hora, arch_leido)
        SELECT n.notas_reclamo_id, 'nota', CONCAT('Nota #', n.notas_id), NULL, NULL, n.notas_msg, n.notas_msg2, n.notas_trabajo, n.notas_user, n.notas_dia, n.notas_hora, n.notas_leido FROM notas n""")

    # PASO 2: Rechazado
    run('Crear rechazado_nuevo', """CREATE TABLE IF NOT EXISTS rechazado_nuevo (
      re_id int(11) NOT NULL AUTO_INCREMENT, re_pro_id int(11) NOT NULL,
      re_fecha date NOT NULL, re_usuario varchar(60) NOT NULL, re_motivo text NOT NULL,
      PRIMARY KEY (re_id), KEY idx_re_pro_id (re_pro_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8""")
    run('Migrar rechazado', """INSERT INTO rechazado_nuevo (re_id, re_pro_id, re_fecha, re_usuario, re_motivo)
    SELECT r.re_id, r.re_pro_id, r.re_fecha, COALESCE(a.adm_user, CAST(r.re_pro_admin AS CHAR)), COALESCE(r.re_motivo, '')
    FROM rechazado r LEFT JOIN admin a ON r.re_pro_admin = a.adm_id""")
    run('Drop rechazado viejo', 'DROP TABLE IF EXISTS rechazado')
    run('Renombrar rechazado_nuevo', 'ALTER TABLE rechazado_nuevo RENAME TO rechazado')

    # PASO 3: prove_cat_id
    run('Rename prove_rubro_id', 'ALTER TABLE proveedor CHANGE prove_rubro_id prove_cat_id varchar(3) NOT NULL')

    # PASO 4: lugar -> sector + nueva lugar
    run('Rename lugar -> sector', 'ALTER TABLE lugar RENAME TO sector')
    run('Rename lugar_id -> sector_id', 'ALTER TABLE sector CHANGE lugar_id sector_id smallint(6) NOT NULL AUTO_INCREMENT')
    run('Rename lugar_nombre -> sector_nombre', 'ALTER TABLE sector CHANGE lugar_nombre sector_nombre varchar(40) NOT NULL')
    run('Drop lugar_rubro', 'ALTER TABLE sector DROP COLUMN lugar_rubro')
    run('Crear nueva tabla lugar', """CREATE TABLE lugar (
      lugar_id smallint(6) NOT NULL AUTO_INCREMENT, lugar_nombre varchar(40) NOT NULL, PRIMARY KEY (lugar_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8""")
    run('Insertar 4 lugares', """INSERT INTO lugar (lugar_id, lugar_nombre) VALUES
    (1, 'Espacios comunes'), (2, 'Departamento'), (3, 'Cochera'), (4, 'Local comercial')""")
    run('Add pro_sector', 'ALTER TABLE problema ADD COLUMN pro_sector int(2) NULL AFTER pro_lugar')
    run('Copy pro_lugar -> pro_sector', 'UPDATE problema SET pro_sector = pro_lugar')
    run('Set pro_lugar = 2', 'UPDATE problema SET pro_lugar = 2')

    # PASO 5: LRSI
    run('Crear tabla LRSI', """CREATE TABLE lrsi (
      lrsi_id int(11) NOT NULL AUTO_INCREMENT, lrsi_lugar smallint(6) DEFAULT NULL,
      lrsi_rubro int(11) DEFAULT NULL, lrsi_sector smallint(6) DEFAULT NULL,
      lrsi_item int(3) DEFAULT NULL, lrsi_fecha_creacion datetime DEFAULT CURRENT_TIMESTAMP,
      lrsi_creado_por varchar(50) DEFAULT NULL, PRIMARY KEY (lrsi_id),
      KEY idx_lrsi_lugar (lrsi_lugar), KEY idx_lrsi_rubro (lrsi_rubro),
      KEY idx_lrsi_sector (lrsi_sector), KEY idx_lrsi_item (lrsi_item)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8""")

    # Insert sectors/rubros from Parana
    parana_sectors = [(1,'Amoblamiento'),(2,'Asador'),(3,'Balcon'),(4,'Bano'),(5,'Baulera'),(6,'Cochera'),(7,'Cocina'),(8,'Dormitorio'),(9,'Edificio'),(10,'Electricos'),(11,'Espacios comunes'),(12,'Estar comedor'),(13,'Lavadero'),(14,'Madera'),(15,'Otro problema / Otros'),(16,'Pasillo'),(17,'Placard'),(18,'Todos cubierta'),(19,'Todos pintura'),(20,'Todos pisos'),(21,'Ver todos gas')]
    for sid, sname in parana_sectors:
        try: cursor.execute('INSERT IGNORE INTO sector (sector_id, sector_nombre) VALUES (%s, %s)', (sid, sname))
        except: pass

    parana_rubros = [(1,'Instalaciones sanitarias'),(2,'Instalacion de gas'),(3,'Equipamiento'),(4,'Aberturas'),(5,'Pintura'),(6,'Instalacion electrica'),(7,'Pisos'),(8,'Cielorraso'),(9,'Problemas'),(10,'Escalera'),(11,'Cubiertas'),(12,'Palier'),(13,'Hall ingreso'),(14,'Cochera'),(15,'Porton Vehicular'),(16,'Tanques de agua'),(17,'Sala de maquinas')]
    for rid, rname in parana_rubros:
        try: cursor.execute('INSERT IGNORE INTO rubro (rubro_id, rubro_nombre) VALUES (%s, %s)', (rid, rname))
        except: pass

    # LRSI Espacios comunes
    lrsi_esp = [(1,1,4,None,None),(2,1,14,None,None),(3,1,11,None,None),(4,1,10,None,None),(5,1,12,None,None),(6,1,13,None,None),(7,1,5,None,None),(8,1,15,None,None),(9,1,16,None,None),(10,1,17,None,None)]
    for e in lrsi_esp:
        cursor.execute('INSERT INTO lrsi (lrsi_id, lrsi_lugar, lrsi_rubro, lrsi_sector, lrsi_item) VALUES (%s,%s,%s,%s,%s)', e)

    # LRSI Departamento
    cursor.execute('SELECT item_id FROM item')
    existing_items = {r[0] for r in cursor.fetchall()}

    lrsi_depto = [(11,2,3,1,5),(12,2,3,1,12),(13,2,3,1,37),(14,2,3,2,22),(15,2,3,17,23),(16,2,4,7,46),(17,2,4,7,49),(18,2,4,7,51),(19,2,4,7,47),(20,2,4,7,53),(21,2,4,7,57),(22,2,4,7,59),(23,2,4,7,37),(24,2,4,13,46),(25,2,4,13,49),(26,2,4,13,51),(27,2,4,13,47),(28,2,4,13,53),(29,2,4,13,57),(30,2,4,13,59),(31,2,4,13,37),(32,2,4,8,46),(33,2,4,8,49),(34,2,4,8,51),(35,2,4,8,47),(36,2,4,8,53),(37,2,4,8,57),(38,2,4,8,59),(39,2,4,8,37),(40,2,4,12,46),(41,2,4,12,49),(42,2,4,12,51),(43,2,4,12,47),(44,2,4,12,53),(45,2,4,12,57),(46,2,4,12,59),(47,2,4,12,37),(48,2,4,3,21),(49,2,4,4,46),(50,2,4,4,49),(51,2,4,4,51),(52,2,4,4,47),(53,2,4,4,53),(54,2,4,4,57),(55,2,4,4,59),(56,2,4,4,37),(57,2,4,16,21),(58,2,8,7,21),(59,2,8,13,21),(60,2,8,12,21),(61,2,8,8,21),(62,2,8,4,21),(63,2,8,3,21),(64,2,8,16,21),(65,2,1,4,6),(66,2,1,4,7),(67,2,1,4,31),(68,2,1,4,32),(69,2,1,4,18),(70,2,1,4,28),(71,2,1,4,42),(72,2,1,4,37),(73,2,1,4,1),(74,2,1,7,4),(75,2,1,7,29),(76,2,1,7,40),(77,2,1,7,37),(78,2,1,13,30),(79,2,1,13,41),(80,2,1,13,42),(81,2,1,13,37),(82,2,1,3,39),(83,2,1,3,34),(84,2,1,3,35),(85,2,1,3,19),(86,2,1,3,20),(87,2,1,3,37),(88,2,2,7,10),(89,2,2,7,33),(90,2,2,7,37),(91,2,2,12,10),(92,2,2,12,33),(93,2,2,12,37),(94,2,2,21,10),(95,2,2,21,33),(96,2,2,21,37),(97,2,6,7,3),(98,2,6,7,8),(99,2,6,7,9),(100,2,6,7,54),(101,2,6,7,55),(102,2,6,7,37),(103,2,6,13,3),(104,2,6,13,8),(105,2,6,13,9),(106,2,6,13,54),(107,2,6,13,55),(108,2,6,13,37),(109,2,6,12,3),(110,2,6,12,8),(111,2,6,12,9),(112,2,6,12,54),(113,2,6,12,55),(114,2,6,12,37),(115,2,6,8,3),(116,2,6,8,8),(117,2,6,8,9),(118,2,6,8,54),(119,2,6,8,55),(120,2,6,8,37),(121,2,6,3,3),(122,2,6,3,8),(123,2,6,3,9),(124,2,6,3,54),(125,2,6,3,55),(126,2,6,3,37),(127,2,6,4,3),(128,2,6,4,8),(129,2,6,4,9),(130,2,6,4,54),(131,2,6,4,55),(132,2,6,4,37),(133,2,6,16,3),(134,2,6,16,8),(135,2,6,16,9),(136,2,6,16,54),(137,2,6,16,55),(138,2,6,16,37),(139,2,5,7,16),(140,2,5,7,38),(141,2,5,7,37),(142,2,5,13,16),(143,2,5,13,38),(144,2,5,13,37),(145,2,5,12,16),(146,2,5,12,38),(147,2,5,12,37),(148,2,5,8,16),(149,2,5,8,38),(150,2,5,8,37),(151,2,5,4,16),(152,2,5,4,38),(153,2,5,4,37),(154,2,5,3,16),(155,2,5,3,38),(156,2,5,3,37),(157,2,5,16,16),(158,2,5,16,38),(159,2,5,16,37),(160,2,7,7,2),(161,2,7,7,13),(162,2,7,7,43),(163,2,7,7,60),(164,2,7,7,37),(165,2,7,13,2),(166,2,7,13,13),(167,2,7,13,43),(168,2,7,13,60),(169,2,7,13,37),(170,2,7,12,2),(171,2,7,12,13),(172,2,7,12,43),(173,2,7,12,60),(174,2,7,12,37),(175,2,7,8,2),(176,2,7,8,13),(177,2,7,8,43),(178,2,7,8,60),(179,2,7,8,37),(180,2,7,3,2),(181,2,7,3,13),(182,2,7,3,43),(183,2,7,3,60),(184,2,7,3,37),(185,2,7,4,2),(186,2,7,4,13),(187,2,7,4,43),(188,2,7,4,60),(189,2,7,4,37),(190,2,7,16,2),(191,2,7,16,13),(192,2,7,16,43),(193,2,7,16,60),(194,2,7,16,37)]

    inserted = 0
    for e in lrsi_depto:
        item_id = e[4]
        if item_id is not None and item_id not in existing_items:
            continue
        try:
            cursor.execute('INSERT INTO lrsi (lrsi_id, lrsi_lugar, lrsi_rubro, lrsi_sector, lrsi_item) VALUES (%s,%s,%s,%s,%s)', e)
            inserted += 1
        except: pass
    print(f'  OK: LRSI insertados: {10 + inserted}')

    # PASO 6: adm_level
    run('Crear tabla adm_level', """CREATE TABLE IF NOT EXISTS adm_level (
        level_id INT PRIMARY KEY, level_nombre VARCHAR(50) NOT NULL UNIQUE,
        level_descripcion VARCHAR(255), level_permisos JSON)""")
    run('Insertar niveles', """INSERT IGNORE INTO adm_level VALUES
    (1, 'SuperAdmin', 'Control total del sistema', NULL),
    (2, 'Admin', 'Administrador por plaza', NULL),
    (3, 'User', 'Propietario/Usuario final', NULL)""")
    run('Add adm_level_id', 'ALTER TABLE admin ADD COLUMN adm_level_id INT NULL AFTER adm_level')
    run('Migrar SA', "UPDATE admin SET adm_level_id = 1 WHERE UPPER(TRIM(adm_level)) = 'SA'")
    run('Migrar Admin', "UPDATE admin SET adm_level_id = 2 WHERE UPPER(TRIM(adm_level)) = 'ADMINISTRADOR'")
    run('Migrar User', "UPDATE admin SET adm_level_id = 3 WHERE UPPER(TRIM(adm_level)) = 'USER' OR adm_level = '' OR adm_level IS NULL")
    run('Catch-all', 'UPDATE admin SET adm_level_id = 3 WHERE adm_level_id IS NULL')
    run('Make NOT NULL', 'ALTER TABLE admin MODIFY COLUMN adm_level_id INT NOT NULL')
    run('Drop old adm_level', 'ALTER TABLE admin DROP COLUMN adm_level')
    run('Add FK', 'ALTER TABLE admin ADD CONSTRAINT fk_admin_level FOREIGN KEY (adm_level_id) REFERENCES adm_level(level_id)')

    # PASO 7: Auditoria
    run('Audit admin', 'ALTER TABLE admin ADD COLUMN adm_fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP, ADD COLUMN adm_creado_por VARCHAR(50) NULL')
    run('Audit edificio', 'ALTER TABLE edificio ADD COLUMN edi_fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP, ADD COLUMN edi_creado_por VARCHAR(50) NULL, ADD COLUMN edi_fecha_modificacion DATETIME NULL ON UPDATE CURRENT_TIMESTAMP, ADD COLUMN edi_modificado_por VARCHAR(50) NULL')

    # PASO 8: Limpiar
    for t in ['files', 'files_doc', 'notas', 'notas_inmob', 'log_login', 'usuario', 'filtro']:
        run(f'Drop {t}', f'DROP TABLE IF EXISTS `{t}`')

    # Verify
    cursor.execute('SELECT COUNT(*) FROM lrsi')
    lrsi_count = cursor.fetchone()[0]
    cursor.execute('SELECT COUNT(*) FROM archivos')
    arch_count = cursor.fetchone()[0]
    cursor.execute('SELECT adm_level_id, COUNT(*) FROM admin GROUP BY adm_level_id')
    levels = cursor.fetchall()
    print(f'\n  RESULTADO: LRSI={lrsi_count}, Archivos={arch_count}')
    for lv in levels:
        name = {1:'SA', 2:'Admin', 3:'User'}[lv[0]]
        print(f'    {name}: {lv[1]}')

    conn.close()
    print(f'  MIGRACIÓN {db_name} COMPLETA!')

migrate_db('sta_test')
migrate_db('ros_test')
