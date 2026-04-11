import { Router, type IRouter } from "express";
import healthRouter from "./health";
import notesRouter from "./notes";
import tasksRouter from "./tasks";
import openaiRouter from "./openai";

const router: IRouter = Router();

router.use(healthRouter);
router.use(notesRouter);
router.use(tasksRouter);
router.use(openaiRouter);

export default router;
