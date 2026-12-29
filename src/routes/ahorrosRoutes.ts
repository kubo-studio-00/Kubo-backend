import { Router } from "express";
import { crear, listar, depositar, retirar, actualizar } from "../controllers/ahorros.controller";

const router = Router();

/**
 * @openapi
 * /ahorros:
 *   post:
 *     summary: Crear una caja de ahorro (ARS para Estudiante; ARS/USD/EUR para Tutor)
 *     tags: [Ahorros]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nombre]
 *             properties:
 *               nombre:
 *                 type: string
 *                 example: Auriculares
 *               moneda:
 *                 type: string
 *                 enum: [ARS, USD, EUR]
 *                 example: ARS
 *               monto_objetivo:
 *                 type: number
 *                 example: 25000
 *     responses:
 *       201:
 *         description: Caja de ahorro creada
 *       403:
 *         description: Estudiante intentando usar USD o EUR
 */
router.post("/", crear);

/**
 * @openapi
 * /ahorros:
 *   get:
 *     summary: Listar cajas de ahorro propias (actualiza rendimientos simulados)
 *     tags: [Ahorros]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Lista de cajas de ahorro
 */
router.get("/", listar);

/**
 * @openapi
 * /ahorros/{id}/depositar:
 *   post:
 *     summary: Pasar dinero del balance disponible a la caja de ahorro
 *     tags: [Ahorros]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [monto]
 *             properties:
 *               monto:
 *                 type: number
 *                 example: 5000
 *     responses:
 *       200:
 *         description: Depósito realizado
 */
router.post("/:id/depositar", depositar);

/**
 * @openapi
 * /ahorros/{id}/retirar:
 *   post:
 *     summary: Retirar dinero de la caja de ahorro al balance disponible
 *     tags: [Ahorros]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [monto]
 *             properties:
 *               monto:
 *                 type: number
 *                 example: 2000
 *     responses:
 *       200:
 *         description: Retiro realizado
 */
router.post("/:id/retirar", retirar);

/**
 * @openapi
 * /ahorros/{id}:
 *   patch:
 *     summary: Editar nombre, monto objetivo o archivar una caja de ahorro
 *     tags: [Ahorros]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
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
 *               nombre:
 *                 type: string
 *                 example: Auriculares Gamer
 *               monto_objetivo:
 *                 type: number
 *                 example: 30000
 *               estado:
 *                 type: string
 *                 enum: [ACTIVA, ARCHIVADA]
 *                 example: ARCHIVADA
 *     responses:
 *       200:
 *         description: Caja de ahorro actualizada
 *       404:
 *         description: Caja no encontrada
 */
router.patch("/:id", actualizar);

export default router;