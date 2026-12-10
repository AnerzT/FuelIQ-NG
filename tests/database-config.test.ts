import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { databaseOptions } from "../server/db-config.js";

test("Supabase connections require verified TLS without changing local PostgreSQL", () => {
  const original = process.env.NODE_ENV;
  process.env.NODE_ENV = "development";
  try {
    assert.equal(databaseOptions("postgresql://user:example@db.project.supabase.co/postgres").ssl, "verify-full");
    assert.equal(databaseOptions("postgresql://user:example@region.pooler.supabase.com/postgres?sslmode=disable").ssl, "verify-full");
    assert.equal(databaseOptions("postgresql://user:example@127.0.0.1/test").ssl, undefined);
    process.env.NODE_ENV = "production";
    assert.equal(databaseOptions("postgresql://user:example@127.0.0.1/test").ssl, "verify-full");
    assert.throws(() => databaseOptions("invalid-sensitive-value"), (error: Error) =>
      error.message.includes("DATABASE_URL") && !error.message.includes("invalid-sensitive-value"));
  } finally {
    if (original === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = original;
  }
});

test("local server environment is loaded without overriding host secrets or affecting production", () => {
  const directory = mkdtempSync(join(tmpdir(), "fueliq-env-test-"));
  try {
    mkdirSync(join(directory, "server"));
    writeFileSync(join(directory, "server", ".env.local"), "DATABASE_URL=file-value\nJWT_SECRET=file-secret\n", { mode: 0o600 });
    const env = { ...process.env, NODE_ENV: "development", JWT_SECRET: "host-secret" };
    delete env.DATABASE_URL;
    delete env.VERCEL;
    const moduleUrl = new URL("../server/env.ts", import.meta.url).href;
    const command = `await import(${JSON.stringify(moduleUrl)}); console.log(JSON.stringify([process.env.DATABASE_URL, process.env.JWT_SECRET]))`;
    const run = (runtimeEnv: NodeJS.ProcessEnv) => spawnSync(process.execPath, [
      "--import", import.meta.resolve("tsx"), "--input-type=module", "-e", command,
    ], { cwd: directory, env: runtimeEnv, encoding: "utf8" });

    const development = run(env);
    assert.equal(development.status, 0, development.stderr);
    assert.deepEqual(JSON.parse(development.stdout), ["file-value", "host-secret"]);

    for (const runtime of [{ ...env, NODE_ENV: "production" }, { ...env, VERCEL: "1" }]) {
      const hosted = run(runtime);
      assert.equal(hosted.status, 0, hosted.stderr);
      assert.deepEqual(JSON.parse(hosted.stdout), [null, "host-secret"]);
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
