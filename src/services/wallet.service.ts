//src/services/wallet.service.ts
import { pool } from "../config/dbConnect";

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