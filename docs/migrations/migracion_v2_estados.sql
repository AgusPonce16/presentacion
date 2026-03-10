-- =====================================================
-- MIGRACIÓN V2 - ESTADOS Y RENOMBRE DE COLUMNAS
-- Ejecutar en phpMyAdmin en las 4 bases de datos:
--   parana_test / s9000143_prn
--   s9000143_sfn
--   s9000143_rn
--   s9000143_con
-- =====================================================

-- PASO 1: Renombrar columnas en tabla problema
ALTER TABLE `problema`
  CHANGE `pro_activo`  `pro_estado`        int(1) NOT NULL DEFAULT 1,
  CHANGE `pro_admin`   `pro_grupo_usuario`  int(1) DEFAULT NULL;

-- PASO 2: Migrar valores de estados existentes
-- Orden importante: primero 2→3 antes de 1→2 para no pisar datos

-- Viejo estado 2 (Desestimado) → Nuevo estado 3 (Desestimado)
UPDATE `problema` SET `pro_estado` = 3 WHERE `pro_estado` = 2;

-- Viejo estado 0 (Desestimado, inconsistencia en estadísticas) → Nuevo estado 3
UPDATE `problema` SET `pro_estado` = 3 WHERE `pro_estado` = 0;

-- Viejo estado 1 (En proceso) → Nuevo estado 2 (En proceso)
UPDATE `problema` SET `pro_estado` = 2 WHERE `pro_estado` = 1;

-- Estado 4 (Finalizado) no cambia

-- Nuevos reclamos arrancan en estado 1 (En análisis) gracias al DEFAULT 1

-- =====================================================
-- RESULTADO FINAL DE ESTADOS:
-- 1 = En análisis      (nuevos reclamos, acción pendiente)
-- 2 = En proceso       (en trabajo activo)
-- 3 = Desestimado      (rechazado/cerrado sin solución)
-- 4 = Finalizado       (resuelto)
-- 5 = En análisis (retraso) → calculado en frontend (estado=1 && días > 7)
-- =====================================================

-- PASO 3: Crear tabla estados (normalización)
-- Ejecutar en las 4 bases de datos
CREATE TABLE IF NOT EXISTS `estados` (
  `est_id`           tinyint(1)   NOT NULL,
  `est_nombre`       varchar(60)  NOT NULL COMMENT 'Nombre para mostrar al usuario',
  `est_valor`        varchar(30)  NOT NULL COMMENT 'Valor canónico para selects y filtros',
  `est_clase_admin`  varchar(40)  NOT NULL COMMENT 'CSS class en vistas admin/superadmin',
  `est_clase_usuario` varchar(40) NOT NULL COMMENT 'CSS class en portal usuario',
  `est_icono_path`   varchar(200) NOT NULL COMMENT 'SVG path data del ícono',
  `est_calculado`    tinyint(1)   NOT NULL DEFAULT 0 COMMENT '1=derivado de tiempo, no se almacena en problema.pro_estado',
  `est_dias_limite`  int          DEFAULT NULL COMMENT 'Días para activar estado calculado',
  `est_estado_base`  tinyint(1)   DEFAULT NULL COMMENT 'est_id base del que se deriva (solo estados calculados)',
  PRIMARY KEY (`est_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='Catálogo de estados de reclamos';

INSERT INTO `estados` (`est_id`, `est_nombre`, `est_valor`, `est_clase_admin`, `est_clase_usuario`, `est_icono_path`, `est_calculado`, `est_dias_limite`, `est_estado_base`) VALUES
(1, 'En análisis',           'analisis',    'status-analisis',    'badge-analisis',    'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z', 0, NULL, NULL),
(2, 'En proceso',            'en_proceso',  'status-proceso',     'badge-proceso',     'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z', 0, NULL, NULL),
(3, 'Desestimado',           'desestimado', 'status-desestimado', 'badge-desestimado', 'M6 18L18 6M6 6l12 12',                         0, NULL, NULL),
(4, 'Finalizado',            'cerrado',     'status-finalizado',  'badge-finalizado',  'M5 13l4 4L19 7',                                0, NULL, NULL),
(5, 'En análisis (retraso)', 'retraso',     'status-retraso',     'badge-retraso',     'M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', 1, 7, 1);
-- =====================================================
