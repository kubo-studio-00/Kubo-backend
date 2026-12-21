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
export const validateFundBalance = (req: Request, res: Response, next: NextFunction) => {
  const { moneda = "ARS", monto } = req.body;
  const permitidas = ["ARS", "USD", "EUR"];

  if (!permitidas.includes(String(moneda).toUpperCase())) {
    return res.status(400).json({ msg: "La moneda debe ser ARS, USD o EUR" });
  }
  if (typeof monto !== "number" || monto <= 0) {
    return res.status(400).json({ msg: "El monto debe ser un número mayor a 0" });
  }
  next();
};

export const validateSendAllowance = (req: Request, res: Response, next: NextFunction) => {
  const { student_id, monto } = req.body;

  if (!student_id || typeof student_id !== "number") {
    return res.status(400).json({ msg: "El student_id es obligatorio y debe ser un número" });
  }
  if (typeof monto !== "number" || monto <= 0) {
    return res.status(400).json({ msg: "El monto debe ser un número mayor a 0" });
  }
  next();
};
export const validateExchange = (req: Request, res: Response, next: NextFunction) => {
  const { moneda_origen, moneda_destino, monto } = req.body;
  const permitidas = ["ARS", "USD", "EUR"];

  if (!moneda_origen || !permitidas.includes(String(moneda_origen).toUpperCase())) {
    return res.status(400).json({ msg: "moneda_origen debe ser ARS, USD o EUR" });
  }
  if (!moneda_destino || !permitidas.includes(String(moneda_destino).toUpperCase())) {
    return res.status(400).json({ msg: "moneda_destino debe ser ARS, USD o EUR" });
  }
  if (String(moneda_origen).toUpperCase() === String(moneda_destino).toUpperCase()) {
    return res.status(400).json({ msg: "Las monedas de origen y destino deben ser distintas" });
  }
  if (typeof monto !== "number" || monto <= 0) {
    return res.status(400).json({ msg: "El monto debe ser un número mayor a 0" });
  }
  next();
};