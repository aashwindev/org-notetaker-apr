import { Link, useLocation } from "wouter";
import { 
  useListNotes, useGetNoteStats, useCreateNote, 
  useListTasks, useUpdateTask, getListTasksQueryKey, getGetNoteStatsQueryKey,
  useCreateOpenaiConversation, useListOpenaiConversations, useGetOpenaiConversation,
  OpenaiMessage
} from "@workspace/api-client-react";
import { 
  Plus, Sun, Moon, FileText, CheckCircle2, Clock, ListTodo, 
  LayoutDashboard, Calendar as CalendarIcon, History, Bot, X, CheckSquare, UserIcon, Send,
  Mic, MicOff, AlertTriangle
} from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useState, useRef, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Input } from "@/components/ui/input";
import { MeetingAgendaDialog } from "@/components/meeting-agenda-dialog";
import { getListNotesQueryKey } from "@workspace/api-client-react";

export function Sidebar() {
  const { data: notes, isLoading: isLoadingNotes } = useListNotes();
  const { data: stats, isLoading: isLoadingStats } = useGetNoteStats();
  const createNote = useCreateNote();
  const [, setLocation] = useLocation();
  const { theme, setTheme } = useTheme();
  const [location] = useLocation();
  const queryClient = useQueryClient();

  const [agendaOpen, setAgendaOpen] = useState(false);
  const pendingNoteRef = useRef<{ id: number } | null>(null);

  const navItems = [
    { label: "Notes", icon: <FileText className="w-4 h-4" />, href: "/" },
    { label: "Board", icon: <LayoutDashboard className="w-4 h-4" />, href: "/board" },
    { label: "Calendar", icon: <CalendarIcon className="w-4 h-4" />, href: "/calendar" },
    { label: "Timeline", icon: <History className="w-4 h-4" />, href: "/timeline" },
  ];

  const isNoteRoute = location === "/" || location.startsWith("/notes/");

  const handleNewNote = () => {
    createNote.mutate(
      { data: { title: "Untitled Meeting", content: "" } },
      {
        onSuccess: (note) => {
          pendingNoteRef.current = { id: note.id };
          queryClient.invalidateQueries({ queryKey: getListNotesQueryKey() });
          setAgendaOpen(true);
        },
      }
    );
  };

  const handleAgendaConfirm = (attendees: string[], agendaItems: string[], prependContent: string) => {
    setAgendaOpen(false);
    if (!pendingNoteRef.current) return;
    const noteId = pendingNoteRef.current.id;
    pendingNoteRef.current = null;

    if (prependContent) {
      import("@workspace/api-client-react").then(({ useUpdateNote: _ }) => {
        fetch(`/api/notes/${noteId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: attendees.length > 0 ? `Meeting with ${attendees.join(", ")}` : "Untitled Meeting",
            content: prependContent,
          }),
        }).then(() => {
          queryClient.invalidateQueries({ queryKey: getListNotesQueryKey() });
        });
      });
    }
    setLocation(`/notes/${noteId}`);
  };

  const handleAgendaClose = () => {
    setAgendaOpen(false);
    if (pendingNoteRef.current) {
      setLocation(`/notes/${pendingNoteRef.current.id}`);
      pendingNoteRef.current = null;
    }
  };

  return (
    <>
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

      <MeetingAgendaDialog
        open={agendaOpen}
        onClose={handleAgendaClose}
        onConfirm={handleAgendaConfirm}
      />
    </>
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
  const createConvoMutateRef = useRef(createConvo.mutate);
  createConvoMutateRef.current = createConvo.mutate;
  const createConvoPendingRef = useRef(createConvo.isPending);
  createConvoPendingRef.current = createConvo.isPending;

  useEffect(() => {
    if (!open) return;
    if (activeConvoId) return;
    if (convos.length > 0) {
      setActiveConvoId(convos[0].id);
    } else if (!createConvoPendingRef.current) {
      createConvoMutateRef.current({ data: { title: "Chat" } }, {
        onSuccess: (res) => setActiveConvoId(res.id)
      });
    }
  }, [open, convos.length, activeConvoId]);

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
                  // done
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

// Meeting listener: continuous speech recognition that tracks what's been said
// and compares against agenda items
interface MeetingListenerProps {
  agendaItems: string[];
  noteContent: string;
  meetingStartTime: Date | null;
  onStop: () => void;
}

function MeetingListener({ agendaItems, noteContent, meetingStartTime, onStop }: MeetingListenerProps) {
  const [coveredTopics, setCoveredTopics] = useState<Set<string>>(new Set());
  const [showWarning, setShowWarning] = useState(false);
  const [minutesLeft, setMinutesLeft] = useState<number | null>(null);
  const [transcript, setTranscript] = useState("");
  const recognitionRef = useRef<any>(null);
  const warningFiredRef = useRef(false);

  // Assume 1-hour meetings
  const MEETING_DURATION_MS = 60 * 60 * 1000;
  const WARNING_THRESHOLD_MS = MEETING_DURATION_MS - 15 * 60 * 1000; // 45 min in

  useEffect(() => {
    if (!meetingStartTime) return;
    const interval = setInterval(() => {
      const elapsed = Date.now() - meetingStartTime.getTime();
      const remaining = MEETING_DURATION_MS - elapsed;
      const minsLeft = Math.max(0, Math.ceil(remaining / 60000));
      setMinutesLeft(minsLeft);

      if (elapsed >= WARNING_THRESHOLD_MS && !warningFiredRef.current) {
        warningFiredRef.current = true;
        setShowWarning(true);
      }
    }, 10000); // check every 10s
    return () => clearInterval(interval);
  }, [meetingStartTime]);

  // Detect covered topics from transcript + note content
  useEffect(() => {
    const combined = (transcript + " " + noteContent).toLowerCase();
    const covered = new Set<string>();
    for (const item of agendaItems) {
      const words = item.toLowerCase().split(/\s+/).filter(w => w.length > 3);
      const matchCount = words.filter(w => combined.includes(w)).length;
      if (words.length > 0 && matchCount / words.length >= 0.5) {
        covered.add(item);
      }
    }
    setCoveredTopics(covered);
  }, [transcript, noteContent, agendaItems]);

  // Continuous recognition
  useEffect(() => {
    // @ts-ignore
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (event: any) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          setTranscript(prev => prev + " " + event.results[i][0].transcript);
        } else {
          interim += event.results[i][0].transcript;
        }
      }
    };

    rec.onerror = () => {};
    rec.onend = () => {
      // Restart if still active
      try { rec.start(); } catch (e) {}
    };

    recognitionRef.current = rec;
    try { rec.start(); } catch (e) {}

    return () => {
      try { rec.stop(); } catch (e) {}
    };
  }, []);

  const uncoveredItems = agendaItems.filter(item => !coveredTopics.has(item));

  if (!showWarning || uncoveredItems.length === 0) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[480px] max-w-[90vw]">
      <div className="bg-amber-50 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-700 rounded-xl shadow-xl p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-amber-800 dark:text-amber-200 text-sm">
                {minutesLeft !== null ? `${minutesLeft} min left` : "Running out of time"} — these topics haven't been covered:
              </p>
              <ul className="mt-2 space-y-1">
                {uncoveredItems.map(item => (
                  <li key={item} className="text-sm text-amber-700 dark:text-amber-300 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <button
            onClick={() => setShowWarning(false)}
            className="text-amber-500 hover:text-amber-700 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export { MeetingListener };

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
