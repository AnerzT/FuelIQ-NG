import { execFileSync } from "node:child_process";
import { test } from "node:test";

test("serverless entrypoint can be imported without a script argument", () => {
  execFileSync(process.execPath, [
    "--import",
    "tsx",
    "--input-type=module",
    "-e",
    'await import("./server/index.ts").catch((error) => { console.error(error); process.exitCode = 1; })',
  ], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: "" },
    stdio: "pipe",
    timeout: 10000,
  });
});
