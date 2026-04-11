import { Link, useLocation } from "wouter";
import { 
  useListNotes, useGetNoteStats, useCreateNote, 
  useListTasks, useUpdateTask, getListTasksQueryKey, getGetNoteStatsQueryKey,
  useCreateOpenaiConversation, useListOpenaiConversations, useGetOpenaiConversation,
  OpenaiMessage
} from "@workspace/api-client-react";
import { 
  Plus, Sun, Moon, FileText, CheckCircle2, Clock, ListTodo, 
  LayoutDashboard, Calendar as CalendarIcon, History, Bot, X, CheckSquare, UserIcon, Send
} from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Input } from "@/components/ui/input";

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

  const navItems = [
    { label: "Notes", icon: <FileText className="w-4 h-4" />, href: "/" },
    { label: "Board", icon: <LayoutDashboard className="w-4 h-4" />, href: "/board" },
    { label: "Calendar", icon: <CalendarIcon className="w-4 h-4" />, href: "/calendar" },
    { label: "Timeline", icon: <History className="w-4 h-4" />, href: "/timeline" },
  ];

  const isNoteRoute = location === "/" || location.startsWith("/notes/");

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

      <div className="px-3 pb-3 border-b border-border mb-3 space-y-1">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors",
              (item.href === "/" ? isNoteRoute : location === item.href)
                ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                : "text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
            )}
          >
            {item.icon}
            {item.label}
          </Link>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-3 pt-0 space-y-1">
        <div className="text-xs font-semibold text-sidebar-foreground/50 uppercase tracking-wider mb-2 px-2">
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
              className={cn(
                "block px-3 py-2 rounded-md text-sm transition-colors",
                location === `/notes/${note.id}`
                  ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                  : "text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}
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

function TasksPane({ open, onClose }: { open: boolean, onClose: () => void }) {
  const { data: tasks = [], isLoading: isLoadingTasks } = useListTasks();
  const { data: notes = [] } = useListNotes();
  const updateTask = useUpdateTask();
  const queryClient = useQueryClient();

  const cycleStatus = (id: number, currentStatus: string) => {
    const next = currentStatus === 'todo' ? 'in_progress' : currentStatus === 'in_progress' ? 'done' : 'todo';
    updateTask.mutate({ id, data: { status: next } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetNoteStatsQueryKey() });
      }
    });
  };

  const todoTasks = tasks.filter(t => t.status === "todo");
  const inProgressTasks = tasks.filter(t => t.status === "in_progress");
  const doneTasks = tasks.filter(t => t.status === "done");

  const TaskList = ({ title, list }: { title: string, list: typeof tasks }) => (
    <div className="mb-6">
      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">{title} ({list.length})</h3>
      <div className="space-y-2">
        {list.map(task => {
          const note = notes.find(n => n.id === task.noteId);
          return (
            <div key={task.id} className={cn(
              "p-3 rounded-lg border bg-card transition-all",
              task.status === 'done' ? "opacity-60" : ""
            )}>
              <div className="flex gap-3">
                <button 
                  onClick={() => cycleStatus(task.id, task.status)}
                  className={cn(
                    "mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors",
                    task.status === 'done' ? "bg-green-500 border-green-500 text-white" : "border-muted-foreground/40 hover:border-primary text-transparent"
                  )}
                >
                  <CheckSquare className="w-2.5 h-2.5" />
                </button>
                <div className="flex-1 min-w-0">
                  <p className={cn("text-sm font-medium leading-snug", task.status === 'done' && "line-through text-muted-foreground")}>{task.title}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    {note && <div className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded truncate max-w-[100px]">{note.title || "Untitled"}</div>}
                    {task.assignee && <div className="flex items-center gap-1 text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded"><UserIcon className="w-2.5 h-2.5"/>{task.assignee}</div>}
                    {task.dueDate && <div className="flex items-center gap-1 text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded"><CalendarIcon className="w-2.5 h-2.5"/>{format(new Date(task.dueDate), 'MMM d')}</div>}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  );

  return (
    <div className={cn(
      "fixed top-0 right-0 bottom-0 w-80 bg-background border-l border-border shadow-2xl z-50 transform transition-transform duration-300 ease-in-out flex flex-col",
      open ? "translate-x-0" : "translate-x-full"
    )}>
      <div className="h-14 border-b border-border flex items-center justify-between px-4 shrink-0 bg-card">
        <h2 className="font-semibold flex items-center gap-2"><ListTodo className="w-4 h-4 text-primary" /> Tasks</h2>
        <Button variant="ghost" size="icon" onClick={onClose}><X className="w-4 h-4" /></Button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        {isLoadingTasks ? (
          <div className="space-y-4"><Skeleton className="h-20 w-full" /><Skeleton className="h-20 w-full" /></div>
        ) : (
          <>
            {todoTasks.length > 0 && <TaskList title="To Do" list={todoTasks} />}
            {inProgressTasks.length > 0 && <TaskList title="In Progress" list={inProgressTasks} />}
            {doneTasks.length > 0 && <TaskList title="Done" list={doneTasks} />}
            {tasks.length === 0 && <div className="text-center text-muted-foreground mt-10">No tasks found.</div>}
          </>
        )}
      </div>
    </div>
  );
}

function ChatPane({ open, onClose }: { open: boolean, onClose: () => void }) {
  const { data: convos = [] } = useListOpenaiConversations();
  const createConvo = useCreateOpenaiConversation();
  const [activeConvoId, setActiveConvoId] = useState<number | null>(null);
  const [messages, setMessages] = useState<OpenaiMessage[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Initialize convo
  useEffect(() => {
    if (open && !activeConvoId && convos.length > 0) {
      setActiveConvoId(convos[0].id);
    } else if (open && !activeConvoId && convos.length === 0 && !createConvo.isPending) {
      createConvo.mutate({ data: { title: "Chat" } }, {
        onSuccess: (res) => setActiveConvoId(res.id)
      });
    }
  }, [open, convos, activeConvoId, createConvo]);

  // Load messages
  const { data: convoDetail } = useGetOpenaiConversation(activeConvoId!, { query: { enabled: !!activeConvoId } });
  
  useEffect(() => {
    if (convoDetail?.messages && !isStreaming) {
      setMessages(convoDetail.messages);
    }
  }, [convoDetail?.messages, isStreaming]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isStreaming]);

  const sendMessage = async () => {
    if (!input.trim() || !activeConvoId || isStreaming) return;
    
    const userMsg: OpenaiMessage = { id: Date.now(), conversationId: activeConvoId, role: "user", content: input, createdAt: new Date().toISOString() };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setIsStreaming(true);

    const assistantMsgId = Date.now() + 1;
    let accumulated = "";

    setMessages(prev => [...prev, { id: assistantMsgId, conversationId: activeConvoId, role: "assistant", content: "", createdAt: new Date().toISOString() }]);

    try {
      const res = await fetch(`/api/openai/conversations/${activeConvoId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: userMsg.content })
      });

      if (!res.ok) throw new Error("Failed to send");
      
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      
      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          
          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");
          
          for (const line of lines) {
            if (line.startsWith("data: ") && line !== "data: [DONE]") {
              try {
                const data = JSON.parse(line.slice(6));
                if (data.done) {
                  // Done
                } else if (data.content) {
                  accumulated += data.content;
                  setMessages(prev => prev.map(m => m.id === assistantMsgId ? { ...m, content: accumulated } : m));
                }
              } catch (e) {}
            }
          }
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsStreaming(false);
    }
  };

  return (
    <div className={cn(
      "fixed top-0 right-0 bottom-0 w-[400px] bg-background border-l border-border shadow-2xl z-50 transform transition-transform duration-300 ease-in-out flex flex-col",
      open ? "translate-x-0" : "translate-x-full"
    )}>
      <div className="h-14 border-b border-border flex items-center justify-between px-4 shrink-0 bg-card">
        <h2 className="font-semibold flex items-center gap-2"><Bot className="w-4 h-4 text-primary" /> Assistant</h2>
        <Button variant="ghost" size="icon" onClick={onClose}><X className="w-4 h-4" /></Button>
      </div>
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4" ref={scrollRef}>
        {messages.length === 0 && (
          <div className="text-center text-muted-foreground mt-10">How can I help you today?</div>
        )}
        {messages.map(msg => (
          <div key={msg.id} className={cn("flex flex-col max-w-[85%]", msg.role === 'user' ? "ml-auto" : "mr-auto")}>
            <div className={cn(
              "px-3 py-2 rounded-2xl text-sm whitespace-pre-wrap",
              msg.role === 'user' ? "bg-primary text-primary-foreground rounded-tr-sm" : "bg-muted rounded-tl-sm text-foreground"
            )}>
              {msg.content}
            </div>
          </div>
        ))}
        {isStreaming && messages.length > 0 && messages[messages.length-1].role === 'user' && (
           <div className="mr-auto px-3 py-2 bg-muted rounded-2xl rounded-tl-sm text-sm">
              <span className="animate-pulse">...</span>
           </div>
        )}
      </div>
      <div className="p-4 border-t border-border bg-card">
        <div className="flex gap-2">
          <Input 
            value={input} 
            onChange={e => setInput(e.target.value)} 
            onKeyDown={e => e.key === 'Enter' && sendMessage()}
            placeholder="Ask about notes or tasks..."
            disabled={isStreaming}
          />
          <Button size="icon" onClick={sendMessage} disabled={isStreaming || !input.trim()}>
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [tasksOpen, setTasksOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  return (
    <div className="flex h-[100dvh] bg-background text-foreground overflow-hidden relative">
      <Sidebar />
      <main className="flex-1 flex overflow-hidden relative">{children}</main>
      
      {/* Floating Buttons */}
      <div className="fixed bottom-6 right-6 flex flex-col gap-3 z-40">
        <Button 
          size="icon" 
          className="h-12 w-12 rounded-full shadow-lg hover:shadow-xl transition-shadow bg-background text-foreground border border-border"
          onClick={() => { setTasksOpen(!tasksOpen); setChatOpen(false); }}
        >
          <ListTodo className="w-5 h-5" />
        </Button>
        <Button 
          size="icon" 
          className="h-12 w-12 rounded-full shadow-lg hover:shadow-xl transition-shadow bg-primary text-primary-foreground"
          onClick={() => { setChatOpen(!chatOpen); setTasksOpen(false); }}
        >
          <Bot className="w-5 h-5" />
        </Button>
      </div>

      <TasksPane open={tasksOpen} onClose={() => setTasksOpen(false)} />
      <ChatPane open={chatOpen} onClose={() => setChatOpen(false)} />
    </div>
  );
}
