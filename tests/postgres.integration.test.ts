import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";

const databaseUrl = process.env.FUELIQ_TEST_DATABASE_URL;

test("isolated PostgreSQL registration and fuel-finder CRUD", { skip: !databaseUrl }, async () => {
  const parsedUrl = new URL(databaseUrl!);
  assert.equal(parsedUrl.hostname, "127.0.0.1", "Only an isolated local database may be used");
  assert.equal(parsedUrl.pathname, "/fueliq_test", "Only the disposable fueliq_test database may be used");

  const dataDir = mkdtempSync(join(tmpdir(), "fueliq-postgres-test-"));
  process.env.DATABASE_URL = databaseUrl;
  process.env.FUELIQ_DATA_DIR = dataDir;
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = "local-postgres-access-secret";
  process.env.JWT_REFRESH_SECRET = "local-postgres-refresh-secret";
  process.env.AUTO_SYNC_NNPC = "false";
  delete process.env.RESEND_API_KEY;
  const { createApp } = await import("../server/index.js");
  const { fuelFinderStorage } = await import("../server/services/fuel-finder-storage.js");
  const { storage } = await import("../server/storage.js");
  const server = createServer(await createApp());
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;
  let token = "";
  const request = (path: string, method = "GET", body?: unknown) => fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  try {
    assert.equal((await request("/api/health/detailed")).status, 200);
    const suffix = randomUUID().replace(/-/g, "");
    const email = `db-${suffix}@example.invalid`;
    const registration = await request("/api/auth/register", "POST", {
      name: "Postgres Test", email, password: "example-password",
      phone: `080${suffix.replace(/\D/g, "").padEnd(8, "1").slice(0, 8)}`,
      verificationChannel: "email",
    });
    assert.equal(registration.status, 201);
    const account = (await registration.json()).data;
    token = account.accessToken;
    assert.equal(account.user.role, "marketer");
    const subscriptionStartDate = new Date("2025-01-01T00:00:00Z");
    const subscriptionEndDate = new Date("2025-02-01T00:00:00Z");
    const updatedUser = await storage.updateUser(account.user.id, { subscriptionStartDate, subscriptionEndDate });
    assert.equal(updatedUser?.subscriptionStartDate?.toISOString(), subscriptionStartDate.toISOString());
    assert.equal(updatedUser?.subscriptionEndDate?.toISOString(), subscriptionEndDate.toISOString());
    const login = await request("/api/auth/login", "POST", { email, password: "example-password" });
    assert.equal(login.status, 200);
    assert.equal((await request("/api/admin/fuel-finder/stations")).status, 403);

    const station = await fuelFinderStorage.createStation({
      externalId: `local-${suffix}`, name: `Local Test ${suffix}`, brand: "Test",
      state: "Lagos", city: "Ikeja", address: null, latitude: null,
      longitude: null, phone: null, active: true,
    });
    const updated = await fuelFinderStorage.updateStation(station.id, { city: "Lekki" });
    assert.equal(updated?.city, "Lekki");
    const search = await request(`/api/fuel-finder/stations?q=${suffix}`);
    assert.equal(search.status, 200);
    assert.equal((await search.json()).stations[0].city, "Lekki");
    const report = await request("/api/fuel-finder/reports", "POST", {
      stationId: station.id, productType: "PMS", availability: "available", priceNaira: 875.5,
    });
    assert.equal(report.status, 201);
    const submittedReport = (await report.json()).report;
    assert.equal(submittedReport.priceNaira, 875.5);
    const reviewed = await fuelFinderStorage.reviewReport(submittedReport.id, "approved", account.user.id);
    assert.equal(reviewed?.status, "approved");
    const alertResponse = await request("/api/fuel-finder/alerts", "POST", {
      productType: "PMS", state: "Lagos", condition: "at_or_below", thresholdNaira: 900,
    });
    assert.equal(alertResponse.status, 201);
    const alert = (await alertResponse.json()).alert;
    const alerts = await request("/api/fuel-finder/alerts");
    assert.equal(alerts.status, 200);
    assert((await alerts.json()).alerts.some((item: { id: string }) => item.id === alert.id));
    await fuelFinderStorage.recordPrice({
      stationId: station.id, productType: "PMS", priceNaira: 850, availability: "available",
      source: "admin_manual", verificationStatus: "verified", observedAt: new Date(), createdBy: account.user.id,
    });
    const triggered = await (await request("/api/fuel-finder/alerts")).json();
    const event = triggered.events.find((item: { alertId: string }) => item.alertId === alert.id);
    assert(event);
    assert.equal((await request(`/api/fuel-finder/alert-events/${event.id}/read`, "PATCH")).status, 204);
    assert((await (await request("/api/fuel-finder/alerts")).json()).events.find(
      (item: { id: string; readAt: string | null }) => item.id === event.id && item.readAt,
    ));
    assert.equal((await request(`/api/fuel-finder/alerts/${alert.id}`, "DELETE")).status, 204);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    rmSync(dataDir, { recursive: true, force: true });
  }
});
