//src/controllers/tutor.controller.ts
import { Response } from "express";
import { AuthRequest } from "../middlewares/auth.middleware";
import * as tutorService from "../services/tutor.service";

export const createStudent = async (req: AuthRequest, res: Response) => {
  try {
    const student = await tutorService.createStudentByTutor(req.user!.id, req.body);
    return res.status(201).json({ msg: "Estudiante creado y vinculado", data: student });
  } catch (error: any) {
    if (error.code === "23505") {
      return res.status(400).json({ msg: "El correo del estudiante ya existe" });
    }
    return res.status(500).json({ msg: "Error al crear cuenta del estudiante" });
  }
};

export const listStudents = async (req: AuthRequest, res: Response) => {
  try {
    const students = await tutorService.getStudentsByTutor(req.user!.id);
    return res.status(200).json({ data: students });
  } catch {
    return res.status(500).json({ msg: "Error al obtener estudiantes" });
  }
};


export const updateControls = async (req: AuthRequest, res: Response) => {
  try {
    const studentId = Number(req.params.studentId);
    if (Number.isNaN(studentId)) {
      return res.status(400).json({ msg: "ID de estudiante inválido" });
    }

    const updated = await tutorService.updateStudentControls(
      req.user!.id,
      studentId,
      req.body
    );

    if (!updated) {
      return res.status(404).json({ msg: "Estudiante no encontrado o no vinculado a este tutor" });
    }

    return res.status(200).json({
      msg: "Controles parentales actualizados",
      data: updated,
    });
  } catch {
    return res.status(500).json({ msg: "Error al actualizar controles parentales" });
  }
};