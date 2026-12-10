import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dataDir = mkdtempSync(join(tmpdir(), "fueliq-fx-test-"));
process.env.FUELIQ_DATA_DIR = dataDir;
process.env.NODE_ENV = "test";
process.env.FX_API_URL = "https://example.invalid/rates?existing=1";
process.env.FX_API_KEY = "test-key";
delete process.env.DATABASE_URL;
const originalFetch = globalThis.fetch;

after(() => {
  globalThis.fetch = originalFetch;
  rmSync(dataDir, { recursive: true, force: true });
});

test("FX synchronization rejects invalid providers and persists valid USD/NGN observations", async () => {
  const { syncFxRate } = await import("../server/services/fxService.js");
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    assert.equal(url.searchParams.get("existing"), "1");
    assert.equal(url.searchParams.get("base"), "USD");
    assert.equal(url.searchParams.get("access_key"), "test-key");
    return Response.json({ success: true, base: "EUR", rates: { NGN: 1200 } });
  };
  await assert.rejects(syncFxRate(), /unavailable/i);

  globalThis.fetch = async () => Response.json({ success: true, base: "USD", rates: { NGN: 1350 } });
  const result = await syncFxRate();
  assert.equal(result.rate, 1350);
  assert.equal(result.source, "api");
  const state = JSON.parse(readFileSync(join(dataDir, "storage.json"), "utf8"));
  assert.equal(state.fxRates.length, 1);
  assert.equal(state.fxRates[0].rate, 1350);
});
