//src/services/tutor.service.ts
import bcrypt from "bcrypt";
import { pool } from "../config/dbConnect";

export async function createStudentByTutor(guardianId: number, data: any) {
  const {
    nombre,
    apellido,
    email,
    password,
    parentesco,
    daily_limit,
    weekly_limit,
    approval_threshold,
    max_tx_amount,
  } = data;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const hashedPassword = await bcrypt.hash(password, 10);

    // 1. Crear usuario Estudiante
    const userRes = await client.query(
      `INSERT INTO usuarios (nombre, apellido, correo, contrasena_hash, rol)
       VALUES ($1, $2, $3, $4, 'ESTUDIANTE')
       RETURNING id, nombre, apellido, correo, rol, fecha_creacion`,
      [nombre, apellido, email, hashedPassword]
    );
    const student = userRes.rows[0];

    // 2. Crear billetera del estudiante
    const walletRes = await client.query(
      `INSERT INTO billeteras (usuario_id) VALUES ($1) RETURNING id`,
      [student.id]
    );
    const walletId = walletRes.rows[0].id;

    // 3. Crear ÚNICAMENTE balance en ARS para el menor
    await client.query(
      `INSERT INTO balances (billetera_id, moneda_id, monto)
       SELECT $1, id, 0.00 FROM monedas WHERE codigo = 'ARS'`,
      [walletId]
    );

    // 4. Crear relación parental con parentesco
    const relRes = await client.query(
      `INSERT INTO relaciones_parentales (tutor_id, estudiante_id, parentesco)
       VALUES ($1, $2, $3) RETURNING id`,
      [guardianId, student.id, parentesco]
    );
    const relationshipId = relRes.rows[0].id;

    // 5. Configurar límites y umbral en el mismo paso
    await client.query(
      `INSERT INTO controles_parentales
       (relacion_id, limite_diario, limite_semanal, umbral_aprobacion, monto_max_transaccion)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        relationshipId,
        daily_limit ?? 0,
        weekly_limit ?? 0,
        approval_threshold ?? 0,
        max_tx_amount ?? 0,
      ]
    );

    await client.query("COMMIT");
    return student;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function getStudentsByTutor(guardianId: number) {
  const { rows } = await pool.query(
    `SELECT u.id, u.nombre, u.apellido, u.correo, rp.parentesco,
            cp.limite_diario, cp.limite_semanal, cp.umbral_aprobacion, cp.monto_max_transaccion,
            b.monto AS saldo_ars
     FROM relaciones_parentales rp
     JOIN usuarios u ON u.id = rp.estudiante_id
     JOIN controles_parentales cp ON cp.relacion_id = rp.id
     JOIN billeteras w ON w.usuario_id = u.id
     JOIN balances b ON b.billetera_id = w.id
     JOIN monedas m ON m.id = b.moneda_id AND m.codigo = 'ARS'
     WHERE rp.tutor_id = $1`,
    [guardianId]
  );
  return rows;
}


export async function updateStudentControls(
  guardianId: number,
  studentId: number,
  data: {
    daily_limit?: number;
    weekly_limit?: number;
    approval_threshold?: number;
    max_tx_amount?: number;
  }
) {
  const { daily_limit, weekly_limit, approval_threshold, max_tx_amount } = data;

  const { rows } = await pool.query(
    `UPDATE controles_parentales cp
     SET
       limite_diario = COALESCE($1, cp.limite_diario),
       limite_semanal = COALESCE($2, cp.limite_semanal),
       umbral_aprobacion = COALESCE($3, cp.umbral_aprobacion),
       monto_max_transaccion = COALESCE($4, cp.monto_max_transaccion),
       fecha_actualizacion = CURRENT_TIMESTAMP
     FROM relaciones_parentales rp
     WHERE cp.relacion_id = rp.id
       AND rp.tutor_id = $5
       AND rp.estudiante_id = $6
     RETURNING cp.*`,
    [
      daily_limit ?? null,
      weekly_limit ?? null,
      approval_threshold ?? null,
      max_tx_amount ?? null,
      guardianId,
      studentId,
    ]
  );

  return rows[0] || null;
}