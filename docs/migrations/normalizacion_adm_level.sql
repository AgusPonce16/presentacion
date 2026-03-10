-- Normalización de adm_level y auditoría
-- Ejecutar en las 4 bases de datos: parana_test, s9000143_sfn, s9000143_rn, s9000143_con

-- ============================================================
-- 1. CREAR TABLA adm_level (si no existe)
-- ============================================================
CREATE TABLE IF NOT EXISTS adm_level (
    level_id INT PRIMARY KEY,
    level_nombre VARCHAR(50) NOT NULL UNIQUE,
    level_descripcion VARCHAR(255),
    level_permisos JSON
);

-- Insertar niveles estándar
INSERT IGNORE INTO adm_level (level_id, level_nombre, level_descripcion, level_permisos) VALUES
(1, 'SuperAdmin', 'Control total del sistema', NULL),
(2, 'Admin', 'Administrador por plaza', NULL),
(3, 'User', 'Propietario/Usuario final', NULL);

-- ============================================================
-- 2. MODIFICAR TABLA admin
-- ============================================================

-- Agregar columna adm_level_id (temporal, permite NULL)
ALTER TABLE admin ADD COLUMN adm_level_id INT NULL AFTER adm_level;

-- Migrar datos existentes de adm_level (VARCHAR) a adm_level_id (INT)
UPDATE admin SET adm_level_id = 1 WHERE UPPER(TRIM(adm_level)) = 'SA';
UPDATE admin SET adm_level_id = 2 WHERE UPPER(TRIM(adm_level)) = 'ADMINISTRADOR';
UPDATE admin SET adm_level_id = 3 WHERE UPPER(TRIM(adm_level)) = 'USER' OR adm_level = '' OR adm_level IS NULL;

-- Hacer NOT NULL después de migrar
ALTER TABLE admin MODIFY COLUMN adm_level_id INT NOT NULL;

-- Eliminar columna antigua
ALTER TABLE admin DROP COLUMN adm_level;

-- Agregar Foreign Key
ALTER TABLE admin ADD CONSTRAINT fk_admin_level
    FOREIGN KEY (adm_level_id) REFERENCES adm_level(level_id);

-- Agregar auditoría a tabla admin
ALTER TABLE admin
    ADD COLUMN adm_fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN adm_creado_por VARCHAR(50) NULL;

-- Índices para auditoría
CREATE INDEX idx_admin_creado_por ON admin(adm_creado_por);
CREATE INDEX idx_admin_fecha ON admin(adm_fecha_creacion);

-- ============================================================
-- 3. AUDITORÍA TABLA edificio
-- ============================================================

ALTER TABLE edificio
    ADD COLUMN edi_fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN edi_creado_por VARCHAR(50) NULL,
    ADD COLUMN edi_fecha_modificacion DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
    ADD COLUMN edi_modificado_por VARCHAR(50) NULL;

-- Índices para auditoría edificio
CREATE INDEX idx_edificio_creado_por ON edificio(edi_creado_por);
CREATE INDEX idx_edificio_fecha ON edificio(edi_fecha_creacion);

-- ============================================================
-- VERIFICACIÓN
-- ============================================================

-- Verificar que todos los registros tienen adm_level_id válido
SELECT
    COUNT(*) as total,
    adm_level_id,
    (SELECT level_nombre FROM adm_level WHERE level_id = admin.adm_level_id) as nivel
FROM admin
GROUP BY adm_level_id;

-- Verificar estructura de admin
DESCRIBE admin;

-- Verificar estructura de edificio
DESCRIBE edificio;
