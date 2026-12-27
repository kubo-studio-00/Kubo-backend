//src/routes/transaccionesRoutes.ts
import { Router, Request, Response } from "express";
import {
  crearTransferenciaSimulada,
  obtenerMiHistorial,
} from "../services/transferService";

const router = Router();

/**
 * @openapi
 * /transacciones/mias:
 *   get:
 *     summary: Obtener el historial personal de transacciones
 *     tags: [Transacciones]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Historial personal obtenido correctamente
 *       401:
 *         description: Token JWT faltante o inválido
 *       500:
 *         description: Error interno del servidor
 */
router.get("/mias", async (req: Request, res: Response) => {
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
 * /transacciones/transferir:
 *   post:
 *     summary: Realizar una transferencia simulada
 *     tags: [Transacciones]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [monedaCodigo, monto, destinatario]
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
 *       400:
 *         description: Campos faltantes, saldo insuficiente o límite excedido
 *       401:
 *         description: Token JWT faltante o inválido
 */
router.post("/transferir", async (req: Request, res: Response) => {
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
      rol: user.role,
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