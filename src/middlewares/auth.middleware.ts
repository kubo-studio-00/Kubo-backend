//src/middlewares/auth.middleware.ts
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../config/constsConfig";

export interface AuthRequest extends Request {
  user?: {
    id: number;
    email: string;
    role: "TUTOR" | "ESTUDIANTE";
  };
}

export const requireAuth = (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ msg: "Token no proporcionado" });
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as {
      id: number;
      email: string;
      role: "TUTOR" | "ESTUDIANTE";
    };
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ msg: "Token inválido o expirado" });
  }
};

export const requireRole = (role: "TUTOR" | "ESTUDIANTE") => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || req.user.role !== role) {
      return res.status(403).json({ msg: "No tenés permisos para realizar esta acción" });
    }
    next();
  };
};