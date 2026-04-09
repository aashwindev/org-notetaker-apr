import { Link, useLocation } from "wouter";
import { useListNotes, useGetNoteStats, useCreateNote } from "@workspace/api-client-react";
import { Plus, Settings, Sun, Moon, Search, FileText, CheckCircle2, Clock, ListTodo } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function Sidebar() {
  const { data: notes, isLoading: isLoadingNotes } = useListNotes();
  const { data: stats, isLoading: isLoadingStats } = useGetNoteStats();
  const createNote = useCreateNote();
  const [, setLocation] = useLocation();
  const { theme, setTheme } = useTheme();
  const [location] = useLocation();

  const handleNewNote = () => {
    createNote.mutate(
      { data: { title: "Untitled Note", content: "" } },
      {
        onSuccess: (note) => {
          setLocation(`/notes/${note.id}`);
        },
      }
    );
  };

  return (
    <div className="w-64 border-r border-border bg-sidebar flex flex-col h-[100dvh]">
      <div className="p-4 border-b border-border flex items-center justify-between">
        <h1 className="font-semibold text-lg flex items-center gap-2 text-sidebar-foreground">
          <FileText className="w-5 h-5 text-primary" />
          Notepane
        </h1>
        <Button variant="ghost" size="icon" onClick={() => setTheme(theme === "light" ? "dark" : "light")} className="h-8 w-8 text-sidebar-foreground">
          {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </Button>
      </div>

      <div className="p-3">
        <Button onClick={handleNewNote} className="w-full justify-start gap-2 shadow-none" disabled={createNote.isPending}>
          <Plus className="w-4 h-4" />
          New Note
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 pt-0 space-y-1">
        <div className="text-xs font-semibold text-sidebar-foreground/50 uppercase tracking-wider mb-2 px-2 mt-4">
          All Notes
        </div>
        {isLoadingNotes ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full rounded-md" />
            ))}
          </div>
        ) : (
          notes?.map((note) => (
            <Link
              key={note.id}
              href={`/notes/${note.id}`}
              className={`block px-3 py-2 rounded-md text-sm transition-colors ${
                location === `/notes/${note.id}`
                  ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                  : "text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              }`}
            >
              <div className="truncate">{note.title || "Untitled"}</div>
              <div className="text-xs text-sidebar-foreground/50 mt-1 flex items-center gap-1.5">
                <ListTodo className="w-3 h-3" /> {note.taskCount} tasks
              </div>
            </Link>
          ))
        )}
      </div>

      <div className="p-4 border-t border-border bg-sidebar/50">
        <div className="text-xs font-semibold text-sidebar-foreground/50 uppercase tracking-wider mb-3">
          Overview
        </div>
        {isLoadingStats ? (
          <Skeleton className="h-16 w-full" />
        ) : stats ? (
          <div className="grid grid-cols-3 gap-2">
            <div className="flex flex-col items-center p-2 bg-sidebar-accent/50 rounded-md">
              <span className="text-xs text-sidebar-foreground/60 mb-1 flex items-center gap-1"><ListTodo className="w-3 h-3"/> To Do</span>
              <span className="font-semibold text-sm">{stats.totalTodo}</span>
            </div>
            <div className="flex flex-col items-center p-2 bg-amber-500/10 rounded-md">
              <span className="text-xs text-amber-600 dark:text-amber-400 mb-1 flex items-center gap-1"><Clock className="w-3 h-3"/> Doing</span>
              <span className="font-semibold text-sm text-amber-700 dark:text-amber-500">{stats.totalInProgress}</span>
            </div>
            <div className="flex flex-col items-center p-2 bg-green-500/10 rounded-md">
              <span className="text-xs text-green-600 dark:text-green-400 mb-1 flex items-center gap-1"><CheckCircle2 className="w-3 h-3"/> Done</span>
              <span className="font-semibold text-sm text-green-700 dark:text-green-500">{stats.totalDone}</span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-[100dvh] bg-background text-foreground overflow-hidden">
      <Sidebar />
      <main className="flex-1 flex overflow-hidden">{children}</main>
    </div>
  );
}
