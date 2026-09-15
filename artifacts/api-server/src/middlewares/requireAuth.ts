import { getAuth } from "@clerk/express";
import type { NextFunction, Request, Response } from "express";
import type { User } from "@workspace/db";
import { getOrCreateUser } from "../lib/currentUser";
import { isRoleAllowed } from "./authorization";

export type AuthenticatedRequestContext = {
  clerkUserId: string;
  user?: User;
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

export function getCurrentUser(res: Response): User {
  const user = (res.locals.auth as AuthenticatedRequestContext).user;
  if (!user) throw new Error("Current user was not loaded");
  return user;
}

export function requireUser(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  const context = res.locals.auth as AuthenticatedRequestContext;

  void getOrCreateUser(context.clerkUserId)
    .then((user) => {
      context.user = user;
      if (user.status === "suspended") {
        res.status(403).json({ error: "Account suspended" });
        return;
      }
      next();
    })
    .catch(next);
}

export function requireRole(...roles: User["role"][]) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    const user = (res.locals.auth as AuthenticatedRequestContext).user;
    if (!user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    if (!isRoleAllowed(user.role, roles)) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    next();
  };
}