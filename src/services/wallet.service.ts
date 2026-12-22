//src/services/wallet.service.ts
import { pool } from "../config/dbConnect";
import { getExchangeRate } from "./exchange.service";

export async function getBalancesByUserId(userId: number) {
  const { rows } = await pool.query(
    `SELECT b.id AS balance_id, m.codigo, m.nombre, m.simbolo, b.monto
     FROM billeteras w
     JOIN balances b ON b.billetera_id = w.id
     JOIN monedas m ON m.id = b.moneda_id
     WHERE w.usuario_id = $1
     ORDER BY m.id ASC`,
    [userId]
  );
  return rows;
}

// 1. Carga simulada para el Tutor (INITIAL_FUNDING)
export async function fundTutorBalance(
  tutorId: number,
  codigoMoneda: string,
  monto: number,
  descripcion?: string,
  idempotencyKey?: string
) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Verificar idempotencia si vino clave
    if (idempotencyKey) {
      const prev = await client.query(
        `SELECT * FROM transacciones WHERE iniciado_por = $1 AND clave_idempotencia = $2`,
        [tutorId, idempotencyKey]//crypto.randomUUID()
      );
      if (prev.rows.length > 0) {
        await client.query("COMMIT");
        return { transaction: prev.rows[0], repeated: true };
      }
    }

    // Buscar y bloquear el balance del tutor
    const balRes = await client.query(
      `SELECT b.id, b.monto
       FROM billeteras w
       JOIN balances b ON b.billetera_id = w.id
       JOIN monedas m ON m.id = b.moneda_id
       WHERE w.usuario_id = $1 AND m.codigo = $2
       FOR UPDATE OF b`,
      [tutorId, codigoMoneda]
    );

    if (balRes.rows.length === 0) {
      throw { status: 404, msg: `Balance en ${codigoMoneda} no encontrado para este tutor` };
    }

    const balance = balRes.rows[0];

    // Registrar transacción
    const txRes = await client.query(
      `INSERT INTO transacciones (iniciado_por, tipo, estado, descripcion, clave_idempotencia)
       VALUES ($1, 'INITIAL_FUNDING', 'COMPLETED', $2, $3)
       RETURNING *`,
      [tutorId, descripcion || `Carga simulada en ${codigoMoneda}`, idempotencyKey || null]
    );
    const tx = txRes.rows[0];

    // Registrar movimiento IN
    await client.query(
      `INSERT INTO movimientos (transaccion_id, balance_id, direccion, monto)
       VALUES ($1, $2, 'IN', $3)`,
      [tx.id, balance.id, monto]
    );

    // Sumar al balance
    const updRes = await client.query(
      `UPDATE balances SET monto = monto + $1 WHERE id = $2 RETURNING monto`,
      [monto, balance.id]
    );

    await client.query("COMMIT");
    return { transaction: tx, nuevo_saldo: updRes.rows[0].monto, moneda: codigoMoneda };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// 2. Envío de mesada del Tutor al Estudiante (ALLOWANCE en ARS)
export async function sendAllowanceToStudent(
  tutorId: number,
  studentId: number,
  monto: number,
  descripcion?: string,
  idempotencyKey?: string
) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Verificar idempotencia
    if (idempotencyKey) {
      const prev = await client.query(
        `SELECT * FROM transacciones WHERE iniciado_por = $1 AND clave_idempotencia = $2`,
        [tutorId, idempotencyKey]
      );
      if (prev.rows.length > 0) {
        await client.query("COMMIT");
        return { transaction: prev.rows[0], repeated: true };
      }
    }

    // Verificar que exista relación parental activa
    const relRes = await client.query(
      `SELECT id FROM relaciones_parentales
       WHERE tutor_id = $1 AND estudiante_id = $2 AND estado = 'ACTIVA'`,
      [tutorId, studentId]
    );
    if (relRes.rows.length === 0) {
      throw { status: 403, msg: "El estudiante no está vinculado a este tutor" };
    }

    // Bloquear ambos balances en ARS ordenados por ID (evita deadlocks)
    const balRes = await client.query(
      `SELECT b.id, b.monto, w.usuario_id
       FROM billeteras w
       JOIN balances b ON b.billetera_id = w.id
       JOIN monedas m ON m.id = b.moneda_id
       WHERE w.usuario_id IN ($1, $2) AND m.codigo = 'ARS'
       ORDER BY b.id ASC
       FOR UPDATE OF b`,
      [tutorId, studentId]
    );

    const tutorBal = balRes.rows.find((r) => r.usuario_id === tutorId);
    const studentBal = balRes.rows.find((r) => r.usuario_id === studentId);

    if (!tutorBal || !studentBal) {
      throw { status: 404, msg: "No se encontraron los balances en ARS" };
    }

    if (Number(tutorBal.monto) < monto) {
      throw { status: 400, msg: "Saldo insuficiente en ARS para enviar la mesada" };
    }

    // Registrar transacción
    const txRes = await client.query(
      `INSERT INTO transacciones (iniciado_por, tipo, estado, descripcion, clave_idempotencia)
       VALUES ($1, 'ALLOWANCE', 'COMPLETED', $2, $3)
       RETURNING *`,
      [tutorId, descripcion || "Envío de mesada", idempotencyKey || null]
    );
    const tx = txRes.rows[0];

    // Doble movimiento: OUT del tutor, IN al estudiante
    await client.query(
      `INSERT INTO movimientos (transaccion_id, balance_id, direccion, monto)
       VALUES
         ($1, $2, 'OUT', $4),
         ($1, $3, 'IN', $4)`,
      [tx.id, tutorBal.id, studentBal.id, monto]
    );

    // Actualizar ambos saldos
    const tutorUpd = await client.query(
      `UPDATE balances SET monto = monto - $1 WHERE id = $2 RETURNING monto`,
      [monto, tutorBal.id]
    );
    const studentUpd = await client.query(
      `UPDATE balances SET monto = monto + $1 WHERE id = $2 RETURNING monto`,
      [monto, studentBal.id]
    );

    await client.query("COMMIT");
    return {
      transaction: tx,
      saldo_tutor_ars: tutorUpd.rows[0].monto,
      saldo_estudiante_ars: studentUpd.rows[0].monto,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  
}
// 3. Compra, Venta e Intercambio de divisas (CURRENCY_BUY / CURRENCY_SELL / CURRENCY_EXCHANGE)
// export async function exchangeCurrency(
//   userId: number,
//   fromCode: string,
//   toCode: string,
//   montoOrigen: number,
//   descripcion?: string,
//   idempotencyKey?: string
// ) {
//   const from = fromCode.toUpperCase();
//   const to = toCode.toUpperCase();

//   if (from === to) {
//     throw { status: 400, msg: "La moneda de origen y destino deben ser diferentes" };
//   }

//   // Determinar el tipo exacto según el par de monedas
//   let tipoTx: "CURRENCY_BUY" | "CURRENCY_SELL" | "CURRENCY_EXCHANGE" = "CURRENCY_EXCHANGE";
//   if (from === "ARS" && (to === "USD" || to === "EUR")) {
//     tipoTx = "CURRENCY_BUY";
//   } else if ((from === "USD" || from === "EUR") && to === "ARS") {
//     tipoTx = "CURRENCY_SELL";
//   }

//   // Obtener la tasa (usa caché en PostgreSQL o llama a ExchangeRate-API)
//   const quote = await getExchangeRate(from, to);
//   const montoDestino = Number((montoOrigen * quote.rate).toFixed(2));

//   if (montoDestino <= 0) {
//     throw { status: 400, msg: "El monto convertido es demasiado pequeño" };
//   }

//   const client = await pool.connect();
//   try {
//     await client.query("BEGIN");

//     // Verificar idempotencia
//     if (idempotencyKey) {
//       const prev = await client.query(
//         `SELECT * FROM transacciones WHERE iniciado_por = $1 AND clave_idempotencia = $2`,
//         [userId, idempotencyKey]
//       );
//       if (prev.rows.length > 0) {
//         await client.query("COMMIT");
//         return { transaction: prev.rows[0], repeated: true };
//       }
//     }

//     // Bloquear ambos balances del usuario ordenados por ID (evita deadlocks)
//     const balRes = await client.query(
//       `SELECT b.id, b.monto, m.codigo
//        FROM billeteras w
//        JOIN balances b ON b.billetera_id = w.id
//        JOIN monedas m ON m.id = b.moneda_id
//        WHERE w.usuario_id = $1 AND m.codigo IN ($2, $3)
//        ORDER BY b.id ASC
//        FOR UPDATE OF b`,
//       [userId, from, to]
//     );

//     const fromBal = balRes.rows.find((r) => r.codigo === from);
//     const toBal = balRes.rows.find((r) => r.codigo === to);

//     if (!fromBal || !toBal) {
//       throw { status: 404, msg: `No se encontraron balances en ${from} o ${to} para este usuario` };
//     }

//     if (Number(fromBal.monto) < montoOrigen) {
//       throw { status: 400, msg: `Saldo insuficiente en ${from}` };
//     }

//     // Registrar transacción con los datos de la cotización aplicada
//     const txRes = await client.query(
//       `INSERT INTO transacciones (
//          iniciado_por, tipo, estado, descripcion, clave_idempotencia,
//          tasa_cambio, proveedor, fecha_cotizacion
//        )
//        VALUES ($1, $2, 'COMPLETED', $3, $4, $5, $6, $7)
//        RETURNING *`,
//       [
//         userId,
//         tipoTx,
//         descripcion || `Conversión de ${montoOrigen} ${from} a ${montoDestino} ${to}`,
//         idempotencyKey || null,
//         quote.rate,
//         quote.provider,
//         quote.timestamp,
//       ]
//     );
//     const tx = txRes.rows[0];

//     // Doble movimiento atómico: OUT de moneda origen, IN a moneda destino
//     await client.query(
//       `INSERT INTO movimientos (transaccion_id, balance_id, direccion, monto)
//        VALUES
//          ($1, $2, 'OUT', $4),
//          ($1, $3, 'IN', $5)`,
//       [tx.id, fromBal.id, toBal.id, montoOrigen, montoDestino]
//     );

//     // Actualizar ambos saldos
//     const fromUpd = await client.query(
//       `UPDATE balances SET monto = monto - $1 WHERE id = $2 RETURNING monto`,
//       [montoOrigen, fromBal.id]
//     );
//     const toUpd = await client.query(
//       `UPDATE balances SET monto = monto + $1 WHERE id = $2 RETURNING monto`,
//       [montoDestino, toBal.id]
//     );

//     await client.query("COMMIT");
//     return {
//       transaction: tx,
//       tipo: tipoTx,
//       tasa_aplicada: quote.rate,
//       proveedor: quote.provider,
//       fecha_cotizacion: quote.timestamp,
//       [`nuevo_saldo_${from.toLowerCase()}`]: fromUpd.rows[0].monto,
//       [`nuevo_saldo_${to.toLowerCase()}`]: toUpd.rows[0].monto,
//     };
//   } catch (error) {
//     await client.query("ROLLBACK");
//     throw error;
//   } finally {
//     client.release();
//   }
// }
// 3. Compra, Venta e Intercambio de divisas (CURRENCY_BUY / CURRENCY_SELL / CURRENCY_EXCHANGE)
export async function exchangeCurrency(
  userId: number,
  fromCode: string,
  toCode: string,
  montoOrigen: number,
  descripcion?: string,
  idempotencyKey?: string
) {
  const from = fromCode.toUpperCase();
  const to = toCode.toUpperCase();

  if (from === to) {
    throw { status: 400, msg: "La moneda de origen y destino deben ser diferentes" };
  }

  // Determinar el tipo exacto según el par de monedas
  let tipoTx: "CURRENCY_BUY" | "CURRENCY_SELL" | "CURRENCY_EXCHANGE" = "CURRENCY_EXCHANGE";
  if (from === "ARS" && (to === "USD" || to === "EUR")) {
    tipoTx = "CURRENCY_BUY";
  } else if ((from === "USD" || from === "EUR") && to === "ARS") {
    tipoTx = "CURRENCY_SELL";
  }

  // Obtener la tasa (usa caché en PostgreSQL o llama a ExchangeRate-API)
  const quote = await getExchangeRate(from, to);
  const montoDestino = Number((montoOrigen * quote.rate).toFixed(2));

  if (montoDestino <= 0) {
    throw { status: 400, msg: "El monto convertido es demasiado pequeño" };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Verificar idempotencia
    if (idempotencyKey) {
      const prev = await client.query(
        `SELECT * FROM transacciones WHERE iniciado_por = $1 AND clave_idempotencia = $2`,
        [userId, idempotencyKey]
      );
      if (prev.rows.length > 0) {
        await client.query("COMMIT");
        return { transaction: prev.rows[0], repeated: true };
      }
    }

    // Bloquear ambos balances del usuario ordenados por ID (evita deadlocks)
    const balRes = await client.query(
      `SELECT b.id, b.monto, m.codigo
       FROM billeteras w
       JOIN balances b ON b.billetera_id = w.id
       JOIN monedas m ON m.id = b.moneda_id
       WHERE w.usuario_id = $1 AND m.codigo IN ($2, $3)
       ORDER BY b.id ASC
       FOR UPDATE OF b`,
      [userId, from, to]
    );

    const fromBal = balRes.rows.find((r) => r.codigo === from);
    const toBal = balRes.rows.find((r) => r.codigo === to);

    if (!fromBal || !toBal) {
      throw { status: 404, msg: `No se encontraron balances en ${from} o ${to} para este usuario` };
    }

    if (Number(fromBal.monto) < montoOrigen) {
      throw { status: 400, msg: `Saldo insuficiente en ${from}` };
    }

    // Registrar transacción con los datos de la cotización aplicada
    const txRes = await client.query(
      `INSERT INTO transacciones (
         iniciado_por, tipo, estado, descripcion, clave_idempotencia,
         tasa_cambio, proveedor, fecha_cotizacion
       )
       VALUES ($1, $2, 'COMPLETED', $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        userId,
        tipoTx,
        descripcion || `Conversión de ${montoOrigen} ${from} a ${montoDestino} ${to}`,
        idempotencyKey || null,
        quote.rate,
        quote.provider,
        quote.timestamp,
      ]
    );
    const tx = txRes.rows[0];

    // Doble movimiento atómico: OUT de moneda origen, IN a moneda destino
    await client.query(
      `INSERT INTO movimientos (transaccion_id, balance_id, direccion, monto)
       VALUES
         ($1, $2, 'OUT', $4),
         ($1, $3, 'IN', $5)`,
      [tx.id, fromBal.id, toBal.id, montoOrigen, montoDestino]
    );

    // Actualizar ambos saldos
    const fromUpd = await client.query(
      `UPDATE balances SET monto = monto - $1 WHERE id = $2 RETURNING monto`,
      [montoOrigen, fromBal.id]
    );
    const toUpd = await client.query(
      `UPDATE balances SET monto = monto + $1 WHERE id = $2 RETURNING monto`,
      [montoDestino, toBal.id]
    );

    await client.query("COMMIT");
    return {
      transaction: tx,
      tipo: tipoTx,
      tasa_aplicada: quote.rate,
      proveedor: quote.provider,
      fecha_cotizacion: quote.timestamp,
      [`nuevo_saldo_${from.toLowerCase()}`]: fromUpd.rows[0].monto,
      [`nuevo_saldo_${to.toLowerCase()}`]: toUpd.rows[0].monto,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}