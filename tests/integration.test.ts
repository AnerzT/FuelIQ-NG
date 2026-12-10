import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer, type Server } from "node:http";
import { spawnSync } from "node:child_process";

const dataDir = mkdtempSync(join(tmpdir(), "fueliq-test-"));
process.env.FUELIQ_DATA_DIR = dataDir;
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.AUTO_SYNC_NNPC = "false";
process.env.USE_MOCK_NNPC = "false";
delete process.env.DATABASE_URL;
delete process.env.FX_API_KEY;
delete process.env.RESEND_API_KEY;

let server: Server;
let baseUrl: string;
let token: string;
let userId: string;
let storage: (typeof import("../server/storage.js"))["storage"];

before(async () => {
  const { createApp } = await import("../server/index.js");
  ({ storage } = await import("../server/storage.js"));
  server = createServer(await createApp());
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((err) => err ? reject(err) : resolve()));
  rmSync(dataDir, { recursive: true, force: true });
});

function request(path: string, method = "GET", body?: unknown, auth = true) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

test("startup rejects missing, weak production, or identical token secrets", () => {
  for (const secrets of [
    { JWT_SECRET: "", JWT_REFRESH_SECRET: "" },
    { JWT_SECRET: "short", JWT_REFRESH_SECRET: "different" },
    { JWT_SECRET: "x".repeat(32), JWT_REFRESH_SECRET: "x".repeat(32) },
  ]) {
    const result = spawnSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", "await import('./server/auth-secrets.ts')"], {
      env: { ...process.env, ...secrets, NODE_ENV: "production", SESSION_SECRET: "" },
      encoding: "utf8",
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /secret/i);
  }
  const missingDatabase = spawnSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", "await import('./server/db.ts')"], {
    env: { ...process.env, NODE_ENV: "production", DATABASE_URL: "" },
    encoding: "utf8",
  });
  assert.notEqual(missingDatabase.status, 0);
  assert.match(missingDatabase.stderr, /DATABASE_URL/);
});

test("registration does not grant administrator access by email", async () => {
  const { ADMIN_EMAIL } = await import("../shared/admin.js");
  const response = await request("/api/auth/register", "POST", {
    name: "Test User",
    email: ADMIN_EMAIL,
    password: "example-password",
    phone: "08012345678",
    verificationChannel: "email",
  }, false);
  assert.equal(response.status, 201);
  const payload = await response.json();
  assert.equal(payload.data.user.role, "marketer");
  token = payload.data.accessToken;
  userId = payload.data.user.id;
  assert.equal((await request("/api/admin/terminals")).status, 403);
  assert.equal((await request("/api/signals", "POST", {})).status, 403);
  assert.equal((await request("/api/forecast", "POST", {})).status, 403);
});

test("authentication, explicit administrator role, and forecast data requirements", async () => {
  assert.equal((await request("/api/terminals", "GET", undefined, false)).status, 401);
  const badLogin = await request("/api/auth/login", "POST", { email: "missing@example.invalid", password: "wrong" }, false);
  assert.equal(badLogin.status, 401);
  assert.equal((await badLogin.json()).message, "Invalid credentials");
  const { ADMIN_EMAIL } = await import("../shared/admin.js");
  const login = await request("/api/auth/login", "POST", { email: ADMIN_EMAIL, password: "example-password" }, false);
  assert.equal(login.status, 200);
  const loginData = (await login.json()).data;
  assert.equal(loginData.user.id, userId);
  assert.equal(typeof loginData.accessToken, "string");
  assert.equal(loginData.user.password, undefined);
  await storage.updateUser(userId, { role: "admin" });
  assert.equal((await request("/api/admin/terminals")).status, 200);
  const signal = await request("/api/signals", "POST", {
    terminalId: "terminal-apa", productType: "PMS", vesselActivity: "None",
    truckQueue: "Low", nnpcSupply: "Moderate", fxPressure: "Low", policyRisk: "Low",
  });
  assert.equal(signal.status, 201);
  await storage.recordPriceObservation({ location: "Apapa", productType: "PMS", price: 600, source: "sample" });
  const forecast = await request("/api/forecast/generate/terminal-apa", "POST");
  assert.equal(forecast.status, 422);
  assert.match((await forecast.json()).message, /price observation/i);
  await storage.recordPriceObservation({ location: "Apapa", productType: "PMS", price: 800, source: "test observation" });
  const generated = await request("/api/forecast/generate/terminal-apa", "POST");
  assert.equal(generated.status, 201);
  const payload = await generated.json();
  assert(payload.data.forecast.expectedMin > 700);
  await storage.updateUser(userId, { subscriptionTier: "invalid" });
  assert.equal((await request("/api/inventory")).status, 403);
  await storage.updateUser(userId, { subscriptionTier: "free" });
});

test("unconfigured sources and detailed health report failure rather than fabricated data", async () => {
  const health = await request("/api/health", "GET", undefined, false);
  assert.equal(health.headers.get("x-content-type-options"), "nosniff");
  assert.equal(health.headers.get("x-frame-options"), "DENY");
  assert.equal((await request("/api/health/detailed", "GET", undefined, false)).status, 503);
  assert.equal((await request("/api/market/fx")).status, 404);
  assert.equal((await request("/api/market/vessels")).status, 503);
  assert.equal((await request("/api/admin/sync/fx", "POST")).status, 503);
  assert.equal((await request("/api/debug/terminals", "GET", undefined, false)).status, 404);
});

test("forecast engines reject missing prices", async () => {
  const { computeForecast } = await import("../server/services/forecastEngine.js");
  const { computeForecastScore } = await import("../server/services/forecastScoring.js");
  const signal = {
    id: "signal", terminalId: "terminal", productType: "PMS", vesselActivity: "None",
    truckQueue: "Low", nnpcSupply: "Moderate", fxPressure: "Low", policyRisk: "Low", createdAt: new Date(),
  };
  assert.throws(() => computeForecast(signal, []), /price observation/i);
  assert.throws(() => computeForecastScore({ signal, priceHistory: [], fxRates: [], nnpcFeed: null, productType: "PMS" }), /price observation/i);
});

test("inventory validates numeric inputs, ownership and concurrent stock movements", async () => {
  await storage.updateUser(userId, { subscriptionTier: "pro" });
  const invalid = await request("/api/inventory", "POST", { terminalId: "terminal-apa", productType: "PMS", volumeLitres: -1, averageCost: 500 });
  assert.equal(invalid.status, 400);
  const created = await request("/api/inventory", "POST", { terminalId: "terminal-apa", productType: "PMS", volumeLitres: 100.5, averageCost: 600.25 });
  assert.equal(created.status, 201);
  const item = (await created.json()).data;
  assert.equal(item.volumeLitres, 100.5);
  assert.equal(item.averageCost, 600.25);
  const initialPnl = (await (await request("/api/inventory/pnl")).json()).data[0];
  assert.equal(initialPnl.currentVolume, 100.5);
  assert.equal(initialPnl.unrealizedPnL, null);

  assert.equal((await request("/api/inventory/transactions", "POST", { inventoryId: item.id, type: "buy", volume: 0, price: 600 })).status, 400);
  assert.equal((await request("/api/inventory/transactions", "POST", { inventoryId: item.id, type: "transfer", volume: 1, price: 600 })).status, 400);
  const buy = await request("/api/inventory/transactions", "POST", { inventoryId: item.id, type: "buy", volume: 9.5, price: 700 });
  assert.equal(buy.status, 201);

  const originalToken = token;
  const other = await storage.createUser({ name: "Other", email: "other@example.invalid", password: "unused", role: "marketer", subscriptionTier: "pro" });
  const { generateToken } = await import("../server/middleware/auth.js");
  token = generateToken(other.id);
  assert.equal((await request("/api/inventory/transactions", "POST", { inventoryId: item.id, type: "sell", volume: 1, price: 700 })).status, 403);
  assert.equal((await request(`/api/inventory/${item.id}/transactions`)).status, 403);
  token = originalToken;

  const sales = await Promise.all([
    request("/api/inventory/transactions", "POST", { inventoryId: item.id, type: "sell", volume: 80, price: 700 }),
    request("/api/inventory/transactions", "POST", { inventoryId: item.id, type: "sell", volume: 80, price: 700 }),
  ]);
  assert.deepEqual(sales.map((response) => response.status).sort(), [201, 409]);
  const inventory = (await (await request("/api/inventory")).json()).data[0];
  assert.equal(inventory.volumeLitres, 30);
  assert(Math.abs(inventory.averageCost - ((100.5 * 600.25 + 9.5 * 700) / 110)) < 1e-10);
  const pnl = (await (await request("/api/inventory/pnl")).json()).data[0];
  assert.equal(pnl.currentVolume, 30);
  assert.equal(pnl.realizedPnL, null);
  assert.equal((await (await request(`/api/inventory/${item.id}/transactions`)).json()).data.length, 2);
});

test("depot prices preserve numeric values and reject invalid prices", async () => {
  const depotResponse = await request("/api/depots", "POST", { name: "Test", terminalId: "terminal-apa", owner: "Test", active: false });
  assert.equal(depotResponse.status, 201);
  const depot = (await depotResponse.json()).data;
  assert.equal(depot.active, false);
  assert.equal((await request("/api/depot-prices", "POST", { depotId: depot.id, price: -1 })).status, 400);
  const response = await request("/api/depot-prices", "POST", { depotId: depot.id, productType: "PMS", price: 812.75 });
  assert.equal(response.status, 201);
  const price = (await response.json()).data;
  assert.equal(price.price, 812.75);
  assert.equal((await request(`/api/depot-prices/${price.id}`, "PATCH", { price: 0 })).status, 400);
  const updated = await request(`/api/depot-prices/${price.id}`, "PATCH", { price: "825.5" });
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).data.price, 825.5);
});

test("terminal-restricted users cannot read other terminals' forecasts or price histories", async () => {
  const originalToken = token;
  const restricted = await storage.createUser({
    name: "Restricted", email: "restricted@example.invalid", password: "unused",
    role: "marketer", subscriptionTier: "pro", assignedTerminalId: "terminal-apa",
  });
  const { generateToken } = await import("../server/middleware/auth.js");
  token = generateToken(restricted.id);
  assert.equal((await request("/api/forecast/multi/terminal-war")).status, 403);
  assert.equal((await request("/api/terminals/terminal-war/price-history")).status, 403);
  assert.equal((await request("/api/forecasts/history?terminalId=terminal-war")).status, 403);
  await storage.updateUser(restricted.id, { role: "admin" });
  assert.equal((await request("/api/forecast/multi/terminal-war")).status, 403);
  assert.equal((await request("/api/forecasts/history?terminalId=terminal-war")).status, 403);
  const history = await request("/api/forecasts/history");
  assert.equal(history.status, 200);
  assert((await history.json()).data.forecasts.every((forecast: { terminalId: string }) => forecast.terminalId === "terminal-apa"));
  token = originalToken;
});
