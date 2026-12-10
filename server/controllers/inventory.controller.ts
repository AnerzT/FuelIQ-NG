import type { Request, Response } from "express";
import { storage } from "../storage.js";
import type { AuthRequest } from "../middleware/auth.js";
import { PRODUCT_TYPES } from "../../shared/schema.js";
import { ensureString, parseFiniteNumber } from "../utils/params.js";

export async function getInventory(req: AuthRequest, res: Response) {
  try {
    const userId = ensureString(req.userId);
    if (!userId) return res.status(401).json({ success: false, message: "Unauthorized" });

    const inventory = await storage.getInventory(userId);
    return res.json({ success: true, data: inventory });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function getInventoryWithPnL(req: AuthRequest, res: Response) {
  try {
    const userId = ensureString(req.userId);
    if (!userId) return res.status(401).json({ success: false, message: "Unauthorized" });

    const inventory = await storage.getInventory(userId);

    const inventoryWithPnL = await Promise.all(
      inventory.map(async (item) => {
        const transactions = await storage.getTransactions(item.id);

        const realizedPnL = transactions.some((transaction) => transaction.type === "sell") ? null : 0;

        return {
          ...item,
          currentVolume: item.volumeLitres,
          currentValue: item.volumeLitres * item.averageCost,
          realizedPnL,
          unrealizedPnL: null,
          totalPnL: null,
        };
      })
    );

    return res.json({ success: true, data: inventoryWithPnL });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function createInventory(req: AuthRequest, res: Response) {
  try {
    const userId = ensureString(req.userId);
    if (!userId) return res.status(401).json({ success: false, message: "Unauthorized" });

    const { terminalId, productType = "PMS", volumeLitres, averageCost } = req.body || {};
    const volume = parseFiniteNumber(volumeLitres);
    const cost = parseFiniteNumber(averageCost);
    if (!PRODUCT_TYPES.some((product) => product === productType) || volume === undefined || volume <= 0 || cost === undefined || cost <= 0) {
      return res.status(400).json({ success: false, message: "Choose a valid product and enter a positive volume and cost." });
    }

    const terminal = await storage.getTerminal(ensureString(terminalId));
    if (!terminal) return res.status(404).json({ success: false, message: "Terminal not found" });

    const inventory = await storage.createInventory({
      userId,
      terminalId: ensureString(terminalId),
      productType,
      volumeLitres: volume,
      averageCost: cost,
    });

    return res.status(201).json({ success: true, data: inventory });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function createTransaction(req: AuthRequest, res: Response) {
  try {
    const userId = ensureString(req.userId);
    if (!userId) return res.status(401).json({ success: false, message: "Unauthorized" });

    const { inventoryId, type, volume, price } = req.body || {};
    const id = ensureString(inventoryId);
    const parsedVolume = parseFiniteNumber(volume);
    const parsedPrice = parseFiniteNumber(price);
    if (!id || (type !== "buy" && type !== "sell") || parsedVolume === undefined || parsedVolume <= 0 || parsedPrice === undefined || parsedPrice <= 0) {
      return res.status(400).json({ success: false, message: "Enter a valid transaction type, positive volume and positive price." });
    }
    const result = await storage.recordInventoryTransaction(userId, id, type, parsedVolume, parsedPrice);
    if (result.status === "not_found") return res.status(404).json({ success: false, message: "Inventory not found" });
    if (result.status === "forbidden") return res.status(403).json({ success: false, message: "Forbidden" });
    if (result.status === "insufficient") return res.status(409).json({ success: false, message: "Insufficient inventory volume." });
    if (result.status === "invalid") return res.status(400).json({ success: false, message: "Transaction values are too large." });
    return res.status(201).json({ success: true, data: result.transaction });

  } catch (err: any) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function getTransactions(req: AuthRequest, res: Response) {
  try {
    const userId = ensureString(req.userId);
    if (!userId) return res.status(401).json({ success: false, message: "Unauthorized" });

    const inventoryId = ensureString(req.params.inventoryId);

    const inventoryItem = await storage.getInventoryItem(inventoryId);
    if (!inventoryItem) return res.status(404).json({ success: false, message: "Inventory not found" });

    if (inventoryItem.userId !== userId) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    const transactions = await storage.getTransactions(inventoryId);

    return res.json({ success: true, data: transactions });

  } catch (err: any) {
    return res.status(500).json({ success: false, message: err.message });
  }
}
