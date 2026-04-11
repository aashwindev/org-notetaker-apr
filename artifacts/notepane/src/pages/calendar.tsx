import { useState } from "react";
import { useListNotes } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronLeft, ChevronRight, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { 
  addMonths, subMonths, format, startOfMonth, endOfMonth, 
  startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, isSameDay
} from "date-fns";
import { cn } from "@/lib/utils";

export default function CalendarView() {
  const { data: notes = [], isLoading } = useListNotes();
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const handlePreviousMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
  const handleNextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart);
  const endDate = endOfWeek(monthEnd);

  const days = eachDayOfInterval({ start: startDate, end: endDate });

  if (isLoading) {
    return (
      <Layout>
        <div className="flex-1 p-8">
          <Skeleton className="h-10 w-64 mb-8" />
          <Skeleton className="h-[600px] w-full rounded-xl" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="flex flex-col flex-1 h-full overflow-hidden bg-background">
        <div className="p-6 lg:p-8 pb-6 shrink-0 border-b border-border bg-card">
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold tracking-tight">Calendar</h1>
            <div className="flex items-center gap-4">
              <Button variant="outline" size="icon" onClick={handlePreviousMonth}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <h2 className="text-lg font-semibold w-40 text-center">
                {format(currentMonth, "MMMM yyyy")}
              </h2>
              <Button variant="outline" size="icon" onClick={handleNextMonth}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
        
        <div className="flex-1 p-6 lg:p-8 overflow-y-auto bg-muted/5">
          <div className="grid grid-cols-7 gap-px bg-border rounded-xl overflow-hidden border border-border shadow-sm">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
              <div key={day} className="bg-card text-center py-3 text-sm font-semibold text-muted-foreground">
                {day}
              </div>
            ))}
            
            {days.map((day, i) => {
              const dayNotes = notes.filter(n => isSameDay(new Date(n.createdAt), day));
              const isCurrentMonth = isSameMonth(day, currentMonth);
              const isToday = isSameDay(day, new Date());
              
              return (
                <div 
                  key={i} 
                  className={cn(
                    "min-h-[120px] bg-card p-2 flex flex-col gap-1 transition-colors",
                    !isCurrentMonth && "bg-muted/30 text-muted-foreground/50"
                  )}
                >
                  <div className={cn(
                    "text-sm font-medium w-7 h-7 flex items-center justify-center rounded-full mb-1",
                    isToday ? "bg-primary text-primary-foreground" : ""
                  )}>
                    {format(day, "d")}
                  </div>
                  <div className="flex flex-col gap-1 overflow-y-auto max-h-[80px]">
                    {dayNotes.map(note => (
                      <Link key={note.id} href={`/notes/${note.id}`}>
                        <div className="text-xs bg-primary/10 hover:bg-primary/20 text-primary px-2 py-1 rounded truncate flex items-center gap-1.5 transition-colors cursor-pointer border border-primary/20">
                          <FileText className="w-3 h-3 shrink-0" />
                          <span className="truncate font-medium">{note.title || "Untitled"}</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Layout>
  );
}
