import { useState, useEffect } from "react";
import { useListNotes, useListTasks } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Users, ClipboardList, CheckSquare, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface AgendaDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (attendees: string[], agendaItems: string[], prependContent: string) => void;
}

function extractAttendees(content: string): string[] {
  const matches = content.match(/@(\w+)/g) || [];
  const withMatches = content.match(/with\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/g) || [];
  const names = new Set<string>();
  matches.forEach(m => names.add(m.slice(1)));
  withMatches.forEach(m => {
    const name = m.replace(/^with\s+/, "").trim();
    names.add(name);
  });
  return Array.from(names);
}

export function MeetingAgendaDialog({ open, onClose, onConfirm }: AgendaDialogProps) {
  const { data: notes = [] } = useListNotes();
  const { data: allTasks = [] } = useListTasks();

  const [attendeeInput, setAttendeeInput] = useState("");
  const [attendees, setAttendees] = useState<string[]>([]);
  const [selectedCarryOvers, setSelectedCarryOvers] = useState<number[]>([]);
  const [customAgenda, setCustomAgenda] = useState<string[]>([""]);
  const [matchedNotes, setMatchedNotes] = useState<{ noteId: number; title: string; undoneTasks: typeof allTasks }[]>([]);

  useEffect(() => {
    if (!open) {
      setAttendees([]);
      setAttendeeInput("");
      setSelectedCarryOvers([]);
      setCustomAgenda([""]);
      setMatchedNotes([]);
    }
  }, [open]);

  useEffect(() => {
    if (attendees.length === 0) {
      setMatchedNotes([]);
      setSelectedCarryOvers([]);
      return;
    }

    const matched: typeof matchedNotes = [];
    for (const note of notes) {
      const noteAttendees = extractAttendees(note.content + " " + note.title);
      const overlap = attendees.filter(a =>
        noteAttendees.some(na => na.toLowerCase() === a.toLowerCase())
      );
      if (overlap.length > 0) {
        const undoneTasks = allTasks.filter(
          t => t.noteId === note.id && t.status !== "done"
        );
        if (undoneTasks.length > 0) {
          matched.push({ noteId: note.id, title: note.title, undoneTasks });
        }
      }
    }
    setMatchedNotes(matched);
    setSelectedCarryOvers(matched.flatMap(m => m.undoneTasks.map(t => t.id)));
  }, [attendees, notes, allTasks]);

  const addAttendee = () => {
    const name = attendeeInput.trim();
    if (name && !attendees.includes(name)) {
      setAttendees(prev => [...prev, name]);
    }
    setAttendeeInput("");
  };

  const removeAttendee = (name: string) => {
    setAttendees(prev => prev.filter(a => a !== name));
  };

  const toggleCarryOver = (taskId: number) => {
    setSelectedCarryOvers(prev =>
      prev.includes(taskId) ? prev.filter(id => id !== taskId) : [...prev, taskId]
    );
  };

  const handleConfirm = () => {
    const carryOverTasks = allTasks.filter(t => selectedCarryOvers.includes(t.id));
    const agendaItems = customAgenda.filter(Boolean);

    let prependContent = "";
    if (attendees.length > 0) {
      prependContent += `# Attendees\n${attendees.map(a => `@${a}`).join(", ")}\n\n`;
    }
    if (agendaItems.length > 0) {
      prependContent += `# Agenda\n${agendaItems.map(a => `- ${a}`).join("\n")}\n\n`;
    }
    if (carryOverTasks.length > 0) {
      prependContent += `# Carry-over from Previous Meetings\n${carryOverTasks.map(t => `- ${t.title}`).join("\n")}\n\n`;
    }
    if (prependContent) {
      prependContent += `# Notes\n`;
    }

    onConfirm(attendees, agendaItems, prependContent);
  };

  const handleSkip = () => {
    onConfirm([], [], "");
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-primary" />
            Set Meeting Agenda
          </DialogTitle>
          <p className="text-sm text-muted-foreground mt-1">
            Add attendees to auto-load carry-over tasks from your last meeting together.
          </p>
        </DialogHeader>

        <div className="space-y-6 py-2">
          {/* Attendees */}
          <div>
            <label className="text-sm font-medium flex items-center gap-2 mb-2">
              <Users className="w-4 h-4 text-primary" /> Attendees
            </label>
            <div className="flex gap-2 mb-2">
              <Input
                placeholder="Type a name and press Enter..."
                value={attendeeInput}
                onChange={e => setAttendeeInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && addAttendee()}
                className="h-8 text-sm"
              />
              <Button size="sm" onClick={addAttendee} variant="outline" className="shrink-0">Add</Button>
            </div>
            {attendees.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {attendees.map(a => (
                  <Badge
                    key={a}
                    variant="secondary"
                    className="cursor-pointer hover:bg-destructive/20 hover:text-destructive transition-colors"
                    onClick={() => removeAttendee(a)}
                  >
                    @{a} ×
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Carry-over tasks from past meetings */}
          {matchedNotes.length > 0 && (
            <div>
              <label className="text-sm font-medium flex items-center gap-2 mb-2">
                <AlertCircle className="w-4 h-4 text-amber-500" /> 
                Unfinished from previous meetings
              </label>
              <div className="space-y-3">
                {matchedNotes.map(({ noteId, title, undoneTasks }) => (
                  <div key={noteId} className="border border-border rounded-lg p-3 bg-muted/30">
                    <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                      {title}
                    </div>
                    <div className="space-y-1.5">
                      {undoneTasks.map(task => (
                        <label
                          key={task.id}
                          className="flex items-start gap-2.5 cursor-pointer group"
                        >
                          <input
                            type="checkbox"
                            checked={selectedCarryOvers.includes(task.id)}
                            onChange={() => toggleCarryOver(task.id)}
                            className="mt-0.5 accent-primary"
                          />
                          <span className={cn(
                            "text-sm leading-snug transition-colors",
                            selectedCarryOvers.includes(task.id) ? "text-foreground" : "text-muted-foreground"
                          )}>
                            {task.title}
                          </span>
                          <span className={cn(
                            "ml-auto shrink-0 text-[10px] px-1.5 py-0.5 rounded-full border font-medium",
                            task.status === "in_progress"
                              ? "bg-amber-100 text-amber-700 border-amber-200"
                              : "bg-gray-100 text-gray-600 border-gray-200"
                          )}>
                            {task.status === "in_progress" ? "In Progress" : "To Do"}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Custom Agenda Items */}
          <div>
            <label className="text-sm font-medium flex items-center gap-2 mb-2">
              <CheckSquare className="w-4 h-4 text-primary" /> Agenda Items
            </label>
            <div className="space-y-2">
              {customAgenda.map((item, i) => (
                <Input
                  key={i}
                  value={item}
                  onChange={e => {
                    const updated = [...customAgenda];
                    updated[i] = e.target.value;
                    setCustomAgenda(updated);
                  }}
                  onKeyDown={e => {
                    if (e.key === "Enter") {
                      setCustomAgenda(prev => [...prev, ""]);
                    }
                  }}
                  placeholder={i === 0 ? "Add agenda item... (Enter for more)" : "Another item..."}
                  className="h-8 text-sm"
                  autoFocus={i === customAgenda.length - 1 && customAgenda.length > 1}
                />
              ))}
            </div>
          </div>
        </div>

        <DialogFooter className="flex gap-2">
          <Button variant="ghost" onClick={handleSkip} className="mr-auto">Skip</Button>
          <Button onClick={handleConfirm}>
            Set Agenda
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
