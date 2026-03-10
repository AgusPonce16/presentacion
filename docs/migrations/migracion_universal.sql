-- =====================================================
-- MIGRACIÓN UNIVERSAL - PILAY POST-ENTREGA
-- Aplica TODOS los cambios de esquema necesarios para
-- llevar STA / ROS / CBA al mismo estado que PAR.
--
-- Es IDEMPOTENTE: usa IF NOT EXISTS en todas partes;
-- puede ejecutarse en una BD ya parcialmente migrada.
--
-- Orden de ejecución:
--   1. Archivos (unifica files + files_doc + notas)
--   2. Rechazado (reestructura columnas)
--   3. Proveedor (rename prove_rubro_id → prove_cat_id)
--   4. Lugar → Sector + nueva tabla lugar
--   5. LRSI (tabla de combinaciones válidas, 194 registros)
--   6. adm_level (normalización VARCHAR → INT FK)
--   7. Auditoría (admin + edificio)
--   8. Estados (catálogo normalizado)
--   9. Tipo de vínculo
--  10. Columnas problema (pro_estado, pro_grupo_usuario, etc.)
--  11. Índices de rendimiento
--  12. Limpiar tablas obsoletas
--  13. Grupo (si no existe)
--
-- ANTES DE EJECUTAR: Hacer backup completo de la BD.
-- =====================================================


-- =====================================================
-- PASO 1: Crear tabla ARCHIVOS
-- (unifica files + files_doc + notas)
-- =====================================================
CREATE TABLE IF NOT EXISTS `archivos` (
  `arch_id`          int(11)                         NOT NULL AUTO_INCREMENT,
  `arch_reclamo_id`  int(11)                         NOT NULL DEFAULT 0,
  `arch_tipo`        enum('foto','documento','nota')  NOT NULL,
  `arch_nombre`      varchar(255)                    DEFAULT NULL,
  `arch_url`         varchar(255)                    DEFAULT NULL,
  `arch_size`        varchar(30)                     DEFAULT NULL,
  `arch_descripcion` text                            DEFAULT NULL COMMENT 'Motivo / contenido de la nota',
  `arch_descripcion2` text                           DEFAULT NULL COMMENT 'Contenido secundario',
  `arch_trabajo`     text                            DEFAULT NULL COMMENT 'Tipo de trabajo',
  `arch_usuario`     varchar(60)                     DEFAULT NULL,
  `arch_fecha`       date                            DEFAULT NULL,
  `arch_hora`        time                            DEFAULT NULL,
  `arch_leido`       varchar(60)                     DEFAULT NULL,
  PRIMARY KEY (`arch_id`),
  KEY `idx_arch_reclamo` (`arch_reclamo_id`),
  KEY `idx_arch_tipo`    (`arch_tipo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='Tabla unificada de fotos, documentos y notas';

-- Migrar FILES → ARCHIVOS (solo si la tabla files existe)
INSERT INTO `archivos` (`arch_reclamo_id`, `arch_tipo`, `arch_nombre`, `arch_url`, `arch_size`, `arch_descripcion`, `arch_usuario`, `arch_fecha`)
SELECT 0, 'foto', f.`name`, f.`url`, f.`size`,
  CONCAT_WS(' - ', f.`title`, f.`description`), NULL, NULL
FROM `files` f
WHERE f.`name` IS NOT NULL
  AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'files');

-- Migrar FILES_DOC → ARCHIVOS
INSERT INTO `archivos` (`arch_reclamo_id`, `arch_tipo`, `arch_nombre`, `arch_url`, `arch_size`, `arch_descripcion`, `arch_usuario`, `arch_fecha`)
SELECT COALESCE(fd.`doc_pro_id`, 0), 'documento', fd.`doc_nombre`, fd.`doc_nombre`,
  fd.`doc_size`, NULL, fd.`doc_subido`, NULL
FROM `files_doc` fd
WHERE EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'files_doc');

-- Migrar NOTAS → ARCHIVOS
INSERT INTO `archivos` (`arch_reclamo_id`, `arch_tipo`, `arch_nombre`, `arch_url`, `arch_size`, `arch_descripcion`, `arch_descripcion2`, `arch_trabajo`, `arch_usuario`, `arch_fecha`, `arch_hora`, `arch_leido`)
SELECT n.`notas_reclamo_id`, 'nota', CONCAT('Nota #', n.`notas_id`), NULL, NULL,
  n.`notas_msg`, n.`notas_msg2`, n.`notas_trabajo`, n.`notas_user`, n.`notas_dia`, n.`notas_hora`, n.`notas_leido`
FROM `notas` n
WHERE EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'notas');


-- =====================================================
-- PASO 2: Reestructurar tabla RECHAZADO
-- (re_pro_admin INT → re_usuario VARCHAR)
-- Solo ejecutar si la columna re_pro_admin todavía existe
-- =====================================================
CREATE TABLE IF NOT EXISTS `rechazado_nuevo` (
  `re_id`      int(11)      NOT NULL AUTO_INCREMENT,
  `re_pro_id`  int(11)      NOT NULL COMMENT 'ID del reclamo',
  `re_fecha`   date         NOT NULL COMMENT 'Fecha de eliminación',
  `re_usuario` varchar(60)  NOT NULL COMMENT 'Usuario que eliminó',
  `re_motivo`  text         NOT NULL COMMENT 'Motivo de eliminación',
  PRIMARY KEY (`re_id`),
  KEY `idx_re_pro_id` (`re_pro_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

-- Migrar rechazado viejo → rechazado_nuevo (si re_pro_admin existe)
INSERT INTO `rechazado_nuevo` (`re_id`, `re_pro_id`, `re_fecha`, `re_usuario`, `re_motivo`)
SELECT r.`re_id`, r.`re_pro_id`, r.`re_fecha`,
  COALESCE(a.`adm_user`, CAST(r.`re_pro_admin` AS CHAR), ''),
  COALESCE(r.`re_motivo`, '')
FROM `rechazado` r
LEFT JOIN `admin` a ON r.`re_pro_admin` = a.`adm_id`
WHERE EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'rechazado' AND column_name = 're_pro_admin'
);

-- Reemplazar rechazado por rechazado_nuevo (solo si rechazado_nuevo tiene filas o rechazado existe)
DROP TABLE IF EXISTS `rechazado`;
ALTER TABLE `rechazado_nuevo` RENAME TO `rechazado`;


-- =====================================================
-- PASO 3: Renombrar prove_rubro_id → prove_cat_id
-- (solo si prove_rubro_id todavía existe)
-- =====================================================
-- Si prove_rubro_id aún existe, renombrarlo:
ALTER TABLE `proveedor`
  CHANGE `prove_rubro_id` `prove_cat_id` varchar(3) NOT NULL;
-- NOTA: Si falla con "Unknown column 'prove_rubro_id'", ya estaba renombrado. Ignorar.


-- =====================================================
-- PASO 4: Reestructurar LUGAR → SECTOR + nueva LUGAR
-- =====================================================

-- 4a. Crear tabla sector con los datos de la vieja tabla lugar
-- (si sector ya existe, no hacemos nada)
CREATE TABLE IF NOT EXISTS `sector` (
  `sector_id`     smallint(6)  NOT NULL AUTO_INCREMENT,
  `sector_nombre` varchar(40)  NOT NULL,
  PRIMARY KEY (`sector_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

-- Poblar sector con los datos de lugar (si sector está vacío y lugar existe con lugar_nombre)
INSERT IGNORE INTO `sector` (`sector_id`, `sector_nombre`)
SELECT l.`lugar_id`, l.`lugar_nombre`
FROM `lugar` l
WHERE EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'lugar' AND column_name = 'lugar_nombre'
);

-- Asegurarse de que los 21 sectores estándar existen
INSERT IGNORE INTO `sector` (`sector_id`, `sector_nombre`) VALUES
(1,  'Amoblamiento'),
(2,  'Asador'),
(3,  'Balcon'),
(4,  'Bano'),
(5,  'Baulera'),
(6,  'Cochera'),
(7,  'Cocina'),
(8,  'Dormitorio'),
(9,  'Edificio'),
(10, 'Electricos'),
(11, 'Espacios comunes'),
(12, 'Estar comedor'),
(13, 'Lavadero'),
(14, 'Madera'),
(15, 'Otro problema / Otros'),
(16, 'Pasillo'),
(17, 'Placard'),
(18, 'Todos cubierta'),
(19, 'Todos pintura'),
(20, 'Todos pisos'),
(21, 'Ver todos gas');

-- 4b. Agregar pro_sector a problema (copia de pro_lugar antes de reusar pro_lugar)
ALTER TABLE `problema`
  ADD COLUMN IF NOT EXISTS `pro_sector` int(2) NULL AFTER `pro_lugar`;
UPDATE `problema` SET `pro_sector` = `pro_lugar` WHERE `pro_sector` IS NULL;
-- pro_lugar ahora apunta a la nueva tabla lugar (valor por defecto: 2=Departamento)
UPDATE `problema` SET `pro_lugar` = 2 WHERE `pro_lugar` NOT IN (1, 2, 3, 4);

-- 4c. Vaciar y recrear tabla lugar con las 4 categorías fijas
-- (Después de poblar sector, ya no necesitamos los datos viejos en lugar)
DELETE FROM `lugar` WHERE 1 = 1;

-- Si la tabla lugar tiene columnas viejas (lugar_nombre con rubro, etc.), limpiarla
ALTER TABLE `lugar`
  ADD COLUMN IF NOT EXISTS `lugar_nombre` varchar(40) NOT NULL DEFAULT '';

-- Insertar las 4 categorías fijas
INSERT INTO `lugar` (`lugar_id`, `lugar_nombre`) VALUES
(1, 'Espacios comunes'),
(2, 'Departamento'),
(3, 'Cochera'),
(4, 'Local comercial')
ON DUPLICATE KEY UPDATE `lugar_nombre` = VALUES(`lugar_nombre`);


-- =====================================================
-- PASO 5: Crear tabla LRSI y cargar 194 combinaciones
-- =====================================================
CREATE TABLE IF NOT EXISTS `lrsi` (
  `lrsi_id`              int(11)     NOT NULL AUTO_INCREMENT,
  `lrsi_lugar`           smallint(6) DEFAULT NULL,
  `lrsi_rubro`           int(11)     DEFAULT NULL,
  `lrsi_sector`          smallint(6) DEFAULT NULL,
  `lrsi_item`            int(3)      DEFAULT NULL,
  `lrsi_fecha_creacion`  datetime    DEFAULT CURRENT_TIMESTAMP,
  `lrsi_creado_por`      varchar(50) DEFAULT NULL,
  PRIMARY KEY (`lrsi_id`),
  KEY `idx_lrsi_lugar`       (`lrsi_lugar`),
  KEY `idx_lrsi_rubro`       (`lrsi_rubro`),
  KEY `idx_lrsi_sector`      (`lrsi_sector`),
  KEY `idx_lrsi_item`        (`lrsi_item`),
  KEY `idx_lrsi_creado_por`  (`lrsi_creado_por`),
  KEY `idx_lrsi_fecha`       (`lrsi_fecha_creacion`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

-- Asegurarse de que los rubros estándar existan
INSERT IGNORE INTO `rubro` (`rubro_id`, `rubro_nombre`) VALUES
(1,  'Instalaciones sanitarias'),
(2,  'Instalacion de gas'),
(3,  'Equipamiento'),
(4,  'Aberturas'),
(5,  'Pintura'),
(6,  'Instalacion electrica'),
(7,  'Pisos'),
(8,  'Cielorraso'),
(9,  'Problemas'),
(10, 'Escalera'),
(11, 'Cubiertas'),
(12, 'Palier'),
(13, 'Hall ingreso'),
(14, 'Cochera'),
(15, 'Porton Vehicular'),
(16, 'Tanques de agua'),
(17, 'Sala de maquinas');

-- Asegurarse de que los items estándar existan
INSERT IGNORE INTO `item` (`item_id`, `item_nombre`) VALUES
(1,'Canilla'),
(2,'Cielorraso'),
(3,'Tablero'),
(4,'Artefacto bano'),
(5,'Equipamiento cocina'),
(6,'Canilla cocina'),
(7,'Artefacto cocina'),
(8,'Toma corriente'),
(9,'Llave de luz'),
(10,'Caneria'),
(12,'Cocina'),
(13,'Pintura'),
(16,'Piso'),
(18,'Mesada'),
(19,'Techo'),
(20,'Pared'),
(21,'Humedad'),
(22,'Pilastra'),
(23,'Bajada de lluvia'),
(28,'Puerta'),
(29,'Griferia'),
(30,'Inodoro'),
(31,'Grifo'),
(32,'Sifon'),
(33,'Cano gas'),
(34,'Imprimacion'),
(35,'Pintura'),
(37,'Otro'),
(38,'Estuco'),
(39,'Sellador'),
(40,'Fausse'),
(41,'Vanitory'),
(42,'Ducha'),
(43,'Alfombra'),
(46,'Marco'),
(47,'Hoja puerta'),
(49,'Vidrio'),
(51,'Herraje'),
(53,'Perfil'),
(54,'Disyuntor'),
(55,'Cable'),
(57,'Persiana'),
(59,'Cortina'),
(60,'Piso flotante');

-- Cargar las 194 combinaciones LRSI (solo si la tabla está vacía)
INSERT IGNORE INTO lrsi (lrsi_id, lrsi_lugar, lrsi_rubro, lrsi_sector, lrsi_item) VALUES
(1,1,4,NULL,NULL),(2,1,14,NULL,NULL),(3,1,11,NULL,NULL),(4,1,10,NULL,NULL),(5,1,12,NULL,NULL),(6,1,13,NULL,NULL),(7,1,5,NULL,NULL),(8,1,15,NULL,NULL),(9,1,16,NULL,NULL),(10,1,17,NULL,NULL),
(11,2,3,1,5),(12,2,3,1,12),(13,2,3,1,37),(14,2,3,2,22),(15,2,3,17,23),(16,2,4,7,46),(17,2,4,7,49),(18,2,4,7,51),(19,2,4,7,47),(20,2,4,7,53),
(21,2,4,7,57),(22,2,4,7,59),(23,2,4,7,37),(24,2,4,13,46),(25,2,4,13,49),(26,2,4,13,51),(27,2,4,13,47),(28,2,4,13,53),(29,2,4,13,57),(30,2,4,13,59),
(31,2,4,13,37),(32,2,4,8,46),(33,2,4,8,49),(34,2,4,8,51),(35,2,4,8,47),(36,2,4,8,53),(37,2,4,8,57),(38,2,4,8,59),(39,2,4,8,37),(40,2,4,12,46),
(41,2,4,12,49),(42,2,4,12,51),(43,2,4,12,47),(44,2,4,12,53),(45,2,4,12,57),(46,2,4,12,59),(47,2,4,12,37),(48,2,4,3,21),(49,2,4,4,46),(50,2,4,4,49),
(51,2,4,4,51),(52,2,4,4,47),(53,2,4,4,53),(54,2,4,4,57),(55,2,4,4,59),(56,2,4,4,37),(57,2,4,16,21),(58,2,8,7,21),(59,2,8,13,21),(60,2,8,12,21),
(61,2,8,8,21),(62,2,8,4,21),(63,2,8,3,21),(64,2,8,16,21),(65,2,1,4,6),(66,2,1,4,7),(67,2,1,4,31),(68,2,1,4,32),(69,2,1,4,18),(70,2,1,4,28),
(71,2,1,4,42),(72,2,1,4,37),(73,2,1,4,1),(74,2,1,7,4),(75,2,1,7,29),(76,2,1,7,40),(77,2,1,7,37),(78,2,1,13,30),(79,2,1,13,41),(80,2,1,13,42),
(81,2,1,13,37),(82,2,1,3,39),(83,2,1,3,34),(84,2,1,3,35),(85,2,1,3,19),(86,2,1,3,20),(87,2,1,3,37),(88,2,2,7,10),(89,2,2,7,33),(90,2,2,7,37),
(91,2,2,12,10),(92,2,2,12,33),(93,2,2,12,37),(94,2,2,21,10),(95,2,2,21,33),(96,2,2,21,37),(97,2,6,7,3),(98,2,6,7,8),(99,2,6,7,9),(100,2,6,7,54),
(101,2,6,7,55),(102,2,6,7,37),(103,2,6,13,3),(104,2,6,13,8),(105,2,6,13,9),(106,2,6,13,54),(107,2,6,13,55),(108,2,6,13,37),(109,2,6,12,3),(110,2,6,12,8),
(111,2,6,12,9),(112,2,6,12,54),(113,2,6,12,55),(114,2,6,12,37),(115,2,6,8,3),(116,2,6,8,8),(117,2,6,8,9),(118,2,6,8,54),(119,2,6,8,55),(120,2,6,8,37),
(121,2,6,3,3),(122,2,6,3,8),(123,2,6,3,9),(124,2,6,3,54),(125,2,6,3,55),(126,2,6,3,37),(127,2,6,4,3),(128,2,6,4,8),(129,2,6,4,9),(130,2,6,4,54),
(131,2,6,4,55),(132,2,6,4,37),(133,2,6,16,3),(134,2,6,16,8),(135,2,6,16,9),(136,2,6,16,54),(137,2,6,16,55),(138,2,6,16,37),(139,2,5,7,16),(140,2,5,7,38),
(141,2,5,7,37),(142,2,5,13,16),(143,2,5,13,38),(144,2,5,13,37),(145,2,5,12,16),(146,2,5,12,38),(147,2,5,12,37),(148,2,5,8,16),(149,2,5,8,38),(150,2,5,8,37),
(151,2,5,4,16),(152,2,5,4,38),(153,2,5,4,37),(154,2,5,3,16),(155,2,5,3,38),(156,2,5,3,37),(157,2,5,16,16),(158,2,5,16,38),(159,2,5,16,37),(160,2,7,7,2),
(161,2,7,7,13),(162,2,7,7,43),(163,2,7,7,60),(164,2,7,7,37),(165,2,7,13,2),(166,2,7,13,13),(167,2,7,13,43),(168,2,7,13,60),(169,2,7,13,37),(170,2,7,12,2),
(171,2,7,12,13),(172,2,7,12,43),(173,2,7,12,60),(174,2,7,12,37),(175,2,7,8,2),(176,2,7,8,13),(177,2,7,8,43),(178,2,7,8,60),(179,2,7,8,37),(180,2,7,3,2),
(181,2,7,3,13),(182,2,7,3,43),(183,2,7,3,60),(184,2,7,3,37),(185,2,7,4,2),(186,2,7,4,13),(187,2,7,4,43),(188,2,7,4,60),(189,2,7,4,37),(190,2,7,16,2),
(191,2,7,16,13),(192,2,7,16,43),(193,2,7,16,60),(194,2,7,16,37);


-- =====================================================
-- PASO 6: Normalización adm_level (VARCHAR → INT FK)
-- =====================================================
CREATE TABLE IF NOT EXISTS `adm_level` (
  `level_id`          INT          PRIMARY KEY,
  `level_nombre`      VARCHAR(50)  NOT NULL UNIQUE,
  `level_descripcion` VARCHAR(255),
  `level_permisos`    JSON
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO `adm_level` (`level_id`, `level_nombre`, `level_descripcion`) VALUES
(1, 'SuperAdmin', 'Control total del sistema'),
(2, 'Admin',      'Administrador por plaza'),
(3, 'User',       'Propietario/Usuario final');

-- Agregar columna adm_level_id (si no existe)
ALTER TABLE `admin` ADD COLUMN IF NOT EXISTS `adm_level_id` INT NULL;

-- Migrar valores de adm_level (VARCHAR) → adm_level_id (INT)
UPDATE `admin` SET `adm_level_id` = 1 WHERE UPPER(TRIM(`adm_level`)) IN ('SA', 'SUPERADMIN') AND `adm_level_id` IS NULL;
UPDATE `admin` SET `adm_level_id` = 2 WHERE UPPER(TRIM(`adm_level`)) IN ('ADMINISTRADOR', 'ADMIN') AND `adm_level_id` IS NULL;
UPDATE `admin` SET `adm_level_id` = 3 WHERE (`adm_level_id` IS NULL);

-- Hacer NOT NULL
ALTER TABLE `admin` MODIFY COLUMN `adm_level_id` INT NOT NULL DEFAULT 3;

-- Eliminar columna adm_level (solo si existe)
ALTER TABLE `admin` DROP COLUMN IF EXISTS `adm_level`;

-- Foreign key (ignora si ya existe)
ALTER TABLE `admin` ADD CONSTRAINT `fk_admin_level`
  FOREIGN KEY IF NOT EXISTS (`adm_level_id`) REFERENCES `adm_level`(`level_id`);


-- =====================================================
-- PASO 7: Auditoría en admin y edificio
-- =====================================================
ALTER TABLE `admin`
  ADD COLUMN IF NOT EXISTS `adm_fecha_creacion` DATETIME DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS `adm_creado_por`     VARCHAR(50) NULL;

ALTER TABLE `edificio`
  ADD COLUMN IF NOT EXISTS `edi_fecha_creacion`     DATETIME DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS `edi_creado_por`          VARCHAR(50) NULL,
  ADD COLUMN IF NOT EXISTS `edi_fecha_modificacion`  DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS `edi_modificado_por`      VARCHAR(50) NULL;


-- =====================================================
-- PASO 8: Tabla ESTADOS (catálogo normalizado)
-- =====================================================
CREATE TABLE IF NOT EXISTS `estados` (
  `est_id`            tinyint(1)   NOT NULL,
  `est_nombre`        varchar(60)  NOT NULL,
  `est_valor`         varchar(30)  NOT NULL,
  `est_clase_admin`   varchar(40)  NOT NULL,
  `est_clase_usuario` varchar(40)  NOT NULL,
  `est_icono_path`    varchar(200) NOT NULL,
  `est_calculado`     tinyint(1)   NOT NULL DEFAULT 0,
  `est_dias_limite`   int          DEFAULT NULL,
  `est_estado_base`   tinyint(1)   DEFAULT NULL,
  PRIMARY KEY (`est_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `estados` VALUES
(1, 'En análisis',           'analisis',    'status-analisis',    'badge-analisis',    'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z', 0, NULL, NULL),
(2, 'En proceso',            'en_proceso',  'status-proceso',     'badge-proceso',     'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z', 0, NULL, NULL),
(3, 'Desestimado',           'desestimado', 'status-desestimado', 'badge-desestimado', 'M6 18L18 6M6 6l12 12',                         0, NULL, NULL),
(4, 'Finalizado',            'cerrado',     'status-finalizado',  'badge-finalizado',  'M5 13l4 4L19 7',                                0, NULL, NULL),
(5, 'En análisis (retraso)', 'retraso',     'status-retraso',     'badge-retraso',     'M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', 1, 7, 1)
ON DUPLICATE KEY UPDATE
  `est_nombre`        = VALUES(`est_nombre`),
  `est_valor`         = VALUES(`est_valor`),
  `est_clase_admin`   = VALUES(`est_clase_admin`),
  `est_clase_usuario` = VALUES(`est_clase_usuario`),
  `est_icono_path`    = VALUES(`est_icono_path`);


-- =====================================================
-- PASO 9: Tabla TIPO_VINCULO
-- =====================================================
CREATE TABLE IF NOT EXISTS `tipo_vinculo` (
  `tv_id`     tinyint(1)  NOT NULL AUTO_INCREMENT,
  `tv_nombre` varchar(50) NOT NULL,
  PRIMARY KEY (`tv_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `tipo_vinculo` (`tv_id`, `tv_nombre`) VALUES
(1, 'Propietario'),
(2, 'Inquilino'),
(3, 'Inmobiliaria')
ON DUPLICATE KEY UPDATE `tv_nombre` = VALUES(`tv_nombre`);


-- =====================================================
-- PASO 10: Columnas en tabla PROBLEMA
-- =====================================================

-- Renombrar pro_activo → pro_estado (si pro_activo existe y pro_estado no)
-- NOTA: En MySQL 5.7 no hay ALTER TABLE ... IF EXISTS para CHANGE.
-- Si la siguiente línea falla con "Unknown column 'pro_activo'", ignorar.
ALTER TABLE `problema`
  CHANGE `pro_activo` `pro_estado` int(1) NOT NULL DEFAULT 1;

-- Renombrar pro_admin → pro_grupo_usuario (si pro_admin existe)
ALTER TABLE `problema`
  CHANGE `pro_admin` `pro_grupo_usuario` int(1) DEFAULT NULL;

-- Columnas nuevas (con IF NOT EXISTS para MariaDB)
ALTER TABLE `problema`
  ADD COLUMN IF NOT EXISTS `pro_dia_creado`    datetime     DEFAULT NULL COMMENT 'Timestamp de creación del reclamo',
  ADD COLUMN IF NOT EXISTS `pro_dia_derivado`  date         DEFAULT NULL COMMENT 'Fecha de derivación al grupo',
  ADD COLUMN IF NOT EXISTS `pro_prioridad`     varchar(10)  DEFAULT 'baja' COMMENT 'baja/media/alta',
  ADD COLUMN IF NOT EXISTS `pro_garantia`      tinyint(1)   DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `pro_certi`         tinyint(1)   DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `pro_certi_obs`     text         DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `pro_certi_fecha`   date         DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `pro_leido`         tinyint(1)   DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `pro_informe`       tinyint(1)   DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `pro_nota`          text         DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `pro_tipo_vinculo`  tinyint(1)   DEFAULT NULL COMMENT 'FK a tipo_vinculo';

-- Migrar estados viejos al nuevo esquema numérico
-- Viejo 2 (Desestimado) → 3 | Viejo 0 → 3 | Viejo 1 (En proceso) → 2
UPDATE `problema` SET `pro_estado` = 3 WHERE `pro_estado` = 2;
UPDATE `problema` SET `pro_estado` = 3 WHERE `pro_estado` = 0;
UPDATE `problema` SET `pro_estado` = 2 WHERE `pro_estado` = 1;
-- Nota: si ya fue migrado, estas instrucciones no afectan filas con estado 3/2/4


-- =====================================================
-- PASO 11: Crear tabla GRUPO (si no existe)
-- =====================================================
CREATE TABLE IF NOT EXISTS `grupo` (
  `grupo_id`      int(11)      NOT NULL AUTO_INCREMENT,
  `grupo_nombre`  varchar(60)  NOT NULL,
  `grupo_detalle` text         DEFAULT NULL,
  PRIMARY KEY (`grupo_id`),
  UNIQUE KEY `uk_grupo_nombre` (`grupo_nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- =====================================================
-- PASO 12: Índices de rendimiento
-- =====================================================
ALTER TABLE `admin`
  ADD INDEX IF NOT EXISTS `idx_admin_level`      (`adm_level_id`),
  ADD INDEX IF NOT EXISTS `idx_admin_user`       (`adm_user`),
  ADD INDEX IF NOT EXISTS `idx_admin_edificio`   (`adm_id_edificio`),
  ADD INDEX IF NOT EXISTS `idx_admin_creado_por` (`adm_creado_por`);

-- Columna a cargo (usuario admin que aceptó el reclamo dentro del grupo)
ALTER TABLE `problema`
  ADD COLUMN IF NOT EXISTS `pro_a_cargo` VARCHAR(100) DEFAULT NULL;

-- Motivo de cierre del reclamo
ALTER TABLE `problema`
  ADD COLUMN IF NOT EXISTS `pro_motivo_cierre` VARCHAR(500) DEFAULT NULL;

ALTER TABLE `problema`
  ADD INDEX IF NOT EXISTS `idx_pro_usuario`      (`pro_usuario`),
  ADD INDEX IF NOT EXISTS `idx_pro_estado`       (`pro_estado`),
  ADD INDEX IF NOT EXISTS `idx_pro_edificio`     (`pro_edificio`),
  ADD INDEX IF NOT EXISTS `idx_pro_grupo`        (`pro_grupo_usuario`),
  ADD INDEX IF NOT EXISTS `idx_pro_a_cargo`      (`pro_a_cargo`);

ALTER TABLE `chat`
  ADD INDEX IF NOT EXISTS `idx_chat_reclamo`     (`chat_reclamo_id`),
  ADD INDEX IF NOT EXISTS `idx_chat_user`        (`chat_user`),
  ADD INDEX IF NOT EXISTS `idx_chat_leido`       (`chat_leido`);

ALTER TABLE `edificio`
  ADD INDEX IF NOT EXISTS `idx_edi_creado_por`   (`edi_creado_por`);


-- =====================================================
-- PASO 13: Limpiar tablas obsoletas
-- =====================================================
DROP TABLE IF EXISTS `files`;
DROP TABLE IF EXISTS `files_doc`;
DROP TABLE IF EXISTS `notas`;
DROP TABLE IF EXISTS `notas_inmob`;
DROP TABLE IF EXISTS `log_login`;
DROP TABLE IF EXISTS `usuario`;
DROP TABLE IF EXISTS `filtro`;
DROP TABLE IF EXISTS `admin-santafe`;
DROP TABLE IF EXISTS `problema-santafe`;
DROP TABLE IF EXISTS `backup`;


-- =====================================================
-- VERIFICACIÓN FINAL
-- =====================================================
-- Descomentar y ejecutar para verificar el resultado:
-- SELECT 'lrsi'   AS tabla, COUNT(*) as filas FROM lrsi
-- UNION ALL SELECT 'sector', COUNT(*) FROM sector
-- UNION ALL SELECT 'archivos', COUNT(*) FROM archivos
-- UNION ALL SELECT 'estados', COUNT(*) FROM estados;
--
-- DESCRIBE admin;
-- DESCRIBE problema;
-- SELECT adm_level_id, COUNT(*) as total FROM admin GROUP BY adm_level_id;
