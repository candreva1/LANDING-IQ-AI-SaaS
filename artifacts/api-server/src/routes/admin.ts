import { Router, type IRouter } from "express";
import { GetAdminAuthStatusResponse } from "@workspace/api-zod";
import {
  getCurrentUser,
  requireAuth,
  requireRole,
  requireUser,
} from "../middlewares/requireAuth";

const router: IRouter = Router();

router.use("/admin", requireAuth, requireUser, requireRole("ADMIN"));

router.get("/admin/auth-status", (_req, res): void => {
  const user = getCurrentUser(res);
  res.json(
    GetAdminAuthStatusResponse.parse({
      userId: user.id,
      role: user.role,
      authorized: true,
    }),
  );
});

export default router;