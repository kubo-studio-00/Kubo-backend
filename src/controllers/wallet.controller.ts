//src/controllers/wallet.controller
// import { Response } from "express";
// import { AuthRequest } from "../middlewares/auth.middleware";
// import * as walletService from "../services/wallet.service";

// export const getMyBalances = async (req: AuthRequest, res: Response) => {
//   try {
//     const balances = await walletService.getBalancesByUserId(req.user!.id);
//     return res.status(200).json({ data: balances });
//   } catch {
//     return res.status(500).json({ msg: "Error al obtener los saldos" });
//   }
// };
import { Response } from "express";
import { AuthRequest } from "../middlewares/auth.middleware";
import * as walletService from "../services/wallet.service";

export const getMyBalances = async (req: AuthRequest, res: Response) => {
  try {
    const balances = await walletService.getBalancesByUserId(req.user!.id);
    return res.status(200).json({ data: balances });
  } catch {
    return res.status(500).json({ msg: "Error al obtener los saldos" });
  }
};

export const fundBalance = async (req: AuthRequest, res: Response) => {
  try {
    const { moneda = "ARS", monto, descripcion, idempotency_key } = req.body;
    const result = await walletService.fundTutorBalance(
      req.user!.id,
      String(moneda).toUpperCase(),
      Number(monto),
      descripcion,
      idempotency_key
    );
    return res.status(201).json({ msg: "Saldo cargado con éxito", data: result });
  } catch (error: any) {
    if (error.status) return res.status(error.status).json({ msg: error.msg });
    return res.status(500).json({ msg: "Error al cargar saldo simulado" });
  }
};

export const sendAllowance = async (req: AuthRequest, res: Response) => {
  try {
    const { student_id, monto, descripcion, idempotency_key } = req.body;
    const result = await walletService.sendAllowanceToStudent(
      req.user!.id,
      Number(student_id),
      Number(monto),
      descripcion,
      idempotency_key
    );
    return res.status(201).json({ msg: "Mesada enviada con éxito", data: result });
  } catch (error: any) {
    if (error.status) return res.status(error.status).json({ msg: error.msg });
    return res.status(500).json({ msg: "Error al enviar mesada" });
  }
};