//src/config/dbConnect.ts
import { Pool } from "pg";
import { DATABASE_URL, DB_CONFIG } from "./constsConfig";

const configPoolRailway = {
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false },
};

export const pool = new Pool(DATABASE_URL ? configPoolRailway : DB_CONFIG);