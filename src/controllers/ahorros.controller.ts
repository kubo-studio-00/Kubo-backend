import { Response } from "express";
import { AuthRequest } from "../middlewares/auth.middleware";
import * as ahorrosService from "../services/ahorros.service";

export const crear = async (req: AuthRequest, res: Response) => {
  try {
    const { nombre, moneda = "ARS", monto_objetivo } = req.body;
    const caja = await ahorrosService.crearCajaAhorro(req.user!.id, req.user!.role, {
      nombre,
      moneda,
      monto_objetivo,
    });
    return res.status(201).json({ msg: "Caja de ahorro creada", data: caja });
  } catch (error: any) {
    if (error.status) return res.status(error.status).json({ msg: error.msg });
    return res.status(500).json({ msg: "Error al crear caja de ahorro" });
  }
};

export const listar = async (req: AuthRequest, res: Response) => {
  try {
    const cajas = await ahorrosService.listarCajasAhorro(req.user!.id);
    return res.status(200).json({ data: cajas });
  } catch {
    return res.status(500).json({ msg: "Error al obtener cajas de ahorro" });
  }
};

export const depositar = async (req: AuthRequest, res: Response) => {
  try {
    const cajaId = Number(req.params.id);
    const { monto } = req.body;
    const result = await ahorrosService.depositarEnCaja(req.user!.id, cajaId, Number(monto));
    return res.status(200).json({ msg: "Depósito realizado en la caja", data: result });
  } catch (error: any) {
    if (error.status) return res.status(error.status).json({ msg: error.msg });
    return res.status(500).json({ msg: "Error al depositar en la caja" });
  }
};

export const retirar = async (req: AuthRequest, res: Response) => {
  try {
    const cajaId = Number(req.params.id);
    const { monto } = req.body;
    const result = await ahorrosService.retirarDeCaja(req.user!.id, cajaId, Number(monto));
    return res.status(200).json({ msg: "Retiro realizado de la caja", data: result });
  } catch (error: any) {
    if (error.status) return res.status(error.status).json({ msg: error.msg });
    return res.status(500).json({ msg: "Error al retirar de la caja" });
  }
};

export const actualizar = async (req: AuthRequest, res: Response) => {
  try {
    const cajaId = Number(req.params.id);
    const updated = await ahorrosService.actualizarCajaAhorro(req.user!.id, cajaId, req.body);
    if (!updated) return res.status(404).json({ msg: "Caja de ahorro no encontrada" });
    return res.status(200).json({ msg: "Caja de ahorro actualizada", data: updated });
  } catch {
    return res.status(500).json({ msg: "Error al actualizar la caja de ahorro" });
  }
};