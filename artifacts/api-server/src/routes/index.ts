import { Router, type IRouter } from "express";
import healthRouter from "./health";
import merchantRouter from "./merchant";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(adminRouter);
router.use(merchantRouter);

export default router;
