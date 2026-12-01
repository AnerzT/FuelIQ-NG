import express, { type Express, type Request, type Response, type NextFunction } from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer } from "http";
import { registerRoutes } from "./routes.js";
import { testDatabaseConnection } from "./db.js";
import { startCommunityFuelJobs } from "./services/community-fuel.service.js";
import { startMarketplaceJobs } from "./services/fuel-marketplace.service.js";
import { setupCors } from "./middleware/production.js";

process.on('uncaughtException', (err: Error) => {
  console.error('🔥 UNCAUGHT EXCEPTION:', err);
});

process.on('unhandledRejection', (reason: any) => {
  console.error('⚠️ UNHANDLED REJECTION:', reason);
});

export async function createApp(): Promise<Express> {
  const app = express();

  function rawBodySaver(req: Request, res: Response, buf: Buffer, encoding: string) {
    if (buf && buf.length) {
      (req as any).rawBody = buf;
    }
  }

  app.use(setupCors());
  app.use(express.json({ verify: rawBodySaver }));
  app.use(express.urlencoded({ extended: true, verify: rawBodySaver }));

  app.get('/api/health', (req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/health/detailed', async (req: Request, res: Response) => {
    try {
      const dbStatus = await testDatabaseConnection?.() || 'unknown';
      res.json({ status: 'ok', database: dbStatus });
    } catch (error) {
      res.status(500).json({ status: 'error', database: 'disconnected' });
    }
  });

  try {
    const httpServer = createServer(app);
    await registerRoutes(httpServer, app);
    console.log('✅ Routes registered successfully');
  } catch (error) {
    console.error('❌ Failed to initialize app:', error);
  }

  const clientDist = path.resolve(process.cwd(), "dist/client");
  app.use(express.static(clientDist));

  app.get("*", (req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith("/api/")) {
      return next();
    }

    return res.sendFile(path.join(clientDist, "index.html"), (error) => {
      if (error) {
        next(error);
      }
    });
  });

  app.use((req: Request, res: Response) => {
    res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.path}` });
  });

  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    console.error('❌ Express Error:', err);
    res.status(err.status || 500).json({
      success: false,
      message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
    });
  });

  return app;
}

let cachedApp: Express | null = null;

export default async function handler(req: Request, res: Response) {
  if (!cachedApp) {
    cachedApp = await createApp();
  }
  return cachedApp(req, res);
}

if (path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1])) {
  const PORT = process.env.PORT || 3000;
  createApp().then(app => {
    const httpServer = createServer(app);
    httpServer.listen(PORT, () => {
      startCommunityFuelJobs();
      startMarketplaceJobs();
      console.log(`✅ Server running on port ${PORT}`);
      console.log(`🌍 Health check: http://localhost:${PORT}/api/health`);
    });
  }).catch(err => {
    console.error('❌ Failed to start server:', err);
    process.exit(1);
  });
}
