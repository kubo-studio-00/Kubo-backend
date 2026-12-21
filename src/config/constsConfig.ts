//src/config/constsConfig.ts
import dotenv from "dotenv";

if (process.env.NODE_ENV !== "production") {
  dotenv.config();
}

export const PORT = Number(process.env.PORT) || 3000;
export const JWT_SECRET = process.env.JWT_SECRET || "kubo_secret_dev_key";
export const DATABASE_URL = process.env.DATABASE_URL;
export const EXCHANGE_RATE_API_KEY = process.env.EXCHANGE_RATE_API_KEY || "";
export const EXCHANGE_RATE_TTL_HOURS = 2; // TTL entre 1 y 4 horas
export const DB_CONFIG = {
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || "kubo_db",
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD || "postgres",
};