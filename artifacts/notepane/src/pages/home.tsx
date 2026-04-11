import { Layout, MeetingListener } from "@/components/layout";
import { useParams, useLocation } from "wouter";
import { useGetNote, useUpdateNote, useListTasks, useCreateTask, useUpdateTask, useDeleteTask, useDeleteNote, getGetNoteQueryKey, getListTasksQueryKey, getGetNoteStatsQueryKey, getListNotesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, useRef, useCallback } from "react";
import { useDebounce } from "@/hooks/use-debounce";
import { Skeleton } from "@/components/ui/skeleton";
import { Mic, MicOff, AlignLeft, CheckSquare, Settings2, GripVertical, CalendarIcon, UserIcon, Trash2, PlayCircle, StopCircle, Gavel, Scale } from "lucide-react";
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
  
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [showTriggerMenu, setShowTriggerMenu] = useState(false);

  // Meeting listener state
  const [meetingActive, setMeetingActive] = useState(false);
  const [meetingStartTime, setMeetingStartTime] = useState<Date | null>(null);

  // Init state
  useEffect(() => {
    if (note && initializedForId.current !== id) {
      initializedForId.current = id;
      setTitle(note.title);
      setContent(note.content);
      lastSaved.current = { title: note.title, content: note.content };
      // Stop meeting listener when switching notes
      setMeetingActive(false);
      setMeetingStartTime(null);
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

  const syncTasks = useCallback((currentContent: string) => {
    const lines = currentContent.split('\n');
    const currentTaskTitles = lines
      .filter(line => line.startsWith('- ') && !line.startsWith('- ACTION:'))
      .map(line => line.substring(2).trim())
      .filter(Boolean);
      
    const actionTaskTitles = lines
      .filter(line => line.startsWith('- ACTION: '))
      .map(line => line.substring(9).trim())
      .filter(Boolean);

    const allTitles = [...currentTaskTitles, ...actionTaskTitles];

    const existingTasksMap = new Map(tasks.map(t => [t.title, t]));
    
    let sortOrder = 0;
    const handledTitles = new Set<string>();

    allTitles.forEach((taskTitle) => {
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
  
  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setContent(val);
    
    const sel = e.target.selectionStart;
    const currentLineStart = val.lastIndexOf('\n', sel - 1) + 1;
    const currentLine = val.slice(currentLineStart, sel);
    
    if (currentLine === '/') {
      setShowTriggerMenu(true);
    } else {
      setShowTriggerMenu(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showTriggerMenu && e.key === 'Escape') {
      setShowTriggerMenu(false);
    }
    
    if (e.key === 'Enter') {
      const target = e.target as HTMLTextAreaElement;
      const value = target.value;
      const selectionStart = target.selectionStart;
      
      const currentLineStart = value.lastIndexOf('\n', selectionStart - 1) + 1;
      const currentLine = value.slice(currentLineStart, selectionStart);
      
      if (currentLine.startsWith('- ')) {
        e.preventDefault();
        if (currentLine.trim() === '-') {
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
  };

  const insertTrigger = (prefix: string) => {
    if (!textareaRef.current) return;
    const target = textareaRef.current;
    const sel = target.selectionStart;
    
    const currentLineStart = content.lastIndexOf('\n', sel - 1) + 1;
    const newValue = content.slice(0, currentLineStart) + prefix + content.slice(sel);
    setContent(newValue);
    setShowTriggerMenu(false);
    
    setTimeout(() => {
      target.focus();
      target.selectionStart = currentLineStart + prefix.length;
      target.selectionEnd = currentLineStart + prefix.length;
    }, 0);
  };

  // Extract agenda items from content (lines under # Agenda)
  const agendaItems = (() => {
    const lines = content.split('\n');
    const agendaStart = lines.findIndex(l => l.trim() === '# Agenda');
    if (agendaStart === -1) return [];
    const items: string[] = [];
    for (let i = agendaStart + 1; i < lines.length; i++) {
      if (lines[i].startsWith('# ')) break;
      if (lines[i].startsWith('- ')) items.push(lines[i].substring(2).trim());
    }
    return items;
  })();

  const toggleMeeting = () => {
    if (meetingActive) {
      setMeetingActive(false);
      setMeetingStartTime(null);
    } else {
      setMeetingActive(true);
      setMeetingStartTime(new Date());
    }
  };

  if (isLoading && initializedForId.current !== id) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Skeleton className="w-[400px] h-[300px]" />
      </div>
    );
  }

  return (
    <>
      {/* Meeting 15-min warning listener */}
      {meetingActive && (
        <MeetingListener
          agendaItems={agendaItems}
          noteContent={debouncedContent}
          meetingStartTime={meetingStartTime}
          onStop={() => setMeetingActive(false)}
        />
      )}

      <div className="flex-1 flex overflow-hidden divide-x divide-border">
        {/* LEFT PANE */}
        <div className="flex-1 flex flex-col min-w-[300px] bg-background relative">
          <div className="h-14 border-b border-border flex items-center px-4 justify-between shrink-0">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <AlignLeft className="w-4 h-4" />
              Editor
            </div>
            <div className="flex items-center gap-2">
              {/* Meeting listener toggle */}
              <Button
                variant={meetingActive ? "destructive" : "outline"}
                size="sm"
                onClick={toggleMeeting}
                className={cn("gap-1.5 text-xs transition-all", meetingActive && "animate-pulse")}
                title={meetingActive ? "Stop meeting listener" : "Start meeting listener (tracks agenda coverage)"}
              >
                {meetingActive ? <StopCircle className="w-3.5 h-3.5" /> : <PlayCircle className="w-3.5 h-3.5" />}
                {meetingActive ? "Listening..." : "Start Meeting"}
              </Button>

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
          <div className="flex-1 overflow-y-auto p-6 lg:p-10 flex flex-col gap-6 relative">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Note Title"
              className="text-4xl font-bold bg-transparent border-none outline-none focus:ring-0 placeholder:text-muted-foreground/30 font-sans tracking-tight"
            />
            <textarea
              ref={textareaRef}
              value={content}
              onChange={handleContentChange}
              onKeyDown={handleKeyDown}
              placeholder="Start typing... type '/' for commands"
              className="flex-1 bg-transparent border-none outline-none focus:ring-0 resize-none font-mono text-sm leading-relaxed placeholder:text-muted-foreground/30 min-h-[400px]"
            />
            
            {/* Trigger Menu */}
            {showTriggerMenu && (
              <div 
                className="absolute bg-popover border border-border rounded-lg shadow-lg overflow-hidden w-52 z-50 animate-in fade-in zoom-in-95"
                style={{ bottom: '100px', left: '40px' }}
              >
                <div className="text-xs font-semibold text-muted-foreground px-3 py-2 bg-muted/50 border-b border-border">Commands</div>
                <button className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors flex items-center justify-between group" onClick={() => insertTrigger('- ')}>
                  Task <span className="text-muted-foreground opacity-0 group-hover:opacity-100 font-mono text-xs">-</span>
                </button>
                <button className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors flex items-center justify-between group" onClick={() => insertTrigger('# ')}>
                  Heading <span className="text-muted-foreground opacity-0 group-hover:opacity-100 font-mono text-xs">#</span>
                </button>
                <button className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors flex items-center justify-between group" onClick={() => insertTrigger('# Agenda\n- ')}>
                  Agenda <span className="text-muted-foreground opacity-0 group-hover:opacity-100 font-mono text-xs">AGN</span>
                </button>
                <button className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors flex items-center justify-between group" onClick={() => insertTrigger('> RESOLVED: ')}>
                  Board Resolution <span className="text-muted-foreground opacity-0 group-hover:opacity-100 font-mono text-xs">&gt;</span>
                </button>
                <button className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors flex items-center justify-between group" onClick={() => insertTrigger('> MOTION: ')}>
                  Motion <span className="text-muted-foreground opacity-0 group-hover:opacity-100 font-mono text-xs">MOT</span>
                </button>
                <button className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors flex items-center justify-between group" onClick={() => insertTrigger('SECTION 1: ')}>
                  Legal Section <span className="text-muted-foreground opacity-0 group-hover:opacity-100 font-mono text-xs">SEC</span>
                </button>
                <button className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors flex items-center justify-between group" onClick={() => insertTrigger('> WHEREAS: ')}>
                  Whereas Clause <span className="text-muted-foreground opacity-0 group-hover:opacity-100 font-mono text-xs">WHR</span>
                </button>
                <button className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors flex items-center justify-between group" onClick={() => insertTrigger('- ACTION: ')}>
                  Action Item <span className="text-muted-foreground opacity-0 group-hover:opacity-100 font-mono text-xs">ACT</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT PANE */}
        <div className="flex-1 flex flex-col min-w-[400px] bg-muted/10">
          <div className="h-14 border-b border-border flex items-center px-4 justify-between bg-background/50 shrink-0">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Settings2 className="w-4 h-4" />
              Structured Output
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Gavel className="w-3.5 h-3.5" />
              Board & Legal Formatting
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-6 lg:p-10 font-sans">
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
    </>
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
      {isRecording ? "Recording..." : "Voice"}
    </Button>
  );
}

function StructuredView({ content, tasks, onTaskUpdate }: { content: string, tasks: any[], onTaskUpdate: (id: number, data: any) => void }) {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let inAttendees = false;
  let inAgenda = false;
  let inCarryOver = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Section headers
    if (line.startsWith('# ')) {
      const heading = line.substring(2).trim();
      inAttendees = heading.toLowerCase() === 'attendees';
      inAgenda = heading.toLowerCase() === 'agenda';
      inCarryOver = heading.toLowerCase().includes('carry-over') || heading.toLowerCase().includes('carry over');

      // Special render for known meeting sections
      if (inAttendees) {
        elements.push(
          <div key={`h-${i}`} className="mt-6 mb-2 first:mt-0">
            <div className="text-[10px] font-bold tracking-widest uppercase text-primary/70 mb-1">Present</div>
            <h3 className="text-lg font-bold tracking-tight font-sans">{heading}</h3>
          </div>
        );
      } else if (inAgenda) {
        elements.push(
          <div key={`h-${i}`} className="mt-8 mb-3 first:mt-0 pb-2 border-b-2 border-primary/20">
            <div className="text-[10px] font-bold tracking-widest uppercase text-primary/70 mb-1">Meeting Agenda</div>
            <h3 className="text-xl font-bold tracking-tight font-mono">{heading}</h3>
          </div>
        );
      } else if (inCarryOver) {
        elements.push(
          <div key={`h-${i}`} className="mt-8 mb-3 first:mt-0 pb-2 border-b-2 border-amber-300/50">
            <div className="text-[10px] font-bold tracking-widest uppercase text-amber-600/80 mb-1">Previous Meeting</div>
            <h3 className="text-xl font-bold tracking-tight font-mono text-amber-700 dark:text-amber-400">{heading}</h3>
          </div>
        );
      } else {
        elements.push(
          <h3 key={`h-${i}`} className="text-xl font-bold mt-8 mb-4 tracking-tight first:mt-0 font-mono border-b border-border pb-2">
            {heading}
          </h3>
        );
        inAttendees = false;
        inAgenda = false;
        inCarryOver = false;
      }

    // Board resolution block
    } else if (line.startsWith('> RESOLVED:')) {
      elements.push(
        <div key={`res-${i}`} className="my-5 border-l-4 border-primary bg-primary/5 p-4 rounded-r-lg shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <Gavel className="w-3.5 h-3.5 text-primary" />
            <h4 className="text-[10px] font-bold text-primary tracking-widest uppercase">Board Resolution</h4>
          </div>
          <p className="text-base font-serif italic text-foreground leading-relaxed">{line.substring(11).trim()}</p>
        </div>
      );

    // Motion block
    } else if (line.startsWith('> MOTION:')) {
      elements.push(
        <div key={`mot-${i}`} className="my-5 border-l-4 border-blue-400 bg-blue-50 dark:bg-blue-950/30 p-4 rounded-r-lg shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <Scale className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <h4 className="text-[10px] font-bold text-blue-700 dark:text-blue-300 tracking-widest uppercase">Motion</h4>
          </div>
          <p className="text-base font-serif text-foreground leading-relaxed">{line.substring(9).trim()}</p>
        </div>
      );

    // Whereas clause
    } else if (line.startsWith('> WHEREAS:')) {
      elements.push(
        <div key={`whr-${i}`} className="my-3 pl-5 border-l-2 border-muted-foreground/30">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground/70 mr-2">Whereas</span>
          <span className="text-sm text-muted-foreground italic leading-relaxed">{line.substring(10).trim()}</span>
        </div>
      );

    // Legal section heading
    } else if (line.match(/^SECTION\s+\d+:/i)) {
      const match = line.match(/^(SECTION\s+\d+:)(.*)/i);
      if (match) {
        elements.push(
          <div key={`sec-${i}`} className="mt-10 mb-4 pb-3 border-b-2 border-foreground/20">
            <div className="flex items-baseline gap-3">
              <span className="font-mono font-extrabold text-primary text-sm tracking-widest">{match[1].toUpperCase()}</span>
              <span className="font-bold text-xl tracking-tight">{match[2].trim()}</span>
            </div>
          </div>
        );
      }

    // Agenda items — styled as numbered list
    } else if (line.startsWith('- ') && inAgenda) {
      const itemText = line.substring(2).trim();
      const itemIndex = elements.filter((_, idx) => idx >= 0).length; // rough counter
      elements.push(
        <div key={`agn-${i}`} className="flex items-start gap-3 mb-2 py-1.5 px-3 rounded-lg border border-border/50 bg-background hover:bg-muted/30 transition-colors">
          <span className="text-primary font-mono font-bold text-sm mt-0.5 shrink-0">▸</span>
          <span className="text-sm font-medium text-foreground">{itemText}</span>
        </div>
      );

    // Carry-over items
    } else if (line.startsWith('- ') && inCarryOver) {
      const taskTitle = line.substring(2).trim();
      elements.push(
        <div key={`co-${i}`} className="flex items-start gap-3 mb-2 py-1.5 px-3 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-900/20">
          <span className="text-amber-500 font-bold text-sm mt-0.5 shrink-0">↩</span>
          <span className="text-sm font-medium text-foreground">{taskTitle}</span>
          <span className="ml-auto text-[10px] bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 px-1.5 py-0.5 rounded-full font-semibold shrink-0">Carry-over</span>
        </div>
      );

    // Attendee names (lines after # Attendees)
    } else if (inAttendees && line.trim() && !line.startsWith('# ')) {
      const names = line.split(',').map(n => n.trim()).filter(Boolean);
      elements.push(
        <div key={`att-${i}`} className="flex flex-wrap gap-2 mb-2">
          {names.map((name, ni) => (
            <span key={ni} className="inline-flex items-center gap-1 bg-primary/10 text-primary text-xs font-semibold px-2.5 py-1 rounded-full border border-primary/20">
              <span className="w-1.5 h-1.5 rounded-full bg-primary" />
              {name.replace(/^@/, '')}
            </span>
          ))}
        </div>
      );

    // Regular tasks
    } else if (line.startsWith('- ')) {
      const isAction = line.startsWith('- ACTION:');
      const taskTitle = isAction ? line.substring(9).trim() : line.substring(2).trim();
      const task = tasks.find(t => t.title === taskTitle);
      
      if (task) {
        elements.push(
          <TaskCard key={`t-${task.id}`} task={task} onUpdate={onTaskUpdate} isAction={isAction} />
        );
      } else {
        elements.push(
           <div key={`tp-${i}`} className="opacity-50 pointer-events-none mb-2 p-3 border border-border rounded-lg bg-card">
               <Skeleton className="h-5 w-3/4 mb-2" />
           </div>
        );
      }
    } else if (line.trim() !== '') {
      elements.push(
        <p key={`p-${i}`} className="text-muted-foreground mb-3 leading-relaxed font-sans text-sm">
          {line}
        </p>
      );
    } else {
      // Reset section context on blank line? No — keep tracking sections
    }
  }

  if (elements.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-foreground/50">
        <AlignLeft className="w-12 h-12 mb-4" />
        <p className="text-sm">Start typing on the left to see structured output here.</p>
        <p className="text-xs mt-2 opacity-70">Use <code className="bg-muted px-1 rounded">/</code> for board & legal formatting commands</p>
      </div>
    );
  }

  return <div className="max-w-2xl mx-auto">{elements}</div>;
}

function TaskCard({ task, onUpdate, isAction = false }: { task: any, onUpdate: (id: number, data: any) => void, isAction?: boolean }) {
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
      "group flex items-start gap-3 p-3 mb-3 border rounded-lg transition-all duration-200 relative bg-card shadow-sm hover:shadow-md font-sans",
      task.status === 'done' ? "opacity-60" : "opacity-100",
      isAction && task.status !== 'done' ? "border-amber-500/50 bg-amber-500/5 shadow-amber-500/10" : ""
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
        <div className="flex items-center gap-2 mb-1">
          {isAction && <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 bg-amber-100 dark:bg-amber-900/50 px-1.5 py-0.5 rounded">Action Item</span>}
        </div>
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
                onSelect={(date) => onUpdate(task.id, { dueDate: date ? date.toISOString().split('T')[0] : null })}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </div>
      </div>
    </div>
  );
}
