//src/server.ts
import express from "express";
import cors from "cors";
import { router } from "./routes/router";
import { swaggerUiServe, swaggerUiSetup } from "./config/swagger";
import aiRoutes from "./routes/aiRoutes";


export const app = express();

app.use(cors());
app.use(express.json());

// Documentación Swagger
app.use("/api-docs", swaggerUiServe, swaggerUiSetup);

app.use("/api", router);
app.use("/api/ai", aiRoutes);