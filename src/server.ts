//src/server.ts
import express from "express";
import cors from "cors";
import { router } from "./routes/router";
import { swaggerUiServe, swaggerUiSetup } from "./config/swagger";
import aiRoutes from "./routes/aiRoutes";
import { requireAuth } from "./middlewares/auth.middleware";
import transaccionesRoutes from "./routes/transaccionesRoutes";
import ahorrosRoutes from "./routes/ahorrosRoutes";

export const app = express();

app.use(cors());
app.use(express.json());

// Documentación Swagger
app.use("/api-docs", swaggerUiServe, swaggerUiSetup);

app.use("/api", router);
app.use("/api/ai",requireAuth, aiRoutes);
app.use("/api/transacciones", requireAuth, transaccionesRoutes);
app.use("/api/ahorros", requireAuth, ahorrosRoutes);