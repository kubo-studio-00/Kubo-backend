import { pool } from "../config/dbConnect";

const TASAS_POR_MONEDA: Record<string, number> = {
  ARS: 30.0, // 30% TNA simulada
  USD: 3.5,  // 3.5% TNA simulada
  EUR: 3.0,  // 3.0% TNA simulada
};

/**
 * Calcula y acredita rendimientos acumulados desde ultima_actualizacion
 * dentro de una transacción abierta.
 */
async function aplicarRendimientoSiCorresponde(client: any, userId: number, caja: any) {
  if (caja.estado !== "ACTIVA" || Number(caja.monto_actual) <= 0) {
    return { caja, rendimientoAcreditado: 0 };
  }

  const ahora = new Date();
  const ultima = new Date(caja.ultima_actualizacion);
  const diasTranscurridos = (ahora.getTime() - ultima.getTime()) / (1000 * 60 * 60 * 24);

  if (diasTranscurridos < 1) {
    return { caja, rendimientoAcreditado: 0 };
  }

  const interes = Number(
    (
      Number(caja.monto_actual) *
      (Number(caja.tasa_anual) / 100) *
      (diasTranscurridos / 365)
    ).toFixed(2)
  );

  if (interes <= 0) {
    return { caja, rendimientoAcreditado: 0 };
  }

  const nuevoMonto = Number((Number(caja.monto_actual) + interes).toFixed(2));
  const nuevoEstado =
    caja.monto_objetivo && nuevoMonto >= Number(caja.monto_objetivo)
      ? "COMPLETADA"
      : caja.estado;

  const updRes = await client.query(
    `UPDATE cajas_ahorro
     SET monto_actual = $1, estado = $2, ultima_actualizacion = CURRENT_TIMESTAMP
     WHERE id = $3
     RETURNING *`,
    [nuevoMonto, nuevoEstado, caja.id]
  );

  await client.query(
    `INSERT INTO transacciones (iniciado_por, tipo, estado, descripcion)
     VALUES ($1, 'SAVINGS_YIELD', 'COMPLETED', $2)`,
    [userId, `Rendimiento simulado en caja "${caja.nombre}" (+${interes})`]
  );

  return { caja: updRes.rows[0], rendimientoAcreditado: interes };
}

export async function crearCajaAhorro(
  userId: number,
  rol: "TUTOR" | "ESTUDIANTE",
  data: { nombre: string; moneda: string; monto_objetivo?: number }
) {
  const codigoMoneda = data.moneda.toUpperCase();

  if (rol === "ESTUDIANTE" && codigoMoneda !== "ARS") {
    throw { status: 403, msg: "Los estudiantes solo pueden crear cajas de ahorro en ARS" };
  }

  const monRes = await pool.query(`SELECT id, simbolo FROM monedas WHERE codigo = $1`, [codigoMoneda]);
  if (monRes.rows.length === 0) {
    throw { status: 400, msg: "Moneda inválida. Debe ser ARS, USD o EUR" };
  }

  const walletRes = await pool.query(`SELECT id FROM billeteras WHERE usuario_id = $1`, [userId]);
  if (walletRes.rows.length === 0) {
    throw { status: 404, msg: "Billetera no encontrada" };
  }

  const tasaAnual = TASAS_POR_MONEDA[codigoMoneda] ?? 0;

  const { rows } = await pool.query(
    `INSERT INTO cajas_ahorro (billetera_id, moneda_id, nombre, monto_objetivo, tasa_anual)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [
      walletRes.rows[0].id,
      monRes.rows[0].id,
      data.nombre.trim(),
      data.monto_objetivo ?? null,
      tasaAnual,
    ]
  );

  return { ...rows[0], moneda: codigoMoneda, simbolo: monRes.rows[0].simbolo };
}

export async function listarCajasAhorro(userId: number) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `SELECT c.*, m.codigo AS moneda, m.simbolo
       FROM cajas_ahorro c
       JOIN billeteras w ON w.id = c.billetera_id
       JOIN monedas m ON m.id = c.moneda_id
       WHERE w.usuario_id = $1
       ORDER BY c.fecha_creacion DESC
       FOR UPDATE OF c`,
      [userId]
    );

    const resultado = [];
    for (const caja of rows) {
      const { caja: actualizada } = await aplicarRendimientoSiCorresponde(client, userId, caja);
      const progreso = actualizada.monto_objetivo
        ? Math.min(100, Number(((Number(actualizada.monto_actual) / Number(actualizada.monto_objetivo)) * 100).toFixed(2)))
        : null;
      resultado.push({
        ...actualizada,
        moneda: caja.moneda,
        simbolo: caja.simbolo,
        porcentaje_avance: progreso,
      });
    }

    await client.query("COMMIT");
    return resultado;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function depositarEnCaja(userId: number, cajaId: number, monto: number) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const cajaRes = await client.query(
      `SELECT c.*, m.codigo AS moneda, m.simbolo
       FROM cajas_ahorro c
       JOIN billeteras w ON w.id = c.billetera_id
       JOIN monedas m ON m.id = c.moneda_id
       WHERE c.id = $1 AND w.usuario_id = $2
       FOR UPDATE OF c`,
      [cajaId, userId]
    );
    if (cajaRes.rows.length === 0) throw { status: 404, msg: "Caja de ahorro no encontrada" };

    const { caja } = await aplicarRendimientoSiCorresponde(client, userId, cajaRes.rows[0]);
    if (caja.estado !== "ACTIVA") throw { status: 400, msg: "Solo podés depositar en cajas activas" };

    const balRes = await client.query(
      `SELECT b.id, b.monto
       FROM balances b
       JOIN billeteras w ON w.id = b.billetera_id
       WHERE w.usuario_id = $1 AND b.moneda_id = $2
       FOR UPDATE OF b`,
      [userId, caja.moneda_id]
    );
    if (balRes.rows.length === 0 || Number(balRes.rows[0].monto) < monto) {
      throw { status: 400, msg: `Saldo insuficiente en ${cajaRes.rows[0].moneda}` };
    }

    const bal = balRes.rows[0];
    await client.query(`UPDATE balances SET monto = monto - $1 WHERE id = $2`, [monto, bal.id]);

    const nuevoMonto = Number((Number(caja.monto_actual) + monto).toFixed(2));
    const nuevoEstado =
      caja.monto_objetivo && nuevoMonto >= Number(caja.monto_objetivo)
        ? "COMPLETADA"
        : "ACTIVA";

    const updCaja = await client.query(
      `UPDATE cajas_ahorro
       SET monto_actual = $1, estado = $2, ultima_actualizacion = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING *`,
      [nuevoMonto, nuevoEstado, caja.id]
    );

    const txRes = await client.query(
      `INSERT INTO transacciones (iniciado_por, tipo, estado, descripcion)
       VALUES ($1, 'SAVINGS_DEPOSIT', 'COMPLETED', $2)
       RETURNING *`,
      [userId, `Ahorro en caja "${caja.nombre}"`]
    );

    await client.query(
      `INSERT INTO movimientos (transaccion_id, balance_id, direccion, monto)
       VALUES ($1, $2, 'OUT', $3)`,
      [txRes.rows[0].id, bal.id, monto]
    );

    await client.query("COMMIT");
    return { caja: updCaja.rows[0], transaction: txRes.rows[0] };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function retirarDeCaja(userId: number, cajaId: number, monto: number) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const cajaRes = await client.query(
      `SELECT c.*, m.codigo AS moneda
       FROM cajas_ahorro c
       JOIN billeteras w ON w.id = c.billetera_id
       JOIN monedas m ON m.id = c.moneda_id
       WHERE c.id = $1 AND w.usuario_id = $2
       FOR UPDATE OF c`,
      [cajaId, userId]
    );
    if (cajaRes.rows.length === 0) throw { status: 404, msg: "Caja de ahorro no encontrada" };

    const { caja } = await aplicarRendimientoSiCorresponde(client, userId, cajaRes.rows[0]);
    if (Number(caja.monto_actual) < monto) {
      throw { status: 400, msg: "Saldo insuficiente en la caja de ahorro" };
    }

    const balRes = await client.query(
      `SELECT b.id
       FROM balances b
       JOIN billeteras w ON w.id = b.billetera_id
       WHERE w.usuario_id = $1 AND b.moneda_id = $2
       FOR UPDATE OF b`,
      [userId, caja.moneda_id]
    );

    const bal = balRes.rows[0];
    await client.query(`UPDATE balances SET monto = monto + $1 WHERE id = $2`, [monto, bal.id]);

    const nuevoMonto = Number((Number(caja.monto_actual) - monto).toFixed(2));
    const updCaja = await client.query(
      `UPDATE cajas_ahorro
       SET monto_actual = $1, estado = 'ACTIVA', ultima_actualizacion = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *`,
      [nuevoMonto, caja.id]
    );

    const txRes = await client.query(
      `INSERT INTO transacciones (iniciado_por, tipo, estado, descripcion)
       VALUES ($1, 'SAVINGS_WITHDRAWAL', 'COMPLETED', $2)
       RETURNING *`,
      [userId, `Retiro de caja "${caja.nombre}"`]
    );

    await client.query(
      `INSERT INTO movimientos (transaccion_id, balance_id, direccion, monto)
       VALUES ($1, $2, 'IN', $3)`,
      [txRes.rows[0].id, bal.id, monto]
    );

    await client.query("COMMIT");
    return { caja: updCaja.rows[0], transaction: txRes.rows[0] };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function actualizarCajaAhorro(
  userId: number,
  cajaId: number,
  data: { nombre?: string; monto_objetivo?: number | null; estado?: "ACTIVA" | "ARCHIVADA" }
) {
  const { rows } = await pool.query(
    `UPDATE cajas_ahorro c
     SET
       nombre = COALESCE($1, c.nombre),
       monto_objetivo = CASE WHEN $2::boolean THEN $3 ELSE c.monto_objetivo END,
       estado = COALESCE($4, c.estado)
     FROM billeteras w
     WHERE c.billetera_id = w.id
       AND w.usuario_id = $5
       AND c.id = $6
     RETURNING c.*`,
    [
      data.nombre?.trim() ?? null,
      data.monto_objetivo !== undefined,
      data.monto_objetivo ?? null,
      data.estado ?? null,
      userId,
      cajaId,
    ]
  );

  return rows[0] || null;
}