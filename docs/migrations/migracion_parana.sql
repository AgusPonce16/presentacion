-- =====================================================
-- MIGRACIÓN BASE DE DATOS PARANÁ (parana_test)
-- Ejecutar en phpMyAdmin > pestaña SQL
-- IMPORTANTE: Hacer backup antes de ejecutar
-- =====================================================

-- =====================================================
-- PASO 1: Crear nueva tabla ARCHIVOS (unifica files + files_doc + notas)
-- =====================================================
CREATE TABLE IF NOT EXISTS `archivos` (
  `arch_id` int(11) NOT NULL AUTO_INCREMENT,
  `arch_reclamo_id` int(11) NOT NULL DEFAULT 0,
  `arch_tipo` enum('foto','documento','nota') NOT NULL,
  `arch_nombre` varchar(255) DEFAULT NULL,
  `arch_url` varchar(255) DEFAULT NULL,
  `arch_size` varchar(30) DEFAULT NULL,
  `arch_descripcion` text DEFAULT NULL COMMENT 'Motivo de la foto / contenido de la nota',
  `arch_descripcion2` text DEFAULT NULL COMMENT 'Contenido secundario (migrado de notas_msg2)',
  `arch_trabajo` text DEFAULT NULL COMMENT 'Tipo de trabajo (migrado de notas_trabajo)',
  `arch_usuario` varchar(60) DEFAULT NULL,
  `arch_fecha` date DEFAULT NULL,
  `arch_hora` time DEFAULT NULL,
  `arch_leido` varchar(60) DEFAULT NULL,
  PRIMARY KEY (`arch_id`),
  KEY `idx_arch_reclamo` (`arch_reclamo_id`),
  KEY `idx_arch_tipo` (`arch_tipo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='Tabla unificada de fotos, documentos y notas';


-- =====================================================
-- PASO 2: Migrar datos de FILES → ARCHIVOS (fotos admin)
-- =====================================================
INSERT INTO `archivos` (`arch_reclamo_id`, `arch_tipo`, `arch_nombre`, `arch_url`, `arch_size`, `arch_descripcion`, `arch_usuario`, `arch_fecha`)
SELECT
  0,
  'foto',
  f.`name`,
  f.`url`,
  f.`size`,
  CONCAT_WS(' - ', f.`title`, f.`description`),
  NULL,
  NULL
FROM `files` f
WHERE f.`name` IS NOT NULL;


-- =====================================================
-- PASO 3: Migrar datos de FILES_DOC → ARCHIVOS (documentos)
-- =====================================================
INSERT INTO `archivos` (`arch_reclamo_id`, `arch_tipo`, `arch_nombre`, `arch_url`, `arch_size`, `arch_descripcion`, `arch_usuario`, `arch_fecha`)
SELECT
  COALESCE(fd.`doc_pro_id`, 0),
  'documento',
  fd.`doc_nombre`,
  fd.`doc_nombre`,
  fd.`doc_size`,
  NULL,
  fd.`doc_subido`,
  NULL
FROM `files_doc` fd;


-- =====================================================
-- PASO 4: Migrar datos de NOTAS → ARCHIVOS (notas internas)
-- =====================================================
INSERT INTO `archivos` (`arch_reclamo_id`, `arch_tipo`, `arch_nombre`, `arch_url`, `arch_size`, `arch_descripcion`, `arch_descripcion2`, `arch_trabajo`, `arch_usuario`, `arch_fecha`, `arch_hora`, `arch_leido`)
SELECT
  n.`notas_reclamo_id`,
  'nota',
  CONCAT('Nota #', n.`notas_id`),
  NULL,
  NULL,
  n.`notas_msg`,
  n.`notas_msg2`,
  n.`notas_trabajo`,
  n.`notas_user`,
  n.`notas_dia`,
  n.`notas_hora`,
  n.`notas_leido`
FROM `notas` n;


-- =====================================================
-- PASO 5: Verificar migración (ejecutar antes de borrar)
-- Descomentar estas líneas para verificar cantidades:
-- =====================================================
-- SELECT 'files' as tabla, COUNT(*) as registros FROM `files`
-- UNION ALL
-- SELECT 'files_doc', COUNT(*) FROM `files_doc`
-- UNION ALL
-- SELECT 'notas', COUNT(*) FROM `notas`
-- UNION ALL
-- SELECT 'archivos (nuevo)', COUNT(*) FROM `archivos`;


-- =====================================================
-- PASO 6: Borrar tablas viejas de archivos (solo después de verificar)
-- =====================================================
DROP TABLE IF EXISTS `files`;
DROP TABLE IF EXISTS `files_doc`;
DROP TABLE IF EXISTS `notas`;


-- =====================================================
-- PASO 7: Borrar tablas innecesarias
-- =====================================================
DROP TABLE IF EXISTS `admin-santafe`;
DROP TABLE IF EXISTS `log_login`;
DROP TABLE IF EXISTS `problema-santafe`;
DROP TABLE IF EXISTS `usuario`;


-- =====================================================
-- PASO 8: Modificar tabla RECHAZADO (papelera con motivo)
-- Renovar estructura: re_id, re_pro_id, re_fecha, re_usuario, re_motivo
-- =====================================================

-- Primero crear tabla nueva con estructura correcta
CREATE TABLE IF NOT EXISTS `rechazado_nuevo` (
  `re_id` int(11) NOT NULL AUTO_INCREMENT,
  `re_pro_id` int(11) NOT NULL COMMENT 'ID del reclamo',
  `re_fecha` date NOT NULL COMMENT 'Fecha de eliminación',
  `re_usuario` varchar(60) NOT NULL COMMENT 'Usuario que eliminó',
  `re_motivo` text NOT NULL COMMENT 'Motivo de eliminación',
  PRIMARY KEY (`re_id`),
  KEY `idx_re_pro_id` (`re_pro_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='Registro de reclamos enviados a papelera';

-- Migrar datos existentes (re_pro_admin era INT, ahora re_usuario es VARCHAR)
INSERT INTO `rechazado_nuevo` (`re_id`, `re_pro_id`, `re_fecha`, `re_usuario`, `re_motivo`)
SELECT
  r.`re_id`,
  r.`re_pro_id`,
  r.`re_fecha`,
  COALESCE(a.`adm_user`, CAST(r.`re_pro_admin` AS CHAR)),
  r.`re_motivo`
FROM `rechazado` r
LEFT JOIN `admin` a ON r.`re_pro_admin` = a.`adm_id`;

-- Reemplazar tabla vieja
DROP TABLE IF EXISTS `rechazado`;
ALTER TABLE `rechazado_nuevo` RENAME TO `rechazado`;


-- =====================================================
-- PASO 9: Borrar tabla FILTRO (se automatiza desde código)
-- =====================================================
DROP TABLE IF EXISTS `filtro`;


-- =====================================================
-- PASO 10: Renombrar prove_rubro_id → prove_cat_id en proveedor
-- =====================================================
ALTER TABLE `proveedor` CHANGE `prove_rubro_id` `prove_cat_id` varchar(3) COLLATE utf8_spanish_ci NOT NULL;


-- =====================================================
-- RESUMEN DE CAMBIOS
-- =====================================================
-- BORRADAS: admin-santafe, log_login, problema-santafe, usuario, filtro
-- UNIFICADAS: files + files_doc + notas → archivos
-- MODIFICADA: rechazado (re_pro_admin INT → re_usuario VARCHAR)
-- MODIFICADA: proveedor (prove_rubro_id → prove_cat_id)
-- AUTOMATIZADA: filtro (ahora se calcula desde código con MIN(pro_dia_ini))
--
-- Tablas que quedan en la BD:
-- admin, archivos, boleta, boleta_proveedor, chat, departamento, edificio,
-- grupo, item, lugar, problema, prove_cat, proveedor, rechazado, rubro
-- =====================================================
