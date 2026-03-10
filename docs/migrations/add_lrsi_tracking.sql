-- Agregar campos de tracking a tabla LRSI
-- Ejecutar en las 4 bases de datos: parana_test, s9000143_sfn, s9000143_rn, s9000143_con

ALTER TABLE lrsi
ADD COLUMN lrsi_fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN lrsi_creado_por VARCHAR(50) NULL;

-- Índice para búsquedas por usuario
CREATE INDEX idx_lrsi_creado_por ON lrsi(lrsi_creado_por);

-- Índice para búsquedas por fecha
CREATE INDEX idx_lrsi_fecha ON lrsi(lrsi_fecha_creacion);
