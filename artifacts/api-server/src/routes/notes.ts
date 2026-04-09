import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, notesTable, tasksTable } from "@workspace/db";
import {
  CreateNoteBody,
  UpdateNoteBody,
  UpdateNoteParams,
  DeleteNoteParams,
  GetNoteParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/notes/stats", async (req, res): Promise<void> => {
  const [stats] = await db
    .select({
      totalNotes: sql<number>`count(distinct ${notesTable.id})::int`,
      totalTasks: sql<number>`count(${tasksTable.id})::int`,
      totalTodo: sql<number>`count(case when ${tasksTable.status} = 'todo' then 1 end)::int`,
      totalInProgress: sql<number>`count(case when ${tasksTable.status} = 'in_progress' then 1 end)::int`,
      totalDone: sql<number>`count(case when ${tasksTable.status} = 'done' then 1 end)::int`,
    })
    .from(notesTable)
    .leftJoin(tasksTable, eq(tasksTable.noteId, notesTable.id));

  res.json(stats ?? { totalNotes: 0, totalTasks: 0, totalTodo: 0, totalInProgress: 0, totalDone: 0 });
});

router.get("/notes", async (_req, res): Promise<void> => {
  const notes = await db
    .select({
      id: notesTable.id,
      title: notesTable.title,
      content: notesTable.content,
      createdAt: notesTable.createdAt,
      updatedAt: notesTable.updatedAt,
      taskCount: sql<number>`count(${tasksTable.id})::int`,
      todoCount: sql<number>`count(case when ${tasksTable.status} = 'todo' then 1 end)::int`,
      inProgressCount: sql<number>`count(case when ${tasksTable.status} = 'in_progress' then 1 end)::int`,
      doneCount: sql<number>`count(case when ${tasksTable.status} = 'done' then 1 end)::int`,
    })
    .from(notesTable)
    .leftJoin(tasksTable, eq(tasksTable.noteId, notesTable.id))
    .groupBy(notesTable.id)
    .orderBy(notesTable.updatedAt);

  res.json(notes);
});

router.post("/notes", async (req, res): Promise<void> => {
  const parsed = CreateNoteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [note] = await db.insert(notesTable).values(parsed.data).returning();
  res.status(201).json({
    ...note,
    taskCount: 0,
    todoCount: 0,
    inProgressCount: 0,
    doneCount: 0,
  });
});

router.get("/notes/:id", async (req, res): Promise<void> => {
  const params = GetNoteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [note] = await db
    .select({
      id: notesTable.id,
      title: notesTable.title,
      content: notesTable.content,
      createdAt: notesTable.createdAt,
      updatedAt: notesTable.updatedAt,
      taskCount: sql<number>`count(${tasksTable.id})::int`,
      todoCount: sql<number>`count(case when ${tasksTable.status} = 'todo' then 1 end)::int`,
      inProgressCount: sql<number>`count(case when ${tasksTable.status} = 'in_progress' then 1 end)::int`,
      doneCount: sql<number>`count(case when ${tasksTable.status} = 'done' then 1 end)::int`,
    })
    .from(notesTable)
    .leftJoin(tasksTable, eq(tasksTable.noteId, notesTable.id))
    .where(eq(notesTable.id, params.data.id))
    .groupBy(notesTable.id);

  if (!note) {
    res.status(404).json({ error: "Note not found" });
    return;
  }

  res.json(note);
});

router.put("/notes/:id", async (req, res): Promise<void> => {
  const params = UpdateNoteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateNoteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [updated] = await db
    .update(notesTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(notesTable.id, params.data.id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Note not found" });
    return;
  }

  const [note] = await db
    .select({
      id: notesTable.id,
      title: notesTable.title,
      content: notesTable.content,
      createdAt: notesTable.createdAt,
      updatedAt: notesTable.updatedAt,
      taskCount: sql<number>`count(${tasksTable.id})::int`,
      todoCount: sql<number>`count(case when ${tasksTable.status} = 'todo' then 1 end)::int`,
      inProgressCount: sql<number>`count(case when ${tasksTable.status} = 'in_progress' then 1 end)::int`,
      doneCount: sql<number>`count(case when ${tasksTable.status} = 'done' then 1 end)::int`,
    })
    .from(notesTable)
    .leftJoin(tasksTable, eq(tasksTable.noteId, notesTable.id))
    .where(eq(notesTable.id, params.data.id))
    .groupBy(notesTable.id);

  res.json(note);
});

router.delete("/notes/:id", async (req, res): Promise<void> => {
  const params = DeleteNoteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [note] = await db
    .delete(notesTable)
    .where(eq(notesTable.id, params.data.id))
    .returning();

  if (!note) {
    res.status(404).json({ error: "Note not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
