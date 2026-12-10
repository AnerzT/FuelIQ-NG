import { test } from "node:test";
import assert from "node:assert/strict";
import { readAuthResponse } from "../client/src/lib/auth-response.js";

test("authentication responses preserve JSON errors and successful payloads", async () => {
  await assert.rejects(
    readAuthResponse(Response.json({ message: "Invalid credentials" }, { status: 401 }), "Login"),
    { message: "Invalid credentials" },
  );
  const payload = { data: { accessToken: "example", user: { id: "user" } } };
  assert.deepEqual(await readAuthResponse(Response.json(payload), "Login"), payload);
});

test("authentication responses report invalid server responses without exposing their bodies", async () => {
  for (const [body, status] of [
    ["A server error occurred", 500],
    ["<html>Bad gateway</html>", 502],
    ["", 503],
    ["null", 200],
    ["{", 200],
  ] as const) {
    await assert.rejects(
      readAuthResponse(new Response(body, { status }), "Login"),
      { message: `Login is unavailable: the server returned an invalid response (HTTP ${status}).` },
    );
  }
});
