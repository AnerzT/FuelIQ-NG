import type { Request, Response, NextFunction } from "express";

export type AsyncRouteHandler = (
  req: Request,
  res: Response,
  next?: NextFunction
) => Promise<any> | void;

export function asyncHandler(fn: AsyncRouteHandler) {
  return (req: Request, res: Response, next: NextFunction) => {
    return Promise.resolve(fn(req, res, next)).catch((error: any) => {
      console.error("Route handler error:", error);
      next(error);
    });
  };
}

export function wrapAsync(fn: AsyncRouteHandler): AsyncRouteHandler {
  return asyncHandler(fn) as AsyncRouteHandler;
}
