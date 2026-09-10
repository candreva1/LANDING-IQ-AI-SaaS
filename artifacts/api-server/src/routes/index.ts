import { Router, type IRouter } from "express";
import healthRouter from "./health";
import merchantRouter from "./merchant";

const router: IRouter = Router();

router.use(healthRouter);
router.use(merchantRouter);

export default router;
