//src/services/exchange.service.ts
import { pool } from "../config/dbConnect";
import { EXCHANGE_RATE_API_KEY, EXCHANGE_RATE_TTL_HOURS } from "../config/constsConfig";

const PROVIDER_NAME = "ExchangeRate-API";

export async function getExchangeRate(fromCode: string, toCode: string) {
  const from = fromCode.toUpperCase();
  const to = toCode.toUpperCase();

  if (from === to) {
    return { rate: 1, provider: "INTERNAL", timestamp: new Date() };
  }

  // 1. Obtener IDs de las monedas
  const monRes = await pool.query(
    `SELECT id, codigo FROM monedas WHERE codigo IN ($1, $2)`,
    [from, to]
  );
  const fromMon = monRes.rows.find((m) => m.codigo === from);
  const toMon = monRes.rows.find((m) => m.codigo === to);

  if (!fromMon || !toMon) {
    throw { status: 400, msg: "Moneda origen o destino no válida" };
  }

  // 2. Buscar en caché (tabla cotizaciones)
  const cacheRes = await pool.query(
    `SELECT tasa, proveedor, fecha_cotizacion
     FROM cotizaciones
     WHERE moneda_origen_id = $1 AND moneda_destino_id = $2`,
    [fromMon.id, toMon.id]
  );

  const cached = cacheRes.rows[0];
  if (cached) {
    const ageHours = (Date.now() - new Date(cached.fecha_cotizacion).getTime()) / (1000 * 60 * 60);
    if (ageHours < EXCHANGE_RATE_TTL_HOURS) {
      return {
        rate: Number(cached.tasa),
        provider: cached.proveedor,
        timestamp: cached.fecha_cotizacion,
        fromCache: true,
      };
    }
  }

  // 3. Si no hay caché o venció, consultar ExchangeRate-API
  try {
    if (!EXCHANGE_RATE_API_KEY) {
      throw new Error("EXCHANGE_RATE_API_KEY no configurada");
    }

    const url = `https://v6.exchangerate-api.com/v6/${EXCHANGE_RATE_API_KEY}/latest/${from}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const data: any = await response.json();
    const rate = Number(data.conversion_rates?.[to]);

    if (!rate || rate <= 0) {
      throw new Error("Tasa inválida devuelta por la API");
    }

    const now = new Date();

    // Guardar o actualizar en caché
    await pool.query(
      `INSERT INTO cotizaciones (moneda_origen_id, moneda_destino_id, tasa, proveedor, fecha_cotizacion)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (moneda_origen_id, moneda_destino_id)
       DO UPDATE SET tasa = EXCLUDED.tasa, proveedor = EXCLUDED.proveedor, fecha_cotizacion = EXCLUDED.fecha_cotizacion`,
      [fromMon.id, toMon.id, rate, PROVIDER_NAME, now]
    );

    return { rate, provider: PROVIDER_NAME, timestamp: now, fromCache: false };
  } catch (err) {
    // 4. Fallback: si falla la API externa pero hay una tasa guardada, la reutilizamos
    if (cached) {
      return {
        rate: Number(cached.tasa),
        provider: `${cached.proveedor} (fallback)`,
        timestamp: cached.fecha_cotizacion,
        fromCache: true,
      };
    }
    throw { status: 503, msg: "No se pudo obtener la cotización y no hay datos en caché" };
  }
}