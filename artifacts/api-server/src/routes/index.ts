import { Router, type IRouter } from "express";
import healthRouter from "./health";
import merchantRouter from "./merchant";
import adminRouter from "./admin";
import storeBuilderRouter from "./storeBuilder";

const router: IRouter = Router();

router.use(healthRouter);
router.use(adminRouter);
router.use(storeBuilderRouter);
router.use(merchantRouter);

export default router;
