"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { format, parseISO } from "date-fns";
import { CalendarPlus, Check, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { pileReview, type ReviewAction, type ReviewNote, type ReviewView } from "@/api/pile";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const dayName = (day: string) => format(parseISO(day), "EEE d MMM");
const DONE: Record<ReviewAction, string> = {
  keep: "Kept. It is back in the pile.",
  remove: "Deleted.",
  schedule: "Planned.",
  unschedule: "Taken off the calendar.",
  clear: "Guesses removed.",
};
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function NoteCard({ note, busy, onDecide }: { note: ReviewNote; busy: boolean; onDecide: (action: ReviewAction) => void }) {
  const [sure, setSure] = useState(false);
  return (
    <Card>
      <CardContent className="flex h-full flex-col gap-4 pt-6">
        <div className="flex flex-wrap gap-2">
          {note.hidden && <Badge variant="destructive">Hidden from everyone</Badge>}
          {note.reports > 0 && <Badge variant="outline">{plural(note.reports, "report", "reports")}</Badge>}
          {note.feeling && <Badge variant="outline" className="capitalize">{note.feeling}</Badge>}
          {note.kept && <Badge variant="secondary">Kept before</Badge>}
        </div>
        <div className="flex-1 space-y-1">
          <p dir="auto" className="break-words text-lg font-medium leading-snug">{note.text}</p>
        </div>
        {note.cover && (
          <div className="space-y-1 rounded-md bg-muted/50 p-3 text-sm">
            <p>Hides: <strong dir="auto">{note.cover.hides}</strong></p>
            <p className="text-muted-foreground">{note.cover.day ? `Covered note for ${dayName(note.cover.day)} (UTC). ${note.cover.guessed} guessed, ${note.cover.got} got it.` : "Not planned yet."}</p>
            {note.cover.close.length > 0 && <p className="break-words text-muted-foreground">Close guesses others can see: {note.cover.close.join(" · ")}</p>}
          </div>
        )}
        <p className="text-sm text-muted-foreground">{plural(note.meToo, "person", "people")} said you too. Deletes itself on {format(parseISO(note.deletesOn), "d MMM")}.</p>
        <div className="flex flex-wrap gap-2">
          {note.cover && !note.cover.day && !note.hidden && <Button size="sm" disabled={busy} onClick={() => onDecide("schedule")}><CalendarPlus className="h-4 w-4" />Give it the next free day</Button>}
          {note.cover?.day && <Button size="sm" variant="outline" disabled={busy} onClick={() => onDecide("unschedule")}>Take off the calendar</Button>}
          {note.cover && note.cover.close.length > 0 && <Button size="sm" variant="outline" disabled={busy} onClick={() => onDecide("clear")}>Remove shown guesses</Button>}
          {(note.hidden || note.reports > 0) && (
            <Button size="sm" disabled={busy} onClick={() => onDecide("keep")}><Check className="h-4 w-4" />Keep it</Button>
          )}
          <Button size="sm" variant={sure ? "destructive" : "outline"} disabled={busy} onClick={() => (sure ? onDecide("remove") : setSure(true))}>
            <Trash2 className="h-4 w-4" />{sure ? "Delete forever?" : "Delete"}
          </Button>
          {sure && <Button size="sm" variant="ghost" disabled={busy} onClick={() => setSure(false)}>Cancel</Button>}
        </div>
      </CardContent>
    </Card>
  );
}

export default function PileReviewPage() {
  const client = useQueryClient();
  const [view, setView] = useState<ReviewView>("reported");
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ["pile-review", view, page], queryFn: () => pileReview.list(view, page) });
  const decide = useMutation({
    mutationFn: ({ id, action }: { id: string; action: ReviewAction }) => pileReview.decide(id, action),
    onSuccess: (_, { action }) => {
      toast.success(DONE[action]);
      if (action !== "schedule" && query.data?.notes.length === 1 && page > 1) setPage(page - 1);
    },
    onError: (error) => toast.error((isAxiosError(error) && error.response?.data?.error) || "That did not work. Try again."),
    onSettled: () => client.invalidateQueries({ queryKey: ["pile-review"] }),
  });
  const choose = (next: ReviewView) => { setView(next); setPage(1); };
  const notes = query.data?.notes ?? [];
  const totalPages = query.data?.totalPages ?? 1;

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 p-4 lg:p-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">You too? notes</h1>
        <p className="max-w-2xl text-muted-foreground">Two different people reporting a note hides it until you decide. Nobody here can see who wrote a note, because that is never stored.</p>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Which notes to show">
        <Button variant={view === "reported" ? "default" : "outline"} aria-pressed={view === "reported"} onClick={() => choose("reported")}>Reported{query.data ? ` (${query.data.waiting})` : ""}</Button>
        <Button variant={view === "covered" ? "default" : "outline"} aria-pressed={view === "covered"} onClick={() => choose("covered")}>Covered notes</Button>
        <Button variant={view === "all" ? "default" : "outline"} aria-pressed={view === "all"} onClick={() => choose("all")}>Every note</Button>
      </div>
      {view === "covered" && query.data && <p className="text-sm">Every visitor sees the same covered note each day. The next day without one is <strong>{dayName(query.data.emptyDay)}</strong>. Only notes whose writers chose to cover them appear here.</p>}
      {query.isLoading && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-52 animate-pulse rounded-lg bg-muted/40" />)}</div>}
      {query.isError && <div className="rounded-lg border border-dashed py-16 text-center"><p className="text-destructive">The notes could not be loaded.</p><Button variant="outline" size="sm" className="mt-3" onClick={() => query.refetch()}>Try again</Button></div>}
      {query.isSuccess && notes.length === 0 && <div className="rounded-lg border border-dashed py-16 text-center text-muted-foreground">{view === "reported" ? "Nothing has been reported. You're all caught up." : view === "covered" ? "No covered notes yet. Write one on You too? and choose \"Let strangers guess it\"." : "The pile is empty."}</div>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {notes.map((note) => <NoteCard key={note.id} note={note} busy={decide.isPending} onDecide={(action) => decide.mutate({ id: note.id, action })} />)}
      </div>
      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
          <Button variant="outline" size="sm" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft className="h-4 w-4" /></Button>
          <span>Page {page} of {totalPages}</span>
          <Button variant="outline" size="sm" aria-label="Next page" disabled={page >= totalPages} onClick={() => setPage(page + 1)}><ChevronRight className="h-4 w-4" /></Button>
        </div>
      )}
    </div>
  );
}
