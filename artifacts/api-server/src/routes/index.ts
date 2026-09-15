import { Router, type IRouter } from "express";
import healthRouter from "./health";
import merchantRouter from "./merchant";
import adminRouter from "./admin";
import adminDashboardRouter from "./adminDashboard";
import storeBuilderRouter from "./storeBuilder";
import { pageEngineRouter, publicPageRouter } from "./pageEngine";
import { aiRouter, publicAiRouter } from "./ai";

const router: IRouter = Router();

router.use(healthRouter);
router.use(publicPageRouter);
router.use(publicAiRouter);
router.use(adminRouter);
router.use(adminDashboardRouter);
router.use(storeBuilderRouter);
router.use(pageEngineRouter);
router.use(aiRouter);
router.use(merchantRouter);

export default router;
