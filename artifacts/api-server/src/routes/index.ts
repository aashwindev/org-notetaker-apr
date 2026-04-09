import { Router, type IRouter } from "express";
import healthRouter from "./health";
import notesRouter from "./notes";
import tasksRouter from "./tasks";

const router: IRouter = Router();

router.use(healthRouter);
router.use(notesRouter);
router.use(tasksRouter);

export default router;
