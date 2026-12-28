import type { NextFunction, Request, Response } from "express";

// Enveloppe les gestionnaires async pour transmettre les erreurs au middleware final.
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    fn(req, res, next).catch(next);
  };
}

// Reponse d'erreur standard.
export function sendError(res: Response, status: number, error: string): void {
  res.status(status).json({ success: false, error });
}

// Reponse de succes standard.
export function sendOk(res: Response, data: Record<string, unknown> = {}): void {
  res.json({ success: true, ...data });
}
