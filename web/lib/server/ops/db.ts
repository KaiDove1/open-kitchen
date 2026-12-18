import "server-only";
import { Pool } from "pg";

declare global {
  // Cached on globalThis so dev hot reload does not orphan pools.
  var __opsPool: Pool | undefined;
}

// Created on first use, so `npm run build` works without DATABASE_URL. Never log the connection string.
export function getPool(): Pool {
  if (!globalThis.__opsPool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set (put it in web/.env.local).");
    const pool = new Pool({ connectionString: url, max: 3 });
    // An idle-connection drop must not crash the server. Log the message only.
    pool.on("error", (err) => console.error("ops db pool error:", err.message));
    globalThis.__opsPool = pool;
  }
  return globalThis.__opsPool;
}
