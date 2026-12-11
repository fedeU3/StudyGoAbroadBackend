--
-- ER/Studio 8.0 SQL Code Generation
-- Company :      Federicos
-- Project :      StudyGoAbroad.dm1
-- Author :       Federico
--
-- Date Created : Monday, November 30, 2026 19:07:49
-- Target DBMS : MySQL 5.x
--

DROP TABLE Aeropuetos
;
DROP TABLE Ciudades
;
DROP TABLE ContactosPasajero
;
DROP TABLE CuotasViaje
;
DROP TABLE Institucion
;
DROP TABLE MediosDePago
;
DROP TABLE Pagos
;
DROP TABLE Paises
;
DROP TABLE Pasajeros
;
DROP TABLE Pasaportes
;
DROP TABLE Programa
;
DROP TABLE Provincias
;
DROP TABLE Roles
;
DROP TABLE TiposProgramas
;
DROP TABLE Usuarios
;
DROP TABLE Viajes
;
DROP TABLE ViajesPasajeros
;
DROP TABLE Vuelos
;
-- 
-- TABLE: Aeropuetos 
--

CREATE TABLE Aeropuetos(
    IdAeropuerto    INT             AUTO_INCREMENT,
    Aeropuerto      VARCHAR(120)    NOT NULL,
    CodigoIATA      CHAR(3)         NOT NULL,
    PRIMARY KEY (IdAeropuerto)
)ENGINE=INNODB
COMMENT=''
;

-- 
-- TABLE: Ciudades 
--

CREATE TABLE Ciudades(
    IdCiudad       INT             AUTO_INCREMENT,
    IdProvincia    INT             NOT NULL,
    Ciudad         VARCHAR(100)    NOT NULL,
    PRIMARY KEY (IdCiudad, IdProvincia)
)ENGINE=INNODB
COMMENT=''
;

-- 
-- TABLE: ContactosPasajero 
--

CREATE TABLE ContactosPasajero(
    IdContacto          INT             AUTO_INCREMENT,
    IdPasajero          INT             NOT NULL,
    Tipo                VARCHAR(5)      NOT NULL
                        CHECK (Tipo IN ('PADRE','MADRE','TUTOR')),
    Nombres             VARCHAR(30)     NOT NULL,
    Apellido            VARCHAR(30)     NOT NULL,
    Celular             VARCHAR(20)     NOT NULL,
    Email               VARCHAR(120),
    Domicilio           VARCHAR(120),
    OcupacionLaboral    VARCHAR(60),
    Estado              CHAR(1)         NOT NULL,
    PRIMARY KEY (IdContacto)
)
COMMENT=''
;

-- 
-- TABLE: CuotasViaje 
--

CREATE TABLE CuotasViaje(
    IdCuota             INT               AUTO_INCREMENT,
    IdViaje             INT               NOT NULL,
    NumeroCuota         INT               NOT NULL
                        CHECK (NumeroCuota  >= 1),
    Monto               DECIMAL(15, 2)    NOT NULL
                        CHECK (Monto > 0),
    FechaVencimiento    DATETIME          NOT NULL,
    Estado              CHAR(1)           NOT NULL,
    PRIMARY KEY (IdCuota)
)
COMMENT=''
;

-- 
-- TABLE: Institucion 
--

CREATE TABLE Institucion(
    IdInstitucion    INT             AUTO_INCREMENT,
    IdCiudad         INT             NOT NULL,
    IdProvincia      INT             NOT NULL,
    IdPais           INT             NOT NULL,
    Institucion      VARCHAR(100)    NOT NULL,
    PersonaContacto  VARCHAR(100),
    Direccion        VARCHAR(150),
    Email            VARCHAR(120),
    Telefono         VARCHAR(30),
    CUIT             VARCHAR(13),
    Estado           CHAR(1)         NOT NULL,
    PRIMARY KEY (IdInstitucion)
)ENGINE=INNODB
COMMENT=''
;

-- 
-- TABLE: MediosDePago 
--

CREATE TABLE MediosDePago(
    IdMedioDePago    INT            AUTO_INCREMENT,
    MedioDePago      VARCHAR(30)    NOT NULL,
    Estado           CHAR(1),
    PRIMARY KEY (IdMedioDePago)
)
COMMENT=''
;

-- 
-- TABLE: Pagos 
--

CREATE TABLE Pagos(
    IdPago           INT               AUTO_INCREMENT,
    IdPasajero       INT               NOT NULL,
    IdViaje          INT,
    IdMedioDePago    INT               NOT NULL,
    NumeroCuota      INT,
    MontoAbonado     DECIMAL(15, 2)    NOT NULL,
    FechaPago        DATETIME          NOT NULL,
    PRIMARY KEY (IdPago, IdPasajero)
)ENGINE=INNODB
COMMENT=''
;

-- 
-- TABLE: Paises 
--

CREATE TABLE Paises(
    IdPais    INT            AUTO_INCREMENT,
    Pais      VARCHAR(50)    NOT NULL,
    PRIMARY KEY (IdPais)
)ENGINE=INNODB
COMMENT=''
;

-- 
-- TABLE: Pasajeros 
--

CREATE TABLE Pasajeros(
    IdPasajero           INT             AUTO_INCREMENT,
    IdPasaporte          INT,
    IdProvincia          INT             NOT NULL,
    IdCiudad             INT             NOT NULL,
    IdInstitucion        INT             NOT NULL,
    IdFactura            VARCHAR(100)    NOT NULL,
    Nombres              VARCHAR(30)     NOT NULL,
    Apellido             VARCHAR(30)     NOT NULL,
    DNI                  VARCHAR(8)      NOT NULL,
    FechaNacimiento      DATETIME        NOT NULL,
    Nacionalidad         VARCHAR(30)     NOT NULL,
    Domicilio            VARCHAR(120)    NOT NULL,
    Email                VARCHAR(120)    NOT NULL,
    Alergia              VARCHAR(120),
    Dieta                VARCHAR(120),
    LinkETA              VARCHAR(500),
    ETAHecha             TINYINT         DEFAULT 0 NOT NULL,
    LinkAutorizacion     VARCHAR(500),
    TipoAutorizacion     VARCHAR(11)     
                         CHECK (TipoAutorizacion IN ('MIGRACIONES','ESCRIBANIA')),
    AutorizacionHecha    TINYINT         DEFAULT 0 NOT NULL,
    AsistenciaViajero    VARCHAR(60),
    AsistenciaHecha      TINYINT         DEFAULT 0 NOT NULL,
    Estado               CHAR(1)         NOT NULL,
    PRIMARY KEY (IdPasajero)
)ENGINE=INNODB
COMMENT=''
;

-- 
-- TABLE: Pasaportes 
--

CREATE TABLE Pasaportes(
    IdPasaporte         INT           AUTO_INCREMENT,
    PaisEmisor          INT           NOT NULL,
    NumeroPasaporte     VARCHAR(9)    NOT NULL,
    FechaVencimiento    DATETIME      NOT NULL,
    FechaEmision        DATETIME      NOT NULL,
    Estado              CHAR(1)       NOT NULL,
    PRIMARY KEY (IdPasaporte)
)ENGINE=INNODB
COMMENT=''
;

-- 
-- TABLE: Programa 
--

CREATE TABLE Programa(
    IdPrograma              INT               AUTO_INCREMENT,
    IdTipoPrograma          INT               NOT NULL,
    PaisExcursion           INT               NOT NULL,
    PaisDestino             INT               NOT NULL,
    NombrePrograma          VARCHAR(50)       NOT NULL,
    DuracionPrograma        INT               NOT NULL,
    MontoTotalViaje         DECIMAL(15, 2)    NOT NULL,
    InstitucionReceptora    VARCHAR(100)      NOT NULL,
    Estado                  CHAR(1)           NOT NULL,
    PRIMARY KEY (IdPrograma)
)ENGINE=INNODB
COMMENT=''
;

-- 
-- TABLE: Provincias 
--

CREATE TABLE Provincias(
    IdProvincia    INT            AUTO_INCREMENT,
    Provincia      VARCHAR(20)    NOT NULL,
    PRIMARY KEY (IdProvincia)
)ENGINE=INNODB
COMMENT=''
;

-- 
-- TABLE: Roles 
--

CREATE TABLE Roles(
    IdRol    INT            AUTO_INCREMENT,
    Rol      VARCHAR(20)    NOT NULL,
    PRIMARY KEY (IdRol)
)ENGINE=INNODB
COMMENT=''
;

-- 
-- TABLE: TiposProgramas 
--

CREATE TABLE TiposProgramas(
    IdTipoPrograma    INT            NOT NULL,
    TipoPrograma      VARCHAR(20)    NOT NULL,
    PRIMARY KEY (IdTipoPrograma)
)ENGINE=INNODB
COMMENT=''
;

-- 
-- TABLE: Usuarios 
--

CREATE TABLE Usuarios(
    IdUsuario    INT             AUTO_INCREMENT,
    IdRol        INT             NOT NULL,
    Usuario      VARCHAR(20)     NOT NULL,
    Token        VARCHAR(512)    NOT NULL,
    Password     CHAR(60)        NOT NULL,
    PRIMARY KEY (IdUsuario)
)ENGINE=INNODB
COMMENT=''
;

-- 
-- TABLE: Viajes 
--

CREATE TABLE Viajes(
    IdViaje                     INT         AUTO_INCREMENT,
    IdPrograma                  INT         NOT NULL,
    VueloNacionalIda            INT,
    VueloNacionalVuelta         INT,
    VueloInternacionalIda       INT,
    VueloInternacionalVuelta    INT,
    FechaSalida                 DATETIME    NOT NULL,
    AlojamientoEntreVuelos      VARCHAR(150),
    PRIMARY KEY (IdViaje)
)ENGINE=INNODB
COMMENT=''
;

-- 
-- TABLE: ViajesPasajeros 
--

CREATE TABLE ViajesPasajeros(
    IdPasajero    INT    NOT NULL,
    IdViaje       INT    NOT NULL,
    PRIMARY KEY (IdPasajero, IdViaje)
)
COMMENT=''
;

-- 
-- TABLE: Vuelos 
--

CREATE TABLE Vuelos(
    IdVuelo              INT             AUTO_INCREMENT,
    AeropuertoOrigen     INT             NOT NULL,
    AeropuertoDestino    INT             NOT NULL,
    NumeroVuelo          CHAR(9)         NOT NULL,
    TipoVuelo            CHAR(1)         NOT NULL,
    Fecha                DATETIME        NOT NULL,
    Aerolinea            VARCHAR(100)    NOT NULL,
    MismaReserva         TINYINT         DEFAULT 0 NOT NULL,
    PRIMARY KEY (IdVuelo)
)ENGINE=INNODB
COMMENT=''
;

-- 
-- INDEX: UI_Aeropuerto 
--

CREATE UNIQUE INDEX UI_Aeropuerto ON Aeropuetos(Aeropuerto)
;
--
-- INDEX: UI_CodigoIATA
--

CREATE UNIQUE INDEX UI_CodigoIATA ON Aeropuetos(CodigoIATA)
;
-- 
-- INDEX: UI_Ciudad 
--

CREATE UNIQUE INDEX UI_Ciudad ON Ciudades(Ciudad)
;
-- 
-- INDEX: UI_NumeroCuotaViaje 
--

CREATE UNIQUE INDEX UI_NumeroCuotaViaje ON CuotasViaje(IdViaje, NumeroCuota)
;
-- 
-- INDEX: UI_Institucion 
--

CREATE UNIQUE INDEX UI_Institucion ON Institucion(Institucion)
;
-- 
-- INDEX: UI_Pais 
--

CREATE UNIQUE INDEX UI_Pais ON Paises(Pais)
;
-- 
-- INDEX: IE_IdFactura 
--

CREATE INDEX IE_IdFactura ON Pasajeros(IdFactura)
;
-- 
-- INDEX: UI_DNI 
--

CREATE UNIQUE INDEX UI_DNI ON Pasajeros(DNI)
;
-- 
-- INDEX: UI_IdFactura 
--

CREATE UNIQUE INDEX UI_IdFactura ON Pasajeros(IdFactura)
;
-- 
-- INDEX: UI_NumeroPasaporte 
--

CREATE UNIQUE INDEX UI_NumeroPasaporte ON Pasaportes(NumeroPasaporte)
;
-- 
-- INDEX: UI_NombrePrograma 
--

CREATE UNIQUE INDEX UI_NombrePrograma ON Programa(NombrePrograma)
;
-- 
-- INDEX: UI_Provincias 
--

CREATE UNIQUE INDEX UI_Provincias ON Provincias(Provincia)
;
-- 
-- INDEX: UI_TipoPrograma 
--

CREATE UNIQUE INDEX UI_TipoPrograma ON TiposProgramas(TipoPrograma)
;
-- 
-- INDEX: UI_Usuario 
--

CREATE UNIQUE INDEX UI_Usuario ON Usuarios(Usuario)
;
-- 
-- INDEX: UI_FechaSalidaPrograma 
--

CREATE UNIQUE INDEX UI_FechaSalidaPrograma ON Viajes(FechaSalida, IdPrograma)
;
-- 
-- TABLE: Ciudades 
--

ALTER TABLE Ciudades ADD CONSTRAINT RefProvincias26 
    FOREIGN KEY (IdProvincia)
    REFERENCES Provincias(IdProvincia)
;


-- 
-- TABLE: ContactosPasajero 
--

ALTER TABLE ContactosPasajero ADD CONSTRAINT RefPasajeros39 
    FOREIGN KEY (IdPasajero)
    REFERENCES Pasajeros(IdPasajero)
;


-- 
-- TABLE: CuotasViaje 
--

ALTER TABLE CuotasViaje ADD CONSTRAINT RefViajes46 
    FOREIGN KEY (IdViaje)
    REFERENCES Viajes(IdViaje)
;


-- 
-- TABLE: Institucion 
--

ALTER TABLE Institucion ADD CONSTRAINT RefCiudades8 
    FOREIGN KEY (IdCiudad, IdProvincia)
    REFERENCES Ciudades(IdCiudad, IdProvincia)
;

ALTER TABLE Institucion ADD CONSTRAINT RefProvincias9 
    FOREIGN KEY (IdProvincia)
    REFERENCES Provincias(IdProvincia)
;

ALTER TABLE Institucion ADD CONSTRAINT RefPaises10 
    FOREIGN KEY (IdPais)
    REFERENCES Paises(IdPais)
;


-- 
-- TABLE: Pagos 
--

ALTER TABLE Pagos ADD CONSTRAINT RefPasajeros13 
    FOREIGN KEY (IdPasajero)
    REFERENCES Pasajeros(IdPasajero)
;

ALTER TABLE Pagos ADD CONSTRAINT RefMediosDePago27 
    FOREIGN KEY (IdMedioDePago)
    REFERENCES MediosDePago(IdMedioDePago)
;

ALTER TABLE Pagos ADD CONSTRAINT RefViajesPasajeros45 
    FOREIGN KEY (IdPasajero, IdViaje)
    REFERENCES ViajesPasajeros(IdPasajero, IdViaje)
;


-- 
-- TABLE: Pasajeros 
--

ALTER TABLE Pasajeros ADD CONSTRAINT RefPasaportes21 
    FOREIGN KEY (IdPasaporte)
    REFERENCES Pasaportes(IdPasaporte)
;

ALTER TABLE Pasajeros ADD CONSTRAINT RefProvincias1 
    FOREIGN KEY (IdProvincia)
    REFERENCES Provincias(IdProvincia)
;

ALTER TABLE Pasajeros ADD CONSTRAINT RefCiudades2 
    FOREIGN KEY (IdProvincia, IdCiudad)
    REFERENCES Ciudades(IdCiudad, IdProvincia)
;

ALTER TABLE Pasajeros ADD CONSTRAINT RefInstitucion11 
    FOREIGN KEY (IdInstitucion)
    REFERENCES Institucion(IdInstitucion)
;


-- 
-- TABLE: Pasaportes 
--

ALTER TABLE Pasaportes ADD CONSTRAINT RefPaises22 
    FOREIGN KEY (PaisEmisor)
    REFERENCES Paises(IdPais)
;


-- 
-- TABLE: Programa 
--

ALTER TABLE Programa ADD CONSTRAINT RefTiposProgramas23 
    FOREIGN KEY (IdTipoPrograma)
    REFERENCES TiposProgramas(IdTipoPrograma)
;

ALTER TABLE Programa ADD CONSTRAINT RefPaises3 
    FOREIGN KEY (PaisDestino)
    REFERENCES Paises(IdPais)
;

ALTER TABLE Programa ADD CONSTRAINT RefPaises5 
    FOREIGN KEY (PaisExcursion)
    REFERENCES Paises(IdPais)
;


-- 
-- TABLE: Usuarios 
--

ALTER TABLE Usuarios ADD CONSTRAINT RefRoles20 
    FOREIGN KEY (IdRol)
    REFERENCES Roles(IdRol)
;


-- 
-- TABLE: Viajes 
--

ALTER TABLE Viajes ADD CONSTRAINT RefPrograma14 
    FOREIGN KEY (IdPrograma)
    REFERENCES Programa(IdPrograma)
;

ALTER TABLE Viajes ADD CONSTRAINT RefVuelos15 
    FOREIGN KEY (VueloNacionalIda)
    REFERENCES Vuelos(IdVuelo)
;

ALTER TABLE Viajes ADD CONSTRAINT RefVuelos16 
    FOREIGN KEY (VueloInternacionalIda)
    REFERENCES Vuelos(IdVuelo)
;

ALTER TABLE Viajes ADD CONSTRAINT RefVuelos32 
    FOREIGN KEY (VueloInternacionalVuelta)
    REFERENCES Vuelos(IdVuelo)
;

ALTER TABLE Viajes ADD CONSTRAINT RefVuelos33 
    FOREIGN KEY (VueloNacionalVuelta)
    REFERENCES Vuelos(IdVuelo)
;


-- 
-- TABLE: ViajesPasajeros 
--

ALTER TABLE ViajesPasajeros ADD CONSTRAINT RefViajes34 
    FOREIGN KEY (IdViaje)
    REFERENCES Viajes(IdViaje)
;

ALTER TABLE ViajesPasajeros ADD CONSTRAINT RefPasajeros35 
    FOREIGN KEY (IdPasajero)
    REFERENCES Pasajeros(IdPasajero)
;


-- 
-- TABLE: Vuelos 
--

ALTER TABLE Vuelos ADD CONSTRAINT RefAeropuetos18 
    FOREIGN KEY (AeropuertoOrigen)
    REFERENCES Aeropuetos(IdAeropuerto)
;

ALTER TABLE Vuelos ADD CONSTRAINT RefAeropuetos19 
    FOREIGN KEY (AeropuertoDestino)
    REFERENCES Aeropuetos(IdAeropuerto)
;

