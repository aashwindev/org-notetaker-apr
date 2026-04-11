import { useState } from "react";
import { useListNotes, useListTasks } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { format } from "date-fns";
import { FileText, CheckSquare, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Timeline() {
  const { data: notes = [], isLoading: isLoadingNotes } = useListNotes();
  const { data: tasks = [], isLoading: isLoadingTasks } = useListTasks();
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");

  if (isLoadingNotes || isLoadingTasks) {
    return (
      <Layout>
        <div className="flex-1 p-8 max-w-4xl mx-auto w-full">
          <Skeleton className="h-10 w-64 mb-8" />
          <div className="space-y-6">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        </div>
      </Layout>
    );
  }

  const allAssignees = Array.from(new Set(tasks.map(t => t.assignee).filter(Boolean))) as string[];

  // Filter notes based on assignee
  let filteredNotes = [...notes];
  if (assigneeFilter !== "all") {
    // Find notes that have at least one task assigned to this person
    const noteIdsWithAssignee = new Set(
      tasks.filter(t => t.assignee === assigneeFilter).map(t => t.noteId)
    );
    filteredNotes = filteredNotes.filter(n => noteIdsWithAssignee.has(n.id));
  }

  // Sort chronologically (newest first)
  filteredNotes.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <Layout>
      <div className="flex flex-col flex-1 h-full overflow-hidden bg-background">
        <div className="p-6 lg:p-8 pb-6 shrink-0 border-b border-border bg-card">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-3xl font-bold tracking-tight">Meeting Timeline</h1>
          </div>
          <div className="flex items-center gap-4">
            <select
              value={assigneeFilter}
              onChange={e => setAssigneeFilter(e.target.value)}
              className="text-sm bg-background border border-border rounded-md px-3 py-1.5 outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="all">All People</option>
              {allAssignees.map(a => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-6 lg:p-8 bg-muted/5 relative">
          <div className="max-w-3xl mx-auto relative">
            <div className="absolute left-[39px] top-0 bottom-0 w-0.5 bg-border z-0" />
            
            <div className="space-y-8 relative z-10">
              {filteredNotes.length === 0 ? (
                <div className="pl-24 text-muted-foreground">No meetings found.</div>
              ) : (
                filteredNotes.map((note) => (
                  <div key={note.id} className="flex gap-6 items-start group">
                    <div className="w-20 shrink-0 text-right pt-2 text-xs font-semibold text-muted-foreground flex flex-col items-end">
                      <span>{format(new Date(note.createdAt), "MMM d")}</span>
                      <span className="text-muted-foreground/60 font-normal">{format(new Date(note.createdAt), "yyyy")}</span>
                    </div>
                    
                    <div className="w-4 h-4 rounded-full bg-background border-2 border-primary mt-1.5 shrink-0 shadow-sm" />
                    
                    <Link href={`/notes/${note.id}`} className="flex-1">
                      <div className="bg-card border border-border p-5 rounded-xl shadow-sm hover:shadow-md transition-all hover:border-primary/30 group-hover:-translate-y-0.5 cursor-pointer">
                        <div className="flex items-start justify-between mb-3 gap-4">
                          <h3 className="font-semibold text-lg leading-tight text-foreground">{note.title || "Untitled Meeting"}</h3>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground shrink-0 bg-muted/30 px-2 py-1 rounded-md">
                            <span className="flex items-center gap-1.5"><CheckSquare className="w-3.5 h-3.5" /> {note.todoCount} to do</span>
                            <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> {note.inProgressCount} doing</span>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                          {note.content || "No content"}
                        </p>
                      </div>
                    </Link>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
