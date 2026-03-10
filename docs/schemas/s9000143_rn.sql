-- phpMyAdmin SQL Dump
-- version 5.1.3
-- https://www.phpmyadmin.net/
--
-- Servidor: localhost:3306
-- Tiempo de generación: 04-02-2026 a las 19:57:18
-- Versión del servidor: 5.7.40-0ubuntu0.18.04.1
-- Versión de PHP: 7.4.28

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de datos: `s9000143_rn`
--

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `acceso`
--

CREATE TABLE `acceso` (
  `acceso_id` int(11) NOT NULL,
  `acceso_user` varchar(30) NOT NULL,
  `acceso_pass` varchar(30) NOT NULL,
  `acceso_detalle` varchar(30) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `admin`
--

CREATE TABLE `admin` (
  `adm_id` int(5) NOT NULL,
  `adm_user` varchar(16) COLLATE utf8_spanish_ci NOT NULL,
  `adm_pass` varchar(30) COLLATE utf8_spanish_ci NOT NULL,
  `adm_nombre` varchar(200) COLLATE utf8_spanish_ci DEFAULT NULL,
  `adm_apellido` varchar(30) COLLATE utf8_spanish_ci DEFAULT NULL,
  `adm_dni` varchar(9) COLLATE utf8_spanish_ci DEFAULT NULL,
  `adm_tel` varchar(60) COLLATE utf8_spanish_ci DEFAULT NULL,
  `adm_email` varchar(255) COLLATE utf8_spanish_ci DEFAULT NULL,
  `adm_id_edificio` int(3) DEFAULT NULL,
  `adm_foto` varchar(35) COLLATE utf8_spanish_ci DEFAULT NULL,
  `adm_last_login` date DEFAULT NULL,
  `adm_level` varchar(15) COLLATE utf8_spanish_ci NOT NULL,
  `adm_grupo` int(1) DEFAULT NULL,
  `adm_fecha_entrega` date DEFAULT NULL,
  `pack_mejoras` varchar(3) COLLATE utf8_spanish_ci NOT NULL DEFAULT 'no',
  `adm_piso_depto` varchar(30) COLLATE utf8_spanish_ci DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_spanish_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `admin_bkp`
--

CREATE TABLE `admin_bkp` (
  `adm_id` int(3) NOT NULL,
  `adm_user` varchar(16) COLLATE utf8_spanish_ci NOT NULL,
  `adm_pass` varchar(30) COLLATE utf8_spanish_ci NOT NULL,
  `adm_nombre` varchar(30) COLLATE utf8_spanish_ci NOT NULL,
  `adm_apellido` varchar(30) COLLATE utf8_spanish_ci DEFAULT NULL,
  `adm_dni` varchar(9) COLLATE utf8_spanish_ci DEFAULT NULL,
  `adm_tel` varchar(60) COLLATE utf8_spanish_ci DEFAULT NULL,
  `adm_email` varchar(40) COLLATE utf8_spanish_ci DEFAULT NULL,
  `adm_id_edificio` int(3) DEFAULT NULL,
  `adm_foto` varchar(35) COLLATE utf8_spanish_ci DEFAULT NULL,
  `adm_last_login` date DEFAULT NULL,
  `adm_level` varchar(15) COLLATE utf8_spanish_ci NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_spanish_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `backup`
--

CREATE TABLE `backup` (
  `bkp_id` int(11) NOT NULL,
  `bkp_fecha` varchar(30) DEFAULT NULL,
  `bkp_hora` varchar(15) DEFAULT NULL,
  `bkp_tipo` varchar(10) DEFAULT NULL,
  `bkp_ip` varchar(30) DEFAULT NULL,
  `bkp_detalle` varchar(30) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `boleta_proveedor`
--

CREATE TABLE `boleta_proveedor` (
  `bol_pro_id` int(5) NOT NULL,
  `bol_pro_reclamo` int(5) NOT NULL,
  `bol_pro_rubro` int(5) NOT NULL,
  `bol_pro_empresa` int(5) NOT NULL,
  `bol_pro_date_in` date DEFAULT NULL,
  `bol_pro_date_out` date DEFAULT NULL,
  `bol_pro_factura` varchar(16) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `chat`
--

CREATE TABLE `chat` (
  `chat_id` int(5) NOT NULL,
  `chat_reclamo_id` int(5) NOT NULL,
  `chat_user` varchar(20) CHARACTER SET latin1 COLLATE latin1_spanish_ci NOT NULL,
  `chat_msg` text NOT NULL,
  `chat_dia` date NOT NULL,
  `chat_hora` time NOT NULL,
  `chat_leido` varchar(60) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `chat_bkp`
--

CREATE TABLE `chat_bkp` (
  `chat_id` int(5) NOT NULL,
  `chat_reclamo_id` int(5) NOT NULL,
  `chat_user` varchar(20) CHARACTER SET latin1 COLLATE latin1_spanish_ci NOT NULL,
  `chat_msg` text NOT NULL,
  `chat_dia` date NOT NULL,
  `chat_hora` time NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `departamento`
--

CREATE TABLE `departamento` (
  `depa_id` int(3) NOT NULL,
  `depa_piso` int(2) DEFAULT NULL,
  `depa_letra` varchar(1) COLLATE utf8_spanish_ci DEFAULT NULL,
  `depa_id_edificio` varchar(3) COLLATE utf8_spanish_ci NOT NULL,
  `depa_id_usuario` varchar(3) COLLATE utf8_spanish_ci DEFAULT NULL,
  `depa_condicion` varchar(60) COLLATE utf8_spanish_ci NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_spanish_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `edificio`
--

CREATE TABLE `edificio` (
  `edi_id` int(3) NOT NULL,
  `edi_nombre` varchar(60) COLLATE utf8_spanish_ci NOT NULL,
  `edi_dire` varchar(60) COLLATE utf8_spanish_ci NOT NULL,
  `edi_pcia` varchar(25) COLLATE utf8_spanish_ci NOT NULL,
  `edi_loca` varchar(25) COLLATE utf8_spanish_ci NOT NULL,
  `edi_compa` varchar(30) COLLATE utf8_spanish_ci DEFAULT NULL,
  `edi_fecha_entrega` date DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_spanish_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `files`
--

CREATE TABLE `files` (
  `id` int(11) UNSIGNED NOT NULL,
  `name` varchar(255) DEFAULT NULL,
  `size` int(11) DEFAULT NULL,
  `type` varchar(255) DEFAULT NULL,
  `url` varchar(255) DEFAULT NULL,
  `title` varchar(255) DEFAULT NULL,
  `description` text
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `files_doc`
--

CREATE TABLE `files_doc` (
  `doc_id` int(11) UNSIGNED NOT NULL,
  `doc_nombre` varchar(90) NOT NULL,
  `doc_subido` varchar(60) DEFAULT NULL,
  `doc_size` varchar(30) NOT NULL,
  `doc_pro_id` int(6) DEFAULT NULL,
  `doc_grupo_id` int(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COMMENT='registro de documentos subidos';

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `filtro`
--

CREATE TABLE `filtro` (
  `filtro_id` int(11) NOT NULL,
  `filtro_year` varchar(4) NOT NULL,
  `filtro_active` int(1) NOT NULL DEFAULT '1'
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `grupo`
--

CREATE TABLE `grupo` (
  `grupo_id` int(11) NOT NULL,
  `grupo_nombre` varchar(25) NOT NULL,
  `grupo_detalle` varchar(60) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `item`
--

CREATE TABLE `item` (
  `item_id` int(3) NOT NULL,
  `item_nombre` varchar(40) NOT NULL,
  `item_lugar` int(2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `item_old`
--

CREATE TABLE `item_old` (
  `item_id` int(3) NOT NULL,
  `item_nombre` varchar(40) NOT NULL,
  `item_lugar` int(2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `lugar`
--

CREATE TABLE `lugar` (
  `lugar_id` smallint(6) NOT NULL,
  `lugar_nombre` varchar(30) NOT NULL,
  `lugar_rubro` int(2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `lugar_old`
--

CREATE TABLE `lugar_old` (
  `lugar_id` smallint(6) NOT NULL,
  `lugar_nombre` varchar(20) NOT NULL,
  `lugar_rubro` int(2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `notas`
--

CREATE TABLE `notas` (
  `notas_id` int(5) NOT NULL,
  `notas_reclamo_id` int(5) NOT NULL,
  `notas_user` varchar(60) CHARACTER SET latin1 COLLATE latin1_spanish_ci NOT NULL,
  `notas_msg` text CHARACTER SET latin1 COLLATE latin1_spanish_ci NOT NULL,
  `notas_msg2` text,
  `notas_dia` date NOT NULL,
  `notas_hora` time NOT NULL,
  `notas_leido` varchar(60) CHARACTER SET latin1 COLLATE latin1_spanish_ci DEFAULT ' ',
  `notas_trabajo` text
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `notas_inmob`
--

CREATE TABLE `notas_inmob` (
  `notas_id` int(5) NOT NULL,
  `notas_reclamo_id` int(5) NOT NULL,
  `notas_user` varchar(60) COLLATE utf8_spanish2_ci NOT NULL,
  `notas_msg` text COLLATE utf8_spanish2_ci NOT NULL,
  `notas_dia` date NOT NULL,
  `notas_hora` time NOT NULL,
  `notas_leido` varchar(60) COLLATE utf8_spanish2_ci NOT NULL,
  `notas_trabajo` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_spanish2_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `problema`
--

CREATE TABLE `problema` (
  `pro_id` int(4) NOT NULL,
  `pro_rubro` int(2) NOT NULL,
  `pro_usuario` varchar(25) CHARACTER SET latin1 COLLATE latin1_spanish_ci NOT NULL,
  `pro_lugar` int(5) NOT NULL,
  `pro_item` int(5) NOT NULL,
  `pro_foto1` varchar(100) CHARACTER SET latin1 COLLATE latin1_spanish_ci DEFAULT NULL,
  `pro_foto2` varchar(100) CHARACTER SET latin1 COLLATE latin1_spanish_ci DEFAULT NULL,
  `pro_foto3` varchar(100) CHARACTER SET latin1 COLLATE latin1_spanish_ci DEFAULT NULL,
  `pro_foto4` varchar(100) CHARACTER SET latin1 COLLATE latin1_spanish_ci DEFAULT NULL,
  `pro_comentario` mediumtext CHARACTER SET latin1 COLLATE latin1_spanish_ci,
  `pro_dia_ini` date NOT NULL,
  `pro_dia_fin` date DEFAULT NULL,
  `pro_activo` int(1) NOT NULL,
  `pro_admin` int(11) DEFAULT NULL,
  `pro_informe` mediumtext,
  `pro_nota` mediumtext,
  `pro_edificio` int(5) NOT NULL,
  `pro_dia_creado` date DEFAULT NULL,
  `pro_dia_derivado` date DEFAULT NULL,
  `pro_tel_reclamo` varchar(45) DEFAULT NULL,
  `pro_leido` varchar(60) DEFAULT NULL,
  `pro_profesional` int(3) DEFAULT NULL,
  `pro_certi` int(1) DEFAULT NULL,
  `pro_visible` enum('0','1') NOT NULL,
  `pro_certi_fecha` date DEFAULT NULL,
  `pro_certi_obs` text,
  `pro_garantia` enum('si','no') NOT NULL,
  `pro_packMejoras` enum('si','no') NOT NULL DEFAULT 'no',
  `pro_medio` enum('Aplicacion','Telefono','Personal') NOT NULL,
  `pro_nombre_contacto` varchar(50) DEFAULT NULL,
  `pro_prioridad` enum('Baja','Media','Alta') DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `problema_bkp`
--

CREATE TABLE `problema_bkp` (
  `pro_id` int(4) NOT NULL,
  `pro_rubro` int(2) NOT NULL,
  `pro_usuario` varchar(25) CHARACTER SET latin1 COLLATE latin1_spanish_ci NOT NULL,
  `pro_lugar` int(2) NOT NULL,
  `pro_item` int(2) NOT NULL,
  `pro_foto1` varchar(30) CHARACTER SET latin1 COLLATE latin1_spanish_ci DEFAULT NULL,
  `pro_foto2` varchar(30) CHARACTER SET latin1 COLLATE latin1_spanish_ci DEFAULT NULL,
  `pro_foto3` varchar(30) CHARACTER SET latin1 COLLATE latin1_spanish_ci DEFAULT NULL,
  `pro_foto4` varchar(30) CHARACTER SET latin1 COLLATE latin1_spanish_ci DEFAULT NULL,
  `pro_comentario` mediumtext CHARACTER SET latin1 COLLATE latin1_spanish_ci,
  `pro_dia_ini` date NOT NULL,
  `pro_dia_fin` date DEFAULT NULL,
  `pro_activo` int(1) NOT NULL,
  `pro_admin` int(1) NOT NULL,
  `pro_informe` mediumtext,
  `pro_nota` mediumtext,
  `pro_dia_creado` date DEFAULT NULL,
  `pro_tel_reclamo` varchar(45) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `proveedor`
--

CREATE TABLE `proveedor` (
  `prove_id` int(3) NOT NULL,
  `prove_nombre` varchar(60) COLLATE utf8_spanish_ci NOT NULL,
  `prove_rubro_id` varchar(3) COLLATE utf8_spanish_ci NOT NULL,
  `prove_direccion` varchar(60) COLLATE utf8_spanish_ci DEFAULT NULL,
  `prove_localidad` varchar(60) COLLATE utf8_spanish_ci DEFAULT NULL,
  `prove_tel` varchar(30) COLLATE utf8_spanish_ci DEFAULT NULL,
  `prove_mail` varchar(60) COLLATE utf8_spanish_ci DEFAULT NULL,
  `prove_adm_id` int(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_spanish_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `prove_cat`
--

CREATE TABLE `prove_cat` (
  `prove_cat_id` int(3) NOT NULL,
  `prove_cat_nombre` varchar(60) COLLATE utf8_spanish_ci NOT NULL,
  `prove_cat_detalle` varchar(60) COLLATE utf8_spanish_ci DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_spanish_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `rechazado`
--

CREATE TABLE `rechazado` (
  `re_id` int(11) NOT NULL DEFAULT '0',
  `re_pro_id` int(11) NOT NULL,
  `re_fecha` date NOT NULL,
  `re_pro_admin` int(11) NOT NULL,
  `re_motivo` text NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COMMENT='registro de lista de rechazos de un problema';

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `rubro`
--

CREATE TABLE `rubro` (
  `rubro_id` int(11) NOT NULL,
  `rubro_nombre` varchar(25) NOT NULL,
  `opcion_rubro` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `rubro_old`
--

CREATE TABLE `rubro_old` (
  `rubro_id` int(11) NOT NULL,
  `rubro_nombre` varchar(25) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `usuario`
--

CREATE TABLE `usuario` (
  `usu_id` int(3) NOT NULL,
  `usu_user` varchar(10) COLLATE utf8_spanish_ci NOT NULL,
  `usu_pass` varchar(30) COLLATE utf8_spanish_ci NOT NULL,
  `usu_nombre` varchar(30) COLLATE utf8_spanish_ci NOT NULL,
  `usu_apellido` varchar(30) COLLATE utf8_spanish_ci NOT NULL,
  `usu_dni` varchar(9) COLLATE utf8_spanish_ci NOT NULL,
  `usu_tel` varchar(15) COLLATE utf8_spanish_ci DEFAULT NULL,
  `usu_email` varchar(40) COLLATE utf8_spanish_ci DEFAULT NULL,
  `usu_id_edificio` int(3) DEFAULT NULL,
  `usu_foto` varchar(35) COLLATE utf8_spanish_ci DEFAULT NULL,
  `usu_last_login` date DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_spanish_ci;

--
-- Índices para tablas volcadas
--

--
-- Indices de la tabla `acceso`
--
ALTER TABLE `acceso`
  ADD PRIMARY KEY (`acceso_id`);

--
-- Indices de la tabla `admin`
--
ALTER TABLE `admin`
  ADD PRIMARY KEY (`adm_id`);

--
-- Indices de la tabla `admin_bkp`
--
ALTER TABLE `admin_bkp`
  ADD PRIMARY KEY (`adm_id`);

--
-- Indices de la tabla `backup`
--
ALTER TABLE `backup`
  ADD PRIMARY KEY (`bkp_id`);

--
-- Indices de la tabla `boleta_proveedor`
--
ALTER TABLE `boleta_proveedor`
  ADD PRIMARY KEY (`bol_pro_id`);

--
-- Indices de la tabla `chat`
--
ALTER TABLE `chat`
  ADD PRIMARY KEY (`chat_id`);

--
-- Indices de la tabla `chat_bkp`
--
ALTER TABLE `chat_bkp`
  ADD PRIMARY KEY (`chat_id`);

--
-- Indices de la tabla `departamento`
--
ALTER TABLE `departamento`
  ADD PRIMARY KEY (`depa_id`);

--
-- Indices de la tabla `edificio`
--
ALTER TABLE `edificio`
  ADD PRIMARY KEY (`edi_id`);

--
-- Indices de la tabla `files`
--
ALTER TABLE `files`
  ADD PRIMARY KEY (`id`);

--
-- Indices de la tabla `files_doc`
--
ALTER TABLE `files_doc`
  ADD PRIMARY KEY (`doc_id`);

--
-- Indices de la tabla `filtro`
--
ALTER TABLE `filtro`
  ADD PRIMARY KEY (`filtro_id`);

--
-- Indices de la tabla `grupo`
--
ALTER TABLE `grupo`
  ADD PRIMARY KEY (`grupo_id`);

--
-- Indices de la tabla `item`
--
ALTER TABLE `item`
  ADD PRIMARY KEY (`item_id`);

--
-- Indices de la tabla `item_old`
--
ALTER TABLE `item_old`
  ADD PRIMARY KEY (`item_id`);

--
-- Indices de la tabla `lugar`
--
ALTER TABLE `lugar`
  ADD PRIMARY KEY (`lugar_id`);

--
-- Indices de la tabla `lugar_old`
--
ALTER TABLE `lugar_old`
  ADD PRIMARY KEY (`lugar_id`);

--
-- Indices de la tabla `notas`
--
ALTER TABLE `notas`
  ADD PRIMARY KEY (`notas_id`);

--
-- Indices de la tabla `problema`
--
ALTER TABLE `problema`
  ADD PRIMARY KEY (`pro_id`),
  ADD KEY `visible_admin_dia_creado` (`pro_visible`,`pro_admin`,`pro_dia_creado`);

--
-- Indices de la tabla `problema_bkp`
--
ALTER TABLE `problema_bkp`
  ADD PRIMARY KEY (`pro_id`);

--
-- Indices de la tabla `proveedor`
--
ALTER TABLE `proveedor`
  ADD PRIMARY KEY (`prove_id`);

--
-- Indices de la tabla `prove_cat`
--
ALTER TABLE `prove_cat`
  ADD PRIMARY KEY (`prove_cat_id`);

--
-- Indices de la tabla `rubro`
--
ALTER TABLE `rubro`
  ADD PRIMARY KEY (`rubro_id`);

--
-- Indices de la tabla `rubro_old`
--
ALTER TABLE `rubro_old`
  ADD PRIMARY KEY (`rubro_id`);

--
-- Indices de la tabla `usuario`
--
ALTER TABLE `usuario`
  ADD PRIMARY KEY (`usu_id`);

--
-- AUTO_INCREMENT de las tablas volcadas
--

--
-- AUTO_INCREMENT de la tabla `acceso`
--
ALTER TABLE `acceso`
  MODIFY `acceso_id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `admin`
--
ALTER TABLE `admin`
  MODIFY `adm_id` int(5) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `admin_bkp`
--
ALTER TABLE `admin_bkp`
  MODIFY `adm_id` int(3) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `backup`
--
ALTER TABLE `backup`
  MODIFY `bkp_id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `boleta_proveedor`
--
ALTER TABLE `boleta_proveedor`
  MODIFY `bol_pro_id` int(5) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `chat`
--
ALTER TABLE `chat`
  MODIFY `chat_id` int(5) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `chat_bkp`
--
ALTER TABLE `chat_bkp`
  MODIFY `chat_id` int(5) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `departamento`
--
ALTER TABLE `departamento`
  MODIFY `depa_id` int(3) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `edificio`
--
ALTER TABLE `edificio`
  MODIFY `edi_id` int(3) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `files`
--
ALTER TABLE `files`
  MODIFY `id` int(11) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `files_doc`
--
ALTER TABLE `files_doc`
  MODIFY `doc_id` int(11) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `grupo`
--
ALTER TABLE `grupo`
  MODIFY `grupo_id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `item`
--
ALTER TABLE `item`
  MODIFY `item_id` int(3) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `item_old`
--
ALTER TABLE `item_old`
  MODIFY `item_id` int(3) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `lugar`
--
ALTER TABLE `lugar`
  MODIFY `lugar_id` smallint(6) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `lugar_old`
--
ALTER TABLE `lugar_old`
  MODIFY `lugar_id` smallint(6) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `notas`
--
ALTER TABLE `notas`
  MODIFY `notas_id` int(5) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `problema`
--
ALTER TABLE `problema`
  MODIFY `pro_id` int(4) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `problema_bkp`
--
ALTER TABLE `problema_bkp`
  MODIFY `pro_id` int(4) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `proveedor`
--
ALTER TABLE `proveedor`
  MODIFY `prove_id` int(3) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `prove_cat`
--
ALTER TABLE `prove_cat`
  MODIFY `prove_cat_id` int(3) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `rubro`
--
ALTER TABLE `rubro`
  MODIFY `rubro_id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `rubro_old`
--
ALTER TABLE `rubro_old`
  MODIFY `rubro_id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `usuario`
--
ALTER TABLE `usuario`
  MODIFY `usu_id` int(3) NOT NULL AUTO_INCREMENT;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
