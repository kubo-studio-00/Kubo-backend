//src/controllers/auth.controller.ts
import { Request, Response } from "express";
import * as authService from "../services/auth.service";
import { getExchangeRate } from "../services/exchange.service";
export const register = async (req: Request, res: Response) => {
  try {
    const result = await authService.registerTutor(req.body);
    return res.status(201).json({ msg: "Tutor registrado con éxito", data: result });
  } catch (error: any) {
    if (error.code === "23505") {
      return res.status(400).json({ msg: "El correo ya está registrado" });
    }
    return res.status(500).json({ msg: "Error al registrar usuario" });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const result = await authService.loginUser(req.body);
    if (!result) {
      return res.status(401).json({ msg: "Credenciales inválidas" });
    }
    return res.status(200).json({ msg: "Login exitoso", data: result });
  } catch {
    return res.status(500).json({ msg: "Error al iniciar sesión" });
  }
};

