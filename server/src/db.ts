import mysql from "mysql2/promise";

// Pool de connexions MariaDB, configure par les variables d'environnement.
let pool: mysql.Pool | null = null;

export function getPool(): mysql.Pool {
  if (pool) return pool;
  pool = mysql.createPool({
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? "parkour",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME ?? "parkourpro",
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });
  return pool;
}

// Raccourci typé pour les requêtes avec paramètres.
export async function query<T extends mysql.RowDataPacket[] | mysql.OkPacket>(
  sql: string,
  params: mysql.ExecuteValues[] = [],
): Promise<T> {
  const [rows] = await getPool().execute<T>(sql, params);
  return rows;
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
