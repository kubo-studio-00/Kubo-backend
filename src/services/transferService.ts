//src/services/transferService.ts
import { pool } from "../config/dbConnect";

export interface CrearTransferenciaInput {
  usuarioId: number;
  rol: "TUTOR" | "ESTUDIANTE";
  monedaCodigo: string; // ej: 'ARS', 'USD', 'EUR'
  monto: number;
  destinatario: string;
  descripcion?: string;
}

export const crearTransferenciaSimulada = async (input: CrearTransferenciaInput) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    if (input.monto <= 0) {
      throw new Error("El monto debe ser mayor a 0.");
    }

    // 1. Si es ESTUDIANTE, validar su límite máximo por transacción en controles_parentales
    if (input.rol === "ESTUDIANTE") {
      const limitRes = await client.query(
        `
        SELECT cp.monto_max_transaccion
        FROM controles_parentales cp
        INNER JOIN relaciones_parentales rp ON rp.id = cp.relacion_id
        WHERE rp.estudiante_id = $1 AND rp.estado = 'ACTIVA'
        `,
        [input.usuarioId]
      );

      if (limitRes.rows.length > 0) {
        const limiteMax = Number(limitRes.rows[0].monto_max_transaccion);
        if (limiteMax > 0 && input.monto > limiteMax) {
          throw new Error(
            `El monto ($${input.monto}) supera tu límite máximo por operación ($${limiteMax}).`
          );
        }
      }
    }

    // 2. Obtener el balance del usuario para esa moneda (bloqueando la fila para evitar condiciones de carrera)
    const balanceRes = await client.query(
      `
      SELECT b.id AS balance_id, b.monto AS saldo_actual, m.simbolo
      FROM balances b
      INNER JOIN billeteras bi ON bi.id = b.billetera_id
      INNER JOIN monedas m ON m.id = b.moneda_id
      WHERE bi.usuario_id = $1 AND m.codigo = $2
      FOR UPDATE
      `,
      [input.usuarioId, input.monedaCodigo.toUpperCase()]
    );

    if (balanceRes.rows.length === 0) {
      throw new Error(`No tenés un balance creado en ${input.monedaCodigo}.`);
    }

    const { balance_id, saldo_actual, simbolo } = balanceRes.rows[0];
    if (Number(saldo_actual) < input.monto) {
      throw new Error(`Saldo insuficiente. Disponible: ${simbolo}${saldo_actual}.`);
    }

    // 3. Descontar del balance del usuario
    await client.query(
      `UPDATE balances SET monto = monto - $1 WHERE id = $2`,
      [input.monto, balance_id]
    );

    // 4. Registrar la cabecera en 'transacciones'
    const descripcionFinal = input.descripcion
      ? `A: ${input.destinatario} - ${input.descripcion}`
      : `Transferencia a: ${input.destinatario}`;

    const txRes = await client.query(
      `
      INSERT INTO transacciones (iniciado_por, tipo, estado, descripcion)
      VALUES ($1, 'SIMULATED_PURCHASE', 'COMPLETED', $2)
      RETURNING id, tipo, estado, descripcion, fecha_creacion
      `,
      [input.usuarioId, descripcionFinal]
    );
    const transaccion = txRes.rows[0];

    // 5. Registrar el movimiento de salida ('OUT')
    await client.query(
      `
      INSERT INTO movimientos (transaccion_id, balance_id, direccion, monto)
      VALUES ($1, $2, 'OUT', $3)
      `,
      [transaccion.id, balance_id, input.monto]
    );

    await client.query("COMMIT");

    return {
      ...transaccion,
      moneda: input.monedaCodigo.toUpperCase(),
      simbolo,
      monto: input.monto,
      destinatario: input.destinatario,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

/**
 * Obtiene ÚNICAMENTE el historial de transacciones del usuario autenticado.
 * (Ni el tutor ve las del estudiante ni viceversa en este endpoint).
 */
export const obtenerMiHistorial = async (usuarioId: number) => {
  const res = await pool.query(
    `
    SELECT
      t.id,
      t.tipo,
      t.estado,
      t.descripcion,
      t.fecha_creacion,
      m.direccion,
      m.monto,
      mo.codigo AS moneda_codigo,
      mo.simbolo AS moneda_simbolo
    FROM transacciones t
    INNER JOIN movimientos m ON m.transaccion_id = t.id
    INNER JOIN balances b ON b.id = m.balance_id
    INNER JOIN monedas mo ON mo.id = b.moneda_id
    WHERE t.iniciado_por = $1
    ORDER BY t.fecha_creacion DESC
    `,
    [usuarioId]
  );

  return res.rows;
};