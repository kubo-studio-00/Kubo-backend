//src/config/initDB.ts
import { pool } from "./dbConnect";

export const initializeDatabase = async () => {
  console.log("INICIANDO CREACIÓN DE TABLAS KUBO...");

  // 1. Monedas
  await pool.query(`
    CREATE TABLE IF NOT EXISTS monedas (
      id SERIAL PRIMARY KEY,
      codigo VARCHAR(10) NOT NULL UNIQUE,
      nombre VARCHAR(50) NOT NULL,
      simbolo VARCHAR(10) NOT NULL
    );
  `);

  // Insertar ARS, USD, EUR si no existen
  await pool.query(`
    INSERT INTO monedas (codigo, nombre, simbolo)
    VALUES
      ('ARS', 'Peso Argentino', '$'),
      ('USD', 'Dólar Estadounidense', 'US$'),
      ('EUR', 'Euro', '€')
    ON CONFLICT (codigo) DO NOTHING;
  `);

  // 2. Usuarios (TUTOR o ESTUDIANTE)
 await pool.query(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id SERIAL PRIMARY KEY,
      nombre VARCHAR(60) NOT NULL,
      apellido VARCHAR(60) NOT NULL,
      correo VARCHAR(150) NOT NULL UNIQUE,
      contrasena_hash VARCHAR(255) NOT NULL,
      rol VARCHAR(20) NOT NULL CHECK (rol IN ('TUTOR', 'ESTUDIANTE')),
      fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 3. Billeteras (1:1 con Usuario)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS billeteras (
      id SERIAL PRIMARY KEY,
      usuario_id INTEGER NOT NULL UNIQUE REFERENCES usuarios(id) ON DELETE CASCADE,
      fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 4. Balances (Saldos por moneda)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS balances (
      id SERIAL PRIMARY KEY,
      billetera_id INTEGER NOT NULL REFERENCES billeteras(id) ON DELETE CASCADE,
      moneda_id INTEGER NOT NULL REFERENCES monedas(id),
      monto NUMERIC(15, 2) NOT NULL DEFAULT 0.00  CHECK (monto >= 0),
      UNIQUE (billetera_id, moneda_id)
    );
  `);

  // 5. Relaciones Parentales (con parentesco)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS relaciones_parentales (
      id SERIAL PRIMARY KEY,
      tutor_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      estudiante_id INTEGER NOT NULL UNIQUE REFERENCES usuarios(id) ON DELETE CASCADE,
      parentesco VARCHAR(50) NOT NULL,
      estado VARCHAR(20) NOT NULL DEFAULT 'ACTIVA',
      fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 6. Controles Parentales (incluye límite máximo por operación)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS controles_parentales (
      id SERIAL PRIMARY KEY,
      relacion_id INTEGER NOT NULL UNIQUE REFERENCES relaciones_parentales(id) ON DELETE CASCADE,
      limite_diario NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
      limite_semanal NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
      umbral_aprobacion NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
      monto_max_transaccion NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
      fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  console.log("BASE DE DATOS KUBO INICIALIZADA CORRECTAMENTE");
  // 7. Transacciones (Cabecera de cada operación financiera)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS transacciones (
      id SERIAL PRIMARY KEY,
      iniciado_por INTEGER NOT NULL REFERENCES usuarios(id),
      tipo VARCHAR(30) NOT NULL CHECK (tipo IN (
        'INITIAL_FUNDING',
        'ALLOWANCE',
        'CURRENCY_BUY',
        'CURRENCY_SELL',
        'CURRENCY_EXCHANGE',
        'SIMULATED_PURCHASE',
        'REVERSAL',
        'SAVINGS_DEPOSIT', 
        'SAVINGS_WITHDRAWAL', 
        'SAVINGS_YIELD'
      )),
      estado VARCHAR(25) NOT NULL CHECK (estado IN (
        'COMPLETED',
        'AWAITING_APPROVAL',
        'REJECTED',
        'FAILED'
      )),
      descripcion TEXT,
      clave_idempotencia VARCHAR(120),
      fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (iniciado_por, clave_idempotencia)
    );
  `);

  // 8. Movimientos (Entradas y salidas por balance)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS movimientos (
      id SERIAL PRIMARY KEY,
      transaccion_id INTEGER NOT NULL REFERENCES transacciones(id) ON DELETE CASCADE,
      balance_id INTEGER NOT NULL REFERENCES balances(id),
      direccion VARCHAR(3) NOT NULL CHECK (direccion IN ('IN', 'OUT')),
      monto NUMERIC(15, 2) NOT NULL CHECK (monto > 0),
      fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

// 9. Cotizaciones (Caché de tasas de cambio)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS cotizaciones (
      id SERIAL PRIMARY KEY,
      moneda_origen_id INTEGER NOT NULL REFERENCES monedas(id),
      moneda_destino_id INTEGER NOT NULL REFERENCES monedas(id),
      tasa NUMERIC(24, 12) NOT NULL CHECK (tasa > 0),
      proveedor VARCHAR(50) NOT NULL DEFAULT 'ExchangeRate-API',
      fecha_cotizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (moneda_origen_id, moneda_destino_id)
    );
  `);

  // 10. Cajas de Ahorro (Metas con rendimiento simulado)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS cajas_ahorro (
      id SERIAL PRIMARY KEY,
      billetera_id INTEGER NOT NULL REFERENCES billeteras(id) ON DELETE CASCADE,
      moneda_id INTEGER NOT NULL REFERENCES monedas(id),
      nombre VARCHAR(100) NOT NULL,
      monto_objetivo NUMERIC(15, 2) CHECK (monto_objetivo IS NULL OR monto_objetivo > 0),
      monto_actual NUMERIC(15, 2) NOT NULL DEFAULT 0.00 CHECK (monto_actual >= 0),
      tasa_anual NUMERIC(5, 2) NOT NULL DEFAULT 30.00,
      ultima_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      estado VARCHAR(20) NOT NULL DEFAULT 'ACTIVA' CHECK (estado IN ('ACTIVA', 'COMPLETADA', 'ARCHIVADA')),
      fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);};