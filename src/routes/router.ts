//src/routes/router.ts
import { Router } from "express";
import { register, login } from "../controllers/auth.controller";
import { createStudent, listStudents } from "../controllers/tutor.controller";
import { requireAuth, requireRole } from "../middlewares/auth.middleware";
import {
  validateRegisterTutor,
  validateLogin,
  validateCreateStudent,
} from "../middlewares/validation.middleware";
import { getMyBalances } from "../controllers/wallet.controller";
import { updateControls } from "../controllers/tutor.controller";
import { validateUpdateControls } from "../middlewares/validation.middleware";
export const router = Router();
import { fundBalance, sendAllowance, getRate, exchange } from "../controllers/wallet.controller";
import { validateFundBalance, validateSendAllowance,validateExchange} from "../middlewares/validation.middleware";

/**
 * @openapi
 * /health:
 *   get:
 *     summary: Verificar estado del servidor
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Servicio operativo
 */
router.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
});

/**
 * @openapi
 * /auth/register:
 *   post:
 *     summary: Registrar un nuevo Tutor (crea billetera y balances ARS, USD, EUR en 0)
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nombre, apellido, email, password]
 *             properties:
 *               nombre:
 *                 type: string
 *                 example: Valentina
 *               apellido:
 *                 type: string
 *                 example: López
 *               email:
 *                 type: string
 *                 format: email
 *                 example: valentina@kubo.com
 *               password:
 *                 type: string
 *                 example: Password123!
 *     responses:
 *       201:
 *         description: Tutor registrado con éxito
 *       400:
 *         description: Datos inválidos o correo ya registrado
 */
router.post("/auth/register", validateRegisterTutor, register);

/**
 * @openapi
 * /auth/login:
 *   post:
 *     summary: Iniciar sesión y obtener token JWT
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: valentina@kubo.com
 *               password:
 *                 type: string
 *                 example: Password123!
 *     responses:
 *       200:
 *         description: Login exitoso
 *       401:
 *         description: Credenciales inválidas
 */
router.post("/auth/login", validateLogin, login);

/**
 * @openapi
 * /tutor/students:
 *   post:
 *     summary: Crear cuenta de Estudiante (solo ARS) y configurar controles parentales
 *     tags: [Tutor]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nombre, apellido, email, password, parentesco]
 *             properties:
 *               nombre:
 *                 type: string
 *                 example: Mateo
 *               apellido:
 *                 type: string
 *                 example: López
 *               email:
 *                 type: string
 *                 format: email
 *                 example: mateo@kubo.com
 *               password:
 *                 type: string
 *                 example: Password123!
 *               parentesco:
 *                 type: string
 *                 example: Madre
 *               daily_limit:
 *                 type: number
 *                 example: 5000
 *               weekly_limit:
 *                 type: number
 *                 example: 20000
 *               approval_threshold:
 *                 type: number
 *                 example: 3000
 *               max_tx_amount:
 *                 type: number
 *                 example: 4000
 *     responses:
 *       201:
 *         description: Estudiante creado y vinculado
 *       401:
 *         description: Token no proporcionado o inválido
 *       403:
 *         description: Solo un Tutor puede realizar esta acción
 */
router.post(
  "/tutor/students",
  requireAuth,
  requireRole("TUTOR"),
  validateCreateStudent,
  createStudent
);

/**
 * @openapi
 * /tutor/students:
 *   get:
 *     summary: Listar los estudiantes vinculados al Tutor autenticado
 *     tags: [Tutor]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Lista de estudiantes con sus controles parentales y saldo ARS
 *       401:
 *         description: Token no proporcionado o inválido
 */
router.get("/tutor/students", requireAuth, requireRole("TUTOR"), listStudents);



/**
 * @openapi
 * /wallet/balances:
 *   get:
 *     summary: Obtener los saldos propios desglosados por divisa
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Saldos del usuario autenticado
 *       401:
 *         description: Token no proporcionado o inválido
 */
router.get("/wallet/balances", requireAuth, getMyBalances);

/**
 * @openapi
 * /tutor/students/{studentId}/controls:
 *   put:
 *     summary: Actualizar los límites y controles parentales de un estudiante vinculado
 *     tags: [Tutor]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: studentId
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               daily_limit:
 *                 type: number
 *                 example: 7000
 *               weekly_limit:
 *                 type: number
 *                 example: 25000
 *               approval_threshold:
 *                 type: number
 *                 example: 4000
 *               max_tx_amount:
 *                 type: number
 *                 example: 5000
 *     responses:
 *       200:
 *         description: Controles parentales actualizados
 *       404:
 *         description: Estudiante no encontrado o no vinculado al tutor
 */
router.put(
  "/tutor/students/:studentId/controls",
  requireAuth,
  requireRole("TUTOR"),
  validateUpdateControls,
  updateControls
);
/**
 * @openapi
 * /wallet/fund:
 *   post:
 *     summary: Cargar saldo simulado en la billetera del Tutor (INITIAL_FUNDING)
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [monto]
 *             properties:
 *               moneda:
 *                 type: string
 *                 enum: [ARS, USD, EUR]
 *                 example: ARS
 *               monto:
 *                 type: number
 *                 example: 100000
 *               descripcion:
 *                 type: string
 *                 example: Carga inicial de fondos
 *               idempotency_key:
 *                 type: string
 *                 example: fund-001
 *     responses:
 *       201:
 *         description: Saldo cargado con éxito
 *       403:
 *         description: Solo un Tutor puede cargar saldo simulado
 */
router.post(
  "/wallet/fund",
  requireAuth,
  requireRole("TUTOR"),
  validateFundBalance,
  fundBalance
);

/**
 * @openapi
 * /tutor/allowance:
 *   post:
 *     summary: Enviar mesada en ARS desde el Tutor hacia un Estudiante vinculado (ALLOWANCE)
 *     tags: [Tutor]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [student_id, monto]
 *             properties:
 *               student_id:
 *                 type: integer
 *                 example: 2
 *               monto:
 *                 type: number
 *                 example: 15000
 *               descripcion:
 *                 type: string
 *                 example: Mesada semanal
 *               idempotency_key:
 *                 type: string
 *                 example: allow-001
 *     responses:
 *       201:
 *         description: Mesada enviada con éxito
 *       400:
 *         description: Saldo insuficiente
 *       403:
 *         description: Estudiante no vinculado al tutor
 */
router.post(
  "/tutor/allowance",
  requireAuth,
  requireRole("TUTOR"),
  validateSendAllowance,
  sendAllowance
);
/**
 * @openapi
 * /exchange/rate:
 *   get:
 *     summary: Consultar la tasa de cambio entre dos divisas (con caché en PostgreSQL y fallback)
 *     tags: [Exchange]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: from
 *         required: true
 *         schema:
 *           type: string
 *           enum: [ARS, USD, EUR]
 *           example: USD
 *       - in: query
 *         name: to
 *         required: true
 *         schema:
 *           type: string
 *           enum: [ARS, USD, EUR]
 *           example: ARS
 *     responses:
 *       200:
 *         description: Cotización obtenida
 *       503:
 *         description: API externa caída y sin caché disponible
 */
router.get("/exchange/rate", requireAuth, getRate);

/**
 * @openapi
 * /wallet/exchange:
 *   post:
 *     summary: Comprar, vender o intercambiar divisas (CURRENCY_BUY / CURRENCY_SELL / CURRENCY_EXCHANGE)
 *     tags: [Exchange]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [moneda_origen, moneda_destino, monto]
 *             properties:
 *               moneda_origen:
 *                 type: string
 *                 enum: [ARS, USD, EUR]
 *                 example: ARS
 *               moneda_destino:
 *                 type: string
 *                 enum: [ARS, USD, EUR]
 *                 example: USD
 *               monto:
 *                 type: number
 *                 example: 50000
 *               descripcion:
 *                 type: string
 *                 example: Compra de dólares
 *               idempotency_key:
 *                 type: string
 *                 example: exch-001
 *     responses:
 *       201:
 *         description: Operación de divisas realizada con éxito
 *       400:
 *         description: Saldo insuficiente o monedas inválidas
 *       403:
 *         description: Solo un Tutor puede operar en múltiples divisas
 */
router.post(
  "/wallet/exchange",
  requireAuth,
  requireRole("TUTOR"),
  validateExchange,
  exchange
);
/**
 * @openapi
 * /tutor/students/{studentId}/controls:
 *   patch:
 *     summary: Actualizar parcialmente los límites y restricciones de un estudiante vinculado
 *     tags: [Tutor]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: studentId
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               daily_limit:
 *                 type: number
 *                 example: 7000
 *               weekly_limit:
 *                 type: number
 *                 example: 25000
 *               approval_threshold:
 *                 type: number
 *                 example: 4000
 *               max_tx_amount:
 *                 type: number
 *                 example: 5000
 *     responses:
 *       200:
 *         description: Controles parentales actualizados
 *       404:
 *         description: Estudiante no encontrado o no vinculado al tutor
 */
router.patch(
  "/tutor/students/:studentId/controls",
  requireAuth,
  requireRole("TUTOR"),
  validateUpdateControls,
  updateControls
);