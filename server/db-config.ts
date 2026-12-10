export function databaseOptions(databaseUrl: string) {
  let hostname: string;
  try {
    const url = new URL(databaseUrl);
    if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
      throw new Error("Invalid protocol");
    }
    hostname = url.hostname.toLowerCase();
  } catch {
    throw new Error("DATABASE_URL must be a valid PostgreSQL connection URL.");
  }

  const supabase = hostname.endsWith(".supabase.co") || hostname.endsWith(".pooler.supabase.com");
  return {
    max: 1,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
    ...(process.env.NODE_ENV === "production" || supabase ? { ssl: "verify-full" as const } : {}),
  };
}
