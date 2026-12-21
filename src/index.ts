//src/index.ts
import { pool } from "./config/dbConnect";
import { initializeDatabase } from "./config/initDB";
import { app } from "./server";
import { PORT } from "./config/constsConfig";

const startServer = async () => {
  try {
    await pool.query("SELECT 1");
    console.log("PostgreSQL conectado");
    await initializeDatabase();

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Servidor kubo corriendo en el puerto ${PORT}`);
    });
  } catch (error) {
    console.error("Error al iniciar servidor:", error);
  }
};

startServer();