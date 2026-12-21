//src/middlewares/validation.middleware.ts
import { Request, Response, NextFunction } from "express";

const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export const validateRegisterTutor = (req: Request, res: Response, next: NextFunction) => {
  const { nombre, apellido, email, password } = req.body;

  if (!nombre || typeof nombre !== "string" || nombre.trim() === "") {
    return res.status(400).json({ msg: "El nombre es obligatorio" });
  }
  if (!apellido || typeof apellido !== "string" || apellido.trim() === "") {
    return res.status(400).json({ msg: "El apellido es obligatorio" });
  }
  if (!email || typeof email !== "string" || !emailRegex.test(email)) {
    return res.status(400).json({ msg: "El correo electrónico no es válido" });
  }
  if (!password || typeof password !== "string" || password.length < 6) {
    return res.status(400).json({ msg: "La contraseña debe tener al menos 6 caracteres" });
  }

  next();
};

export const validateLogin = (req: Request, res: Response, next: NextFunction) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ msg: "Correo y contraseña son obligatorios" });
  }

  next();
};
export const validateUpdateControls = (req: Request, res: Response, next: NextFunction) => {
  const { daily_limit, weekly_limit, approval_threshold, max_tx_amount } = req.body;

  const limites = [
    { nombre: "daily_limit", valor: daily_limit },
    { nombre: "weekly_limit", valor: weekly_limit },
    { nombre: "approval_threshold", valor: approval_threshold },
    { nombre: "max_tx_amount", valor: max_tx_amount },
  ];

  for (const limite of limites) {
    if (
      limite.valor !== undefined &&
      (typeof limite.valor !== "number" || limite.valor < 0)
    ) {
      return res
        .status(400)
        .json({ msg: `El campo ${limite.nombre} debe ser un número mayor o igual a 0` });
    }
  }

  next();
};

export const validateCreateStudent = (req: Request, res: Response, next: NextFunction) => {
  const {
    nombre,
    apellido,
    email,
    password,
    parentesco,
    daily_limit,
    weekly_limit,
    approval_threshold,
    max_tx_amount,
  } = req.body;

  if (!nombre || typeof nombre !== "string" || nombre.trim() === "") {
    return res.status(400).json({ msg: "El nombre del estudiante es obligatorio" });
  }
  if (!apellido || typeof apellido !== "string" || apellido.trim() === "") {
    return res.status(400).json({ msg: "El apellido del estudiante es obligatorio" });
  }
  if (!email || typeof email !== "string" || !emailRegex.test(email)) {
    return res.status(400).json({ msg: "El correo electrónico del estudiante no es válido" });
  }
  if (!password || typeof password !== "string" || password.length < 6) {
    return res.status(400).json({ msg: "La contraseña debe tener al menos 6 caracteres" });
  }
  if (!parentesco || typeof parentesco !== "string" || parentesco.trim() === "") {
    return res.status(400).json({ msg: "El parentesco es obligatorio" });
  }

  const limites = [
    { nombre: "daily_limit", valor: daily_limit },
    { nombre: "weekly_limit", valor: weekly_limit },
    { nombre: "approval_threshold", valor: approval_threshold },
    { nombre: "max_tx_amount", valor: max_tx_amount },
  ];

  for (const limite of limites) {
    if (
      limite.valor !== undefined &&
      (typeof limite.valor !== "number" || limite.valor < 0)
    ) {
      return res.status(400).json({ msg: `El campo ${limite.nombre} debe ser un número mayor o igual a 0` });
    }
  }

  next();
};