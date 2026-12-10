import type { Response } from "express";
import type { AuthRequest } from "../middleware/auth.js";
import { storage } from "../storage.js";
import { syncNNPCData, getNNPCPrice, getNNPCSyncStatus } from "../services/nnpcService.js";
import { syncFxRate } from "../services/fxService.js";
import { ensureString, ensureNumber } from "../utils/params.js";

export async function getNnpcPrice(req: AuthRequest, res: Response) {
  try {
    const productType = ensureString(req.query.productType, "PMS");
    const price = await getNNPCPrice(productType);
    if (!price) {
      return res.status(404).json({ success: false, message: "NNPC price not available" });
    }
    return res.json({ success: true, data: price });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function triggerNnpcSync(req: AuthRequest, res: Response) {
  try {
    const result = await syncNNPCData();
    return res.json({
      success: result.success,
      message: result.success ? "NNPC data synced successfully" : "NNPC sync failed",
      data: result,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function triggerNnpcSyncAndRecalculate(req: AuthRequest, res: Response) {
  try {
    const syncResult = await syncNNPCData();
    if (!syncResult.success) {
      return res.status(500).json({ success: false, message: "NNPC sync failed, cannot recalculate" });
    }
    return res.json({
      success: true,
      message: "NNPC sync completed",
      data: { syncResult },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function getNnpcPriceHistory(req: AuthRequest, res: Response) {
  return res.status(503).json({ success: false, message: "NNPC price history is not available." });
}

export async function getNnpcStatus(req: AuthRequest, res: Response) {
  try {
    const status = getNNPCSyncStatus();
    return res.json({ success: true, data: status });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function getVesselTracking(req: AuthRequest, res: Response) {
  return res.status(503).json({ success: false, message: "Vessel tracking is not configured." });
}

export async function triggerVesselSignalUpdate(req: AuthRequest, res: Response) {
  return res.status(503).json({ success: false, message: "Vessel tracking is not configured." });
}

export async function getFxRate(req: AuthRequest, res: Response) {
  try {
    const rates = await storage.getFxRates(1);
    const latestRate = rates[0];
    if (!latestRate) return res.status(404).json({ success: false, message: "FX rate is not available." });
    return res.json({ success: true, data: { usd: latestRate.rate, source: latestRate.source, updatedAt: latestRate.createdAt } });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function triggerFxSync(req: AuthRequest, res: Response) {
  try {
    const result = await syncFxRate();
    return res.json({ success: true, message: "FX rates synced successfully", data: result });
  } catch {
    return res.status(503).json({ success: false, message: "FX provider is unavailable or not configured." });
  }
}

export async function triggerFxSignalUpdate(req: AuthRequest, res: Response) {
  return res.status(503).json({ success: false, message: "FX signal updates are not configured." });
}

export async function getMarketOverview(req: AuthRequest, res: Response) {
  try {
    const terminals = await storage.getAllTerminals();
    const signals = await Promise.all(terminals.map(t => storage.getLatestSignal(t.id)));
    const fxRate = await storage.getLatestFxRate();
    return res.json({
      success: true,
      data: {
        terminals: terminals.length,
        activeSignals: signals.filter(Boolean).length,
        fxRate: fxRate?.rate ?? null,
        marketSentiment: null,
        lastUpdated: new Date(),
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function getFxHistory(req: AuthRequest, res: Response) {
  try {
    const days = ensureNumber(req.query.days, 30);
    const rates = await storage.getFxRates(days);
    const history = rates.map(r => ({ date: r.createdAt, rate: r.rate, source: r.source }));
    return res.json({ success: true, data: history });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err.message });
  }
}
