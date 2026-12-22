//src/routes/transaccionesRoutes.ts
import { Router, Request, Response } from "express";
import {
  crearTransferenciaSimulada,
  obtenerMiHistorial,
} from "../services/transferService";

const router = Router();

/**
 * @openapi
 * /api/transacciones/mias:
 *   get:
 *     summary: Obtener el historial personal de transacciones
 *     description: >
 *       Retorna únicamente las transacciones iniciadas por el usuario autenticado
 *       (ni el tutor ve las del estudiante ni viceversa).
 *     tags:
 *       - Transacciones
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Historial personal obtenido correctamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: integer
 *                         example: 12
 *                       tipo:
 *                         type: string
 *                         example: "SIMULATED_PURCHASE"
 *                       estado:
 *                         type: string
 *                         example: "COMPLETED"
 *                       descripcion:
 *                         type: string
 *                         example: "Transferencia a: libreria.escolar"
 *                       fecha_creacion:
 *                         type: string
 *                         format: date-time
 *                         example: "2026-12-22T20:30:00.000Z"
 *                       direccion:
 *                         type: string
 *                         enum: [IN, OUT]
 *                         example: "OUT"
 *                       monto:
 *                         type: number
 *                         example: 2500
 *                       moneda_codigo:
 *                         type: string
 *                         example: "ARS"
 *                       moneda_simbolo:
 *                         type: string
 *                         example: "$"
 *       401:
 *         description: No autorizado (falta el token JWT o es inválido)
 *       500:
 *         description: Error interno del servidor al consultar el historial
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: "Error al obtener el historial"
 */
router.get("/transacciones/mias", async (req: Request, res: Response) => {
  try {
    const usuarioId = (req as any).user.id;
    const historial = await obtenerMiHistorial(usuarioId);
    res.json({ ok: true, data: historial });
  } catch (error: any) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

/**
 * @openapi
 * /api/transacciones/transferir:
 *   post:
 *     summary: Realizar una transferencia simulada
 *     description: >
 *       Ejecuta una transferencia simulada descontando el saldo del usuario autenticado
 *       en la moneda indicada. Si el usuario tiene rol ESTUDIANTE, valida automáticamente
 *       el límite máximo por transacción definido en controles_parentales.
 *     tags:
 *       - Transacciones
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - monedaCodigo
 *               - monto
 *               - destinatario
 *             properties:
 *               monedaCodigo:
 *                 type: string
 *                 enum: [ARS, USD, EUR]
 *                 example: "ARS"
 *               monto:
 *                 type: number
 *                 example: 2500
 *               destinatario:
 *                 type: string
 *                 example: "libreria.escolar.mp"
 *               descripcion:
 *                 type: string
 *                 example: "Compra de útiles"
 *     responses:
 *       201:
 *         description: Transferencia simulada registrada con éxito
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                       example: 15
 *                     tipo:
 *                       type: string
 *                       example: "SIMULATED_PURCHASE"
 *                     estado:
 *                       type: string
 *                       example: "COMPLETED"
 *                     descripcion:
 *                       type: string
 *                       example: "A: libreria.escolar.mp - Compra de útiles"
 *                     fecha_creacion:
 *                       type: string
 *                       format: date-time
 *                     moneda:
 *                       type: string
 *                       example: "ARS"
 *                     simbolo:
 *                       type: string
 *                       example: "$"
 *                     monto:
 *                       type: number
 *                       example: 2500
 *                     destinatario:
 *                       type: string
 *                       example: "libreria.escolar.mp"
 *       400:
 *         description: Faltan campos obligatorios, saldo insuficiente o límite excedido
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: "El monto ($10000) supera tu límite máximo por operación ($5000)."
 *       401:
 *         description: No autorizado (falta el token JWT o es inválido)
 */
router.post("/transacciones/transferir", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user; // { id, rol, correo }
    const { monedaCodigo, monto, destinatario, descripcion } = req.body;

    if (!monedaCodigo || !monto || !destinatario) {
      return res.status(400).json({
        ok: false,
        error: "Faltan campos obligatorios (monedaCodigo, monto, destinatario).",
      });
    }

    const resultado = await crearTransferenciaSimulada({
      usuarioId: user.id,
      rol: user.rol,
      monedaCodigo,
      monto: Number(monto),
      destinatario,
      descripcion,
    });

    // Opcional: Acá tu frontend o este backend llama a la Vercel Function de AWS SES
    // enviando { correo: user.correo, ...resultado }

    res.status(201).json({ ok: true, data: resultado });
  } catch (error: any) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

export default router;