//src/controllers/wallet.controller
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