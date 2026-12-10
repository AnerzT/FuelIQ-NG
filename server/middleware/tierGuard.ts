import type { Request, Response, NextFunction, RequestHandler } from "express";
import { storage } from "../storage.js";
import { TIER_LIMITS, type SubscriptionTier } from "../../shared/schema.js";
import jwt from "jsonwebtoken";
import { isAdminUser } from "../../shared/admin.js";
import { customerIdentity } from "../services/customer-identity.service.js";
import { JWT_SECRET } from "../auth-secrets.js";

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ success: false, message: "Unauthorized" });
    return;
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    res.status(401).json({ success: false, message: "Unauthorized" });
    return;
  }

  let decoded: jwt.JwtPayload;
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (typeof payload === "string") throw new Error("Invalid token payload");
    decoded = payload;
  } catch {
    res.status(401).json({ success: false, message: "Invalid token" });
    return;
  }
  try {
    const userId = decoded.userId || decoded.id;
    if (typeof userId !== "string") {
      res.status(401).json({ success: false, message: "Invalid token" });
      return;
    }
    const account = await storage.getUser(userId);
    if (!account || account.deletedAt) {
      res.status(401).json({ success: false, message: "This account is no longer active." });
      return;
    }
    (req as any).userId = userId;
    (req as any).userRole = account.role;
    (req as any).user = account;
    next();
  } catch (error) {
    next(error);
  }
}

export function attachUserRole(storage: any) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = (req as any).userId;
      if (userId) {
        const user = await storage.getUser(userId);
        (req as any).user = user;
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const user = (req as any).user;
  if (
    !user ||
    typeof user.email !== "string" ||
    !isAdminUser(user)
  ) {
    res.status(403).json({ success: false, message: "Forbidden: Admin access required" });
    return;
  }
  next();
}

export function requireVerifiedCustomer(req: Request, res: Response, next: NextFunction): void {
  const userId = (req as any).userId as string | undefined;
  if (!userId) {
    res.status(401).json({ success: false, message: "Authentication required." });
    return;
  }
  void customerIdentity.getProfile(userId).then((profile) => {
    if (!profile || (!profile.emailVerified && !profile.phoneVerified) || profile.accountStatus !== "approved") {
      res.status(403).json({
        success: false,
        code: "CUSTOMER_NOT_APPROVED",
        message: "Verify your email or phone and wait for administrator approval before using community reporting.",
      });
      return;
    }
    next();
  }).catch(next);
}

export function requireTier(requiredTier: SubscriptionTier) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = (req as any).user;
      if (!user) {
        res.status(401).json({ success: false, message: "Unauthorized" });
        return;
      }
      const userTier = user.subscriptionTier as SubscriptionTier;
      const tierLevels: Record<SubscriptionTier, number> = {
        free: 0,
        basic: 1,
        pro: 2,
        elite: 3,
        enterprise: 4,
      };
      if (!Object.hasOwn(tierLevels, userTier) || tierLevels[userTier] < tierLevels[requiredTier]) {
        res.status(403).json({ success: false, message: "Upgrade required" });
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireTerminalAccess() {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = (req as any).user;
      const terminalId = req.params.terminalId || req.params.id;
      if (!user) {
        res.status(401).json({ success: false, message: "Unauthorized" });
        return;
      }
      if ((typeof user.email === "string" && isAdminUser(user)) || !user.assignedTerminalId || user.assignedTerminalId === terminalId) {
        next();
      } else {
        res.status(403).json({ success: false, message: "Forbidden: Access to this terminal denied" });
      }
    } catch (error) {
      next(error);
    }
  };
}

export function requireForecastQuota() {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = (req as any).user;
      if (!user) {
        res.status(401).json({ success: false, message: "Unauthorized" });
        return;
      }
      const tier = user.subscriptionTier as SubscriptionTier;
      const dailyLimit = TIER_LIMITS[tier]?.forecastsPerDay || 3;
      const usedToday = user.forecastsUsedToday || 0;
      if (usedToday >= dailyLimit) {
        res.status(429).json({ success: false, message: "Daily forecast limit reached" });
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function withDataDelay(): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (process.env.NODE_ENV !== "production") {
        next();
        return;
      }

      const user = (req as any).user;
      const tier = user?.subscriptionTier as SubscriptionTier || "free";
      const delay = TIER_LIMITS[tier]?.dataDelay ?? 60;
      if (delay > 0) {
        await new Promise(resolve => setTimeout(resolve, delay * 1000));
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}
