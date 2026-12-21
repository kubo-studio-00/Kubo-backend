//src/services/auth.service.ts
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { pool } from "../config/dbConnect";
import { JWT_SECRET } from "../config/constsConfig";

export async function registerTutor({ nombre, apellido, email, password }: any) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const hashedPassword = await bcrypt.hash(password, 10);

    const userRes = await client.query(
      `INSERT INTO usuarios (nombre, apellido, correo, contrasena_hash, rol)
       VALUES ($1, $2, $3, $4, 'TUTOR')
       RETURNING id, nombre, apellido, correo, rol, fecha_creacion`,
      [nombre, apellido, email, hashedPassword]
    );
    const user = userRes.rows[0];

    const walletRes = await client.query(
      `INSERT INTO billeteras (usuario_id) VALUES ($1) RETURNING id`,
      [user.id]
    );
    const walletId = walletRes.rows[0].id;

    // Inicializar ARS, USD y EUR en 0
    await client.query(
      `INSERT INTO balances (billetera_id, moneda_id, monto)
       SELECT $1, id, 0.00 FROM monedas WHERE codigo IN ('ARS', 'USD', 'EUR')`,
      [walletId]
    );

    await client.query("COMMIT");

    const token = jwt.sign(
      { id: user.id, email: user.correo, role: user.rol },
      JWT_SECRET,
      { expiresIn: "24h" }
    );

    return { user, token };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function loginUser({ email, password }: any) {
  const res = await pool.query(
    `SELECT id, nombre, apellido, correo, contrasena_hash, rol FROM usuarios WHERE correo = $1`,
    [email]
  );
  const user = res.rows[0];
  if (!user) return null;

  const isMatch = await bcrypt.compare(password, user.contrasena_hash);
  if (!isMatch) return null;

  const token = jwt.sign(
    { id: user.id, email: user.correo, role: user.rol },
    JWT_SECRET,
    { expiresIn: "24h" }
  );

  const { contrasena_hash, ...safeUser } = user;
  return { user: safeUser, token };
}