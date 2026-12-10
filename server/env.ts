import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import path from "node:path";

if (process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "test" && !process.env.VERCEL) {
  const localEnvFile = path.resolve(process.cwd(), "server/.env.local");
  if (existsSync(localEnvFile)) loadEnvFile(localEnvFile);
}
