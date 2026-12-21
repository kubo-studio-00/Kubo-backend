//src/config/swagger.ts
import swaggerJsdoc from "swagger-jsdoc";
import swaggerUi from "swagger-ui-express";

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "API kubo. - Billetera Familiar",
      version: "1.0.0",
      description:
        "Documentación OpenAPI del backend de kubo. (Sprint 1: Registro de tutores, autenticación y alta de estudiantes con controles parentales).",
    },
    servers: [
      {
        url: "/api",
        description: "Servidor actual (Railway en producción / Localhost en dev)",
      },
      {
        url: "http://localhost:3000/api",
        description: "Servidor local",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
    },
  },
  // Lee comentarios JSDoc en src/ (dev) y en dist/ (Railway)
  apis: ["./src/routes/*.ts", "./dist/routes/*.js"],
};

const swaggerSpec = swaggerJsdoc(options);

export const swaggerUiServe = swaggerUi.serve;
export const swaggerUiSetup = swaggerUi.setup(swaggerSpec);