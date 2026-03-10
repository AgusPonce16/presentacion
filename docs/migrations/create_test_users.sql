-- =====================================================
-- USUARIOS DE PRUEBA - PILAY POST-ENTREGA
-- Ejecutar en las 4 bases de datos después de
-- haber ejecutado migracion_universal.sql
--
-- Usuarios creados:
--   superadmin / superadmin123  → nivel 1 (SuperAdmin)
--   constructora / admin123     → nivel 2 (Admin)
--   testuser / testuser123      → nivel 3 (User/Propietario)
--
-- NOTA: contraseñas en texto plano según convención del proyecto
-- =====================================================

-- Limpiar usuarios de test anteriores (si existen)
DELETE FROM `admin` WHERE `adm_user` IN ('superadmin', 'constructora', 'testuser');

-- SuperAdmin (nivel 1)
INSERT INTO `admin`
  (`adm_user`, `adm_pass`, `adm_nombre`, `adm_apellido`, `adm_level_id`, `adm_creado_por`)
VALUES
  ('superadmin', 'superadmin123', 'Super', 'Admin', 1, 'sistema');

-- Admin / Constructora (nivel 2)
INSERT INTO `admin`
  (`adm_user`, `adm_pass`, `adm_nombre`, `adm_apellido`, `adm_level_id`, `adm_grupo`, `adm_creado_por`)
VALUES
  ('constructora', 'admin123', 'Admin', 'Constructora', 2, NULL, 'sistema');

-- Usuario propietario de prueba (nivel 3)
-- Requiere que exista al menos un edificio en la BD
INSERT INTO `admin`
  (`adm_user`, `adm_pass`, `adm_nombre`, `adm_apellido`, `adm_level_id`, `adm_id_edificio`, `adm_creado_por`)
VALUES
  ('testuser', 'testuser123', 'Test', 'Usuario', 3,
   (SELECT MIN(edi_id) FROM edificio),
   'sistema');

-- Verificar
SELECT adm_id, adm_user, adm_nombre, adm_apellido, adm_level_id
FROM `admin`
WHERE adm_user IN ('superadmin', 'constructora', 'testuser')
ORDER BY adm_level_id;
