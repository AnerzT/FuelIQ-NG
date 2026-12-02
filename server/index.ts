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

  // Apply CORS middleware first to handle preflight requests
  app.use(setupCors());
  
  // Parse request bodies
  app.use(express.json({ verify: rawBodySaver }));
  app.use(express.urlencoded({ extended: true, verify: rawBodySaver }));

  // Health check endpoints
  app.get('/api/health', (req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/health/detailed', async (req: Request, res: Response) => {
    try {
      const dbStatus = await testDatabaseConnection?.() || 'unknown';
      res.json({ 
        status: 'ok', 
        database: dbStatus,
        environment: process.env.NODE_ENV || 'development',
        hasDatabase: !!process.env.DATABASE_URL
      });
    } catch (error) {
      console.error('Health check error:', error);
      res.status(500).json({ status: 'error', database: 'disconnected' });
    }
  });

  // Register API routes before static files
  try {
    const httpServer = createServer(app);
    await registerRoutes(httpServer, app);
    console.log('✅ Routes registered successfully');
  } catch (error) {
    console.error('❌ Failed to initialize app:', error);
  }

  // Serve static files with CORS headers already applied
  const clientDist = path.resolve(process.cwd(), "dist/client");
  app.use(express.static(clientDist, {
    maxAge: '1y',
    etag: false,
  }));

  // Catch-all for SPA routing (must come after static and API routes)
  app.get("*", (req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith("/api/")) {
      return next();
    }

    return res.sendFile(path.join(clientDist, "index.html"), (error) => {
      if (error) {
        console.error('Error serving index.html:', error);
        next(error);
      }
    });
  });

  // 404 handler for unmatched API routes
  app.use((req: Request, res: Response) => {
    if (req.path.startsWith("/api/")) {
      return res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.path}` });
    }
    // For non-API routes, just return 404
    res.status(404).send('Not Found');
  });

  // Global error handler (must be last)
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    const isApiRoute = req.path.startsWith("/api/");
    const errorDetails = {
      path: req.path,
      method: req.method,
      message: err?.message,
      code: err?.code,
      status: err?.status || err?.statusCode || 500,
    };
    
    console.error('❌ Express Error:', errorDetails);
    if (err?.stack) console.error('Stack:', err.stack);
    
    // Avoid double responses
    if (res.headersSent) {
      return next(err);
    }

    const statusCode = err.status || err.statusCode || 500;
    const isProduction = process.env.NODE_ENV === 'production';
    
    if (isApiRoute) {
      return res.status(statusCode).json({
        success: false,
        message: isProduction && statusCode === 500 
          ? 'Internal server error' 
          : err.message || 'An error occurred',
        ...(isProduction ? {} : { error: err.stack }),
      });
    }

    // For non-API errors, send HTML error page
    res.status(statusCode).send(`
      <!DOCTYPE html>
      <html>
      <head><title>Error</title></head>
      <body><h1>${statusCode} Error</h1><p>${err.message || 'An error occurred'}</p></body>
      </html>
    `);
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
