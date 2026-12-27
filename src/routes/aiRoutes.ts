// src/routes/aiRoutes.ts
import { Router, Request, Response } from "express";
import { responderChatFinanciero } from "../services/aiService";

const router = Router();

/**
 * @openapi
 * /ai/chat:
 *   post:
 *     summary: Asistente de educación financiera con IA (Kubo IA)
 *     description: >
 *       Envía una consulta a Gemini (gemini-2.5-flash) en modo solo lectura.
 *       El backend inyecta automáticamente los saldos, últimos movimientos y
 *       controles parentales (si es estudiante) del usuario autenticado.
 *     tags:
 *       - Inteligencia Artificial
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - mensaje
 *             properties:
 *               mensaje:
 *                 type: string
 *                 maxLength: 500
 *                 example: "¿Cuánto saldo tengo disponible y cuál es mi límite por transacción?"
 *     responses:
 *       200:
 *         description: Respuesta generada correctamente por Kubo IA
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 respuesta:
 *                   type: string
 *                   example: "Actualmente tenés $15.000 ARS disponibles y tu límite máximo por operación es de $5.000."
 *       400:
 *         description: Mensaje vacío, inválido o demasiado largo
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
 *                   example: "Debes enviar un campo 'mensaje' de tipo texto."
 *       401:
 *         description: No autorizado (falta el token JWT o es inválido)
 */
router.post("/chat", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user; // { id, email, role }
    const { mensaje } = req.body || {};

    if (!mensaje || typeof mensaje !== "string") {
      return res.status(400).json({
        ok: false,
        error: "Debes enviar un campo 'mensaje' de tipo texto.",
      });
    }

    const respuesta = await responderChatFinanciero({
      usuarioId: user.id,
      rol: user.role, // <-- antes decía user.rol
      mensaje,
    });

    return res.status(200).json({ ok: true, respuesta });
  } catch (error: any) {
    console.error("Error en POST /ai/chat:", error);
    return res.status(400).json({
      ok: false,
      error: error?.message || "No se pudo procesar la consulta.",
    });
  }
});

// router.post("/chat", async (req: Request, res: Response) => {
//   try {
//     const user = (req as any).user; // { id, rol, correo }
//     const { mensaje } = req.body || {};

//     if (!mensaje || typeof mensaje !== "string") {
//       return res.status(400).json({
//         ok: false,
//         error: "Debes enviar un campo 'mensaje' de tipo texto.",
//       });
//     }

//     const respuesta = await responderChatFinanciero({
//       usuarioId: user.id,
//       rol: user.rol,
//       mensaje,
//     });

//     return res.status(200).json({
//       ok: true,
//       respuesta,
//     });
//   } catch (error: any) {
//     console.error("Error en POST /ai/chat:", error);
//     return res.status(400).json({
//       ok: false,
//       error: error?.message || "No se pudo procesar la consulta.",
//     });
//   }
// });

export default router;