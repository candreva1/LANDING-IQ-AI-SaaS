import { getAuth } from "@clerk/express";
import type { NextFunction, Request, Response } from "express";

export type AuthenticatedRequestContext = {
  clerkUserId: string;
};

export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const auth = getAuth(req);
  const clerkUserId = auth?.userId;

  if (!clerkUserId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  res.locals.auth = { clerkUserId } satisfies AuthenticatedRequestContext;
  next();
}

export function getClerkUserId(res: Response): string {
  return (res.locals.auth as AuthenticatedRequestContext).clerkUserId;
}