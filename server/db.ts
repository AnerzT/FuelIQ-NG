import { drizzle } from "drizzle-orm/postgres-js";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { sql } from "drizzle-orm";
import * as schema from "../shared/schema.js";

let dbInstance: PostgresJsDatabase<typeof schema> | null = null;

if (process.env.NODE_ENV === "production" && !process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be configured in production.");
}

export async function getDb(): Promise<PostgresJsDatabase<typeof schema>> {
  if (dbInstance) return dbInstance;

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL not set");
  }

  const client = postgres(databaseUrl, {
    max: 1,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
    ...(process.env.NODE_ENV === "production" ? { ssl: "verify-full" as const } : {}),
  });

  dbInstance = drizzle(client, { schema });
  return dbInstance;
}

export const db = process.env.DATABASE_URL ? await getDb() : null;

export async function testDatabaseConnection() {
  if (!db) return "not configured";

  try {
    await db.execute(sql`SELECT 1`);
    return "connected";
  } catch (error) {
    console.error("Database connection check failed:", error instanceof Error ? error.name : "UnknownError");
    return "disconnected";
  }
}
