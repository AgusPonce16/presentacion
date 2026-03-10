-- =====================================================
-- MIGRACIÓN V3 - TIPO DE VÍNCULO
-- Ejecutar en las 4 bases de datos:
--   parana_test / s9000143_prn
--   s9000143_sfn
--   s9000143_rn
--   s9000143_con
-- =====================================================

-- PASO 1: Crear tabla tipo_vinculo
CREATE TABLE IF NOT EXISTS `tipo_vinculo` (
  `tv_id`     tinyint(1)  NOT NULL AUTO_INCREMENT,
  `tv_nombre` varchar(50) NOT NULL,
  PRIMARY KEY (`tv_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='Tipo de vínculo del reclamante con la propiedad';

INSERT INTO `tipo_vinculo` (`tv_id`, `tv_nombre`) VALUES
(1, 'Propietario'),
(2, 'Inquilino'),
(3, 'Inmobiliaria')
ON DUPLICATE KEY UPDATE `tv_nombre` = VALUES(`tv_nombre`);

-- PASO 2: Agregar columna a problema
ALTER TABLE `problema`
  ADD COLUMN IF NOT EXISTS `pro_tipo_vinculo` tinyint(1) DEFAULT NULL
  COMMENT 'FK a tipo_vinculo (1=Propietario, 2=Inquilino, 3=Inmobiliaria)';

-- =====================================================
  