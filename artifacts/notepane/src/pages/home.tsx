import { Layout } from "@/components/layout";
import { useParams, useLocation } from "wouter";
import { useGetNote, useUpdateNote, useListTasks, useCreateTask, useUpdateTask, useDeleteTask, useDeleteNote, getGetNoteQueryKey, getListTasksQueryKey, getGetNoteStatsQueryKey, getListNotesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, useRef, useCallback } from "react";
import { useDebounce } from "@/hooks/use-debounce";
import { Skeleton } from "@/components/ui/skeleton";
import { Mic, MicOff, AlignLeft, CheckSquare, Settings2, GripVertical, CalendarIcon, UserIcon, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";

export default function Home() {
  const params = useParams();
  const id = params.id ? parseInt(params.id, 10) : undefined;
  
  if (!id) {
    return (
      <Layout>
        <div className="flex-1 flex items-center justify-center text-muted-foreground bg-muted/20">
          <div className="text-center max-w-sm">
            <CheckSquare className="w-12 h-12 mx-auto mb-4 text-muted-foreground/30" />
            <h2 className="text-xl font-medium text-foreground mb-2">Select a note</h2>
            <p className="text-sm">Choose a note from the sidebar or create a new one to start writing and capturing tasks.</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <NoteWorkspace id={id} />
    </Layout>
  );
}

function NoteWorkspace({ id }: { id: number }) {
  const queryClient = useQueryClient();
  const { data: note, isLoading } = useGetNote(id);
  const { data: tasks = [] } = useListTasks({ noteId: id });
  const [, setLocation] = useLocation();
  
  const updateNote = useUpdateNote();
  const deleteNoteMutation = useDeleteNote();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const initializedForId = useRef<number | null>(null);
  const lastSaved = useRef({ title: "", content: "" });

  // Init state
  useEffect(() => {
    if (note && initializedForId.current !== id) {
      initializedForId.current = id;
      setTitle(note.title);
      setContent(note.content);
      lastSaved.current = { title: note.title, content: note.content };
    }
  }, [note, id]);

  const debouncedTitle = useDebounce(title, 500);
  const debouncedContent = useDebounce(content, 500);

  const mutateNoteRef = useRef(updateNote.mutate);
  mutateNoteRef.current = updateNote.mutate;

  const saveNote = useCallback((data: { title: string; content: string }) => {
    mutateNoteRef.current(
      { id, data },
      {
        onSuccess: (updatedNote) => {
          queryClient.setQueryData(getGetNoteQueryKey(id), (old: any) =>
            old ? { ...old, title: updatedNote.title, content: updatedNote.content } : old
          );
        }
      }
    );
  }, [id, queryClient]);

  // Auto-save
  useEffect(() => {
    if (initializedForId.current !== id) return;
    if (debouncedTitle !== lastSaved.current.title || debouncedContent !== lastSaved.current.content) {
      saveNote({ title: debouncedTitle, content: debouncedContent });
      lastSaved.current = { title: debouncedTitle, content: debouncedContent };
      syncTasks(debouncedContent);
    }
  }, [debouncedTitle, debouncedContent, id, saveNote]);

  // Task sync logic
  const syncTasks = useCallback((currentContent: string) => {
    const lines = currentContent.split('\n');
    const currentTaskTitles = lines
      .filter(line => line.startsWith('- '))
      .map(line => line.substring(2).trim())
      .filter(Boolean);

    const existingTasksMap = new Map(tasks.map(t => [t.title, t]));
    
    let sortOrder = 0;
    const handledTitles = new Set<string>();

    currentTaskTitles.forEach((taskTitle) => {
      handledTitles.add(taskTitle);
      const existing = existingTasksMap.get(taskTitle);
      if (existing) {
        if (existing.sortOrder !== sortOrder) {
          updateTask.mutate({ id: existing.id, data: { sortOrder } });
        }
      } else {
        createTask.mutate({
          data: {
            noteId: id,
            title: taskTitle,
            status: "todo",
            sortOrder
          }
        }, {
            onSuccess: () => {
                queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
                queryClient.invalidateQueries({ queryKey: getGetNoteStatsQueryKey() });
            }
        });
      }
      sortOrder++;
    });

    tasks.forEach(t => {
      if (!handledTitles.has(t.title)) {
        deleteTask.mutate({ id: t.id }, {
            onSuccess: () => {
                queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
                queryClient.invalidateQueries({ queryKey: getGetNoteStatsQueryKey() });
            }
        });
      }
    });

  }, [tasks, id, createTask, updateTask, deleteTask, queryClient]);

  const handleDelete = () => {
    deleteNoteMutation.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListNotesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetNoteStatsQueryKey() });
        setLocation("/");
      }
    });
  };

  if (isLoading && initializedForId.current !== id) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Skeleton className="w-[400px] h-[300px]" />
      </div>
    );
  }

  return (
    <div className="flex-1 flex overflow-hidden divide-x divide-border">
      {/* LEFT PANE */}
      <div className="flex-1 flex flex-col min-w-[300px] bg-background">
        <div className="h-14 border-b border-border flex items-center px-4 justify-between shrink-0">
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <AlignLeft className="w-4 h-4" />
            Editor
          </div>
          <div className="flex items-center gap-2">
            <VoiceInput onTranscript={(text) => {
              const sentences = text.split(/(?<=[.!?])\s+/);
              const actionWords = ["need to", "should", "will", "follow up", "send", "review", "assign", "schedule", "make sure"];
              
              const processedLines = sentences.map(s => {
                const lower = s.toLowerCase();
                const isAction = actionWords.some(w => lower.includes(w));
                return isAction ? `- ${s}` : s;
              }).join('\n');

              setContent(prev => prev ? `${prev}\n${processedLines}` : processedLines);
            }} />
            <Button variant="ghost" size="icon" onClick={handleDelete} className="text-muted-foreground hover:text-destructive transition-colors">
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-6 lg:p-10 flex flex-col gap-6">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Note Title"
            className="text-4xl font-bold bg-transparent border-none outline-none focus:ring-0 placeholder:text-muted-foreground/30 font-sans tracking-tight"
          />
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Start typing..."
            className="flex-1 bg-transparent border-none outline-none focus:ring-0 resize-none font-sans text-base leading-relaxed placeholder:text-muted-foreground/30"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const target = e.target as HTMLTextAreaElement;
                const value = target.value;
                const selectionStart = target.selectionStart;
                
                const currentLineStart = value.lastIndexOf('\n', selectionStart - 1) + 1;
                const currentLine = value.slice(currentLineStart, selectionStart);
                
                if (currentLine.startsWith('- ')) {
                  e.preventDefault();
                  if (currentLine.trim() === '-') {
                     // Empty list item, remove the prefix
                     const newValue = value.slice(0, currentLineStart) + value.slice(selectionStart);
                     setContent(newValue);
                     setTimeout(() => {
                        target.selectionStart = currentLineStart;
                        target.selectionEnd = currentLineStart;
                     }, 0);
                  } else {
                      const newValue = value.slice(0, selectionStart) + '\n- ' + value.slice(selectionStart);
                      setContent(newValue);
                      setTimeout(() => {
                        target.selectionStart = selectionStart + 3;
                        target.selectionEnd = selectionStart + 3;
                      }, 0);
                  }
                }
              }
            }}
          />
        </div>
      </div>

      {/* RIGHT PANE */}
      <div className="flex-1 flex flex-col min-w-[400px] bg-muted/10">
        <div className="h-14 border-b border-border flex items-center px-4 justify-between bg-background/50 shrink-0">
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Settings2 className="w-4 h-4" />
            Structured Output
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-6 lg:p-10">
          <StructuredView content={debouncedContent} tasks={tasks} onTaskUpdate={(taskId, data) => {
              updateTask.mutate({ id: taskId, data }, {
                  onSuccess: () => {
                      queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
                      queryClient.invalidateQueries({ queryKey: getGetNoteStatsQueryKey() });
                  }
              });
          }} />
        </div>
      </div>
    </div>
  );
}

function VoiceInput({ onTranscript }: { onTranscript: (text: string) => void }) {
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    // @ts-ignore
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        onTranscript(transcript);
        setIsRecording(false);
      };

      recognition.onerror = () => {
        setIsRecording(false);
      };

      recognition.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current = recognition;
    }
  }, [onTranscript]);

  const toggleRecording = () => {
    if (isRecording) {
      recognitionRef.current?.stop();
    } else {
      recognitionRef.current?.start();
      setIsRecording(true);
    }
  };

  if (!recognitionRef.current) return null;

  return (
    <Button 
      variant={isRecording ? "destructive" : "secondary"} 
      size="sm" 
      onClick={toggleRecording}
      className={cn("gap-2 transition-all", isRecording && "animate-pulse")}
    >
      {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
      {isRecording ? "Recording..." : "Voice Input"}
    </Button>
  );
}

function StructuredView({ content, tasks, onTaskUpdate }: { content: string, tasks: any[], onTaskUpdate: (id: number, data: any) => void }) {
  const lines = content.split('\n');
  const elements = [];

  let currentSection = "";
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    if (line.startsWith('# ')) {
      elements.push(
        <h3 key={`h-${i}`} className="text-xl font-bold mt-8 mb-4 tracking-tight first:mt-0">
          {line.substring(2)}
        </h3>
      );
    } else if (line.startsWith('- ')) {
      const taskTitle = line.substring(2).trim();
      const task = tasks.find(t => t.title === taskTitle);
      
      if (task) {
        elements.push(
          <TaskCard key={`t-${task.id}`} task={task} onUpdate={onTaskUpdate} />
        );
      } else {
        // Pending task sync
        elements.push(
           <div key={`tp-${i}`} className="opacity-50 pointer-events-none mb-2 p-3 border border-border rounded-lg bg-card">
               <Skeleton className="h-5 w-3/4 mb-2" />
           </div>
        )
      }
    } else if (line.trim() !== '') {
      elements.push(
        <p key={`p-${i}`} className="text-muted-foreground mb-4 leading-relaxed">
          {line}
        </p>
      );
    }
  }

  if (elements.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-foreground/50">
        <AlignLeft className="w-12 h-12 mb-4" />
        <p>Start typing on the left to see structured output here.</p>
      </div>
    );
  }

  return <div className="max-w-2xl mx-auto">{elements}</div>;
}

function TaskCard({ task, onUpdate }: { task: any, onUpdate: (id: number, data: any) => void }) {
  const [assignee, setAssignee] = useState(task.assignee || "");

  const statusColors = {
    todo: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-200",
    in_progress: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800 hover:bg-amber-200",
    done: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border-green-200 dark:border-green-800 hover:bg-green-200"
  };

  const statusLabels = {
    todo: "To Do",
    in_progress: "In Progress",
    done: "Done"
  };

  const cycleStatus = () => {
    const next = task.status === 'todo' ? 'in_progress' : task.status === 'in_progress' ? 'done' : 'todo';
    onUpdate(task.id, { status: next });
  };

  const handleAssigneeSubmit = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      onUpdate(task.id, { assignee: assignee || null });
      (e.target as HTMLInputElement).blur();
    }
  };

  return (
    <div className={cn(
      "group flex items-start gap-3 p-3 mb-3 border rounded-lg transition-all duration-200 relative bg-card shadow-sm hover:shadow-md",
      task.status === 'done' ? "opacity-60" : "opacity-100"
    )}>
      <div className="mt-1 cursor-grab opacity-0 group-hover:opacity-100 transition-opacity">
        <GripVertical className="w-4 h-4 text-muted-foreground" />
      </div>
      
      <button 
        onClick={() => onUpdate(task.id, { status: task.status === 'done' ? 'todo' : 'done' })}
        className={cn(
          "mt-1 w-5 h-5 rounded-full border flex items-center justify-center transition-colors shrink-0",
          task.status === 'done' 
            ? "bg-green-500 border-green-500 text-white" 
            : "border-muted-foreground/40 hover:border-primary text-transparent"
        )}
      >
        <CheckSquare className="w-3 h-3" />
      </button>

      <div className="flex-1 min-w-0">
        <p className={cn(
          "text-sm font-medium transition-all",
          task.status === 'done' ? "line-through text-muted-foreground" : "text-foreground"
        )}>
          {task.title}
        </p>
        
        <div className="flex items-center flex-wrap gap-3 mt-2">
          <button 
            onClick={cycleStatus}
            className={cn(
              "text-[10px] font-semibold px-2.5 py-0.5 rounded-full border transition-colors",
              statusColors[task.status as keyof typeof statusColors]
            )}
          >
            {statusLabels[task.status as keyof typeof statusLabels]}
          </button>
          
          <Popover>
            <PopoverTrigger asChild>
              <div className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer transition-colors bg-muted/30 px-2 py-0.5 rounded-sm">
                 <UserIcon className="w-3 h-3" />
                 {task.assignee || "Assign"}
              </div>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-3" align="start">
              <h4 className="text-sm font-medium mb-2">Assign to</h4>
              <Input 
                autoFocus
                placeholder="Name..." 
                value={assignee} 
                onChange={e => setAssignee(e.target.value)}
                onKeyDown={handleAssigneeSubmit}
                onBlur={() => onUpdate(task.id, { assignee: assignee || null })}
                className="h-8 text-sm"
              />
            </PopoverContent>
          </Popover>

          <Popover>
            <PopoverTrigger asChild>
              <div className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer transition-colors bg-muted/30 px-2 py-0.5 rounded-sm">
                 <CalendarIcon className="w-3 h-3" />
                 {task.dueDate ? format(new Date(task.dueDate), 'MMM d, yyyy') : "Due date"}
              </div>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={task.dueDate ? new Date(task.dueDate) : undefined}
                onSelect={(date) => {
                  onUpdate(task.id, { dueDate: date ? date.toISOString() : null });
                }}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </div>
      </div>
    </div>
  );
}
