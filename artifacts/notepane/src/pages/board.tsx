import { useListTasks, useListNotes, useUpdateTask, getListTasksQueryKey, getGetNoteStatsQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Skeleton } from "@/components/ui/skeleton";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckSquare, CalendarIcon, UserIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

export default function Board() {
  const { data: tasks = [], isLoading: isLoadingTasks } = useListTasks();
  const { data: notes = [], isLoading: isLoadingNotes } = useListNotes();
  const updateTask = useUpdateTask();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");

  if (isLoadingTasks || isLoadingNotes) {
    return (
      <Layout>
        <div className="flex-1 p-8">
          <Skeleton className="h-8 w-64 mb-8" />
          <div className="grid grid-cols-3 gap-6">
            <Skeleton className="h-96 w-full" />
            <Skeleton className="h-96 w-full" />
            <Skeleton className="h-96 w-full" />
          </div>
        </div>
      </Layout>
    );
  }

  const allAssignees = Array.from(new Set(tasks.map(t => t.assignee).filter(Boolean))) as string[];

  const filteredTasks = tasks.filter(task => {
    if (statusFilter !== "all" && task.status !== statusFilter) return false;
    if (assigneeFilter !== "all" && task.assignee !== assigneeFilter) return false;
    return true;
  });

  const todoTasks = filteredTasks.filter(t => t.status === "todo");
  const inProgressTasks = filteredTasks.filter(t => t.status === "in_progress");
  const doneTasks = filteredTasks.filter(t => t.status === "done");

  const cycleStatus = (id: number, currentStatus: string) => {
    const next = currentStatus === 'todo' ? 'in_progress' : currentStatus === 'in_progress' ? 'done' : 'todo';
    updateTask.mutate({ id, data: { status: next } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetNoteStatsQueryKey() });
      }
    });
  };

  const Column = ({ title, tasksCol }: { title: string, tasksCol: typeof tasks }) => (
    <div className="flex-1 flex flex-col bg-muted/10 rounded-xl border border-border p-4 overflow-hidden">
      <div className="font-semibold text-lg mb-4 flex items-center justify-between">
        {title}
        <span className="text-sm font-normal text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{tasksCol.length}</span>
      </div>
      <div className="flex-1 overflow-y-auto space-y-4 pr-2 pb-4">
        {tasksCol.map((task, i) => {
          const note = notes.find(n => n.id === task.noteId);
          // deterministic tilt between -2 and 2 degrees
          const tilt = (task.id * 7 % 5) - 2;
          
          return (
            <div 
              key={task.id}
              className={cn(
                "p-4 rounded-md shadow-sm border transition-all duration-200 hover:shadow-md cursor-pointer relative group",
                "bg-[#fdfbf7] dark:bg-[#2c2b29] border-[#e8e4db] dark:border-[#403e3b]"
              )}
              style={{ transform: `rotate(${tilt}deg)` }}
              onClick={() => cycleStatus(task.id, task.status)}
            >
              <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="bg-background/80 backdrop-blur-sm px-2 py-1 rounded text-xs border shadow-sm">
                  Click to cycle
                </div>
              </div>
              <h4 className="font-medium mb-3 text-foreground leading-snug">{task.title}</h4>
              <div className="space-y-2 mt-auto">
                {note && (
                  <div className="text-xs text-muted-foreground flex items-center gap-1.5 truncate">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary/50 shrink-0"></span>
                    {note.title || "Untitled"}
                  </div>
                )}
                <div className="flex items-center gap-3 pt-2 border-t border-border/50">
                  <div className="flex items-center gap-1 text-xs text-muted-foreground bg-muted/30 px-1.5 py-0.5 rounded">
                     <UserIcon className="w-3 h-3" />
                     {task.assignee || "Unassigned"}
                  </div>
                  {task.dueDate && (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground bg-muted/30 px-1.5 py-0.5 rounded">
                      <CalendarIcon className="w-3 h-3" />
                      {format(new Date(task.dueDate), 'MMM d')}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <Layout>
      <div className="flex flex-col flex-1 h-full overflow-hidden bg-background">
        <div className="p-6 lg:p-8 pb-4 shrink-0 border-b border-border bg-card">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-3xl font-bold tracking-tight">Board</h1>
          </div>
          <div className="flex items-center gap-4">
            <select 
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="text-sm bg-background border border-border rounded-md px-3 py-1.5 outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="all">All Statuses</option>
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="done">Done</option>
            </select>
            <select
              value={assigneeFilter}
              onChange={e => setAssigneeFilter(e.target.value)}
              className="text-sm bg-background border border-border rounded-md px-3 py-1.5 outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="all">All Assignees</option>
              {allAssignees.map(a => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
        </div>
        
        <div className="flex-1 flex gap-6 p-6 lg:p-8 overflow-hidden bg-muted/5">
          <Column title="To Do" tasksCol={todoTasks} />
          <Column title="In Progress" tasksCol={inProgressTasks} />
          <Column title="Done" tasksCol={doneTasks} />
        </div>
      </div>
    </Layout>
  );
}
