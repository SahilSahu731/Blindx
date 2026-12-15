"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import { psstReview, type ChatReport } from "@/api/psst";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const REASONS: Record<ChatReport["reason"], string> = {
  sexual: "Sexual messages",
  minor: "May be under 18",
  threat: "Threats",
  hate: "Hate or bullying",
  scam: "Scam or spam",
  other: "Something else",
};

/** Stays closed until a reviewer chooses to open it. */
function Evidence({ id, at, kind }: { id: string; at: number; kind: "photo" | "voice" }) {
  const open = useMutation({
    mutationFn: () => psstReview.media(id, at),
    onError: () => toast.error("That couldn't be opened. Try again."),
  });
  if (!open.data) return <Button size="sm" variant="outline" disabled={open.isPending} onClick={() => open.mutate()}>{kind === "photo" ? "Show photo" : "Play voice message"}</Button>;
  // eslint-disable-next-line @next/next/no-img-element -- a private data URL, nothing to optimise
  return kind === "photo" ? <img src={open.data} alt="Sent by the reported person" className="max-h-80 rounded-md border" /> : <audio src={open.data} controls autoPlay aria-label="Sent by the reported person" />;
}

export default function PsstReportsPage() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["psst-reports"], queryFn: psstReview.list, refetchInterval: 30_000 });
  const decide = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "block" | "close" }) => psstReview.decide(id, action),
    onSuccess: (_, { action }) => {
      toast.success(action === "block" ? "Blocked for up to a day." : "Report deleted.");
      void client.invalidateQueries({ queryKey: ["psst-reports"] });
    },
    onError: (error) => toast.error((isAxiosError(error) && error.response?.data?.error) || "That didn't work. Try again."),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Psst chat reports</h1>
        <p className="text-muted-foreground">Each report holds the last 30 messages of one chat, the last drawing, and the last 3 photos or voice messages from the reported person, and is deleted after 30 days. Nobody here can see who either person was. Three reports from different people block someone automatically until the next day.</p>
      </div>
      {query.isLoading && <p>Loading reports…</p>}
      {query.isError && <p role="alert">The reports could not be loaded. <Button size="sm" variant="outline" onClick={() => void query.refetch()}>Try again</Button></p>}
      {query.data?.count === 0 && <p>Nothing has been reported. You&apos;re all caught up.</p>}
      {query.data && query.data.count > query.data.reports.length && <p>Showing the newest {query.data.reports.length} of {query.data.count}.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        {query.data?.reports.map((report) => (
          <Card key={report.id}>
            <CardContent className="space-y-4 pt-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={report.reason === "minor" ? "destructive" : "outline"}>{REASONS[report.reason]}</Badge>
                <span className="text-sm text-muted-foreground">{format(parseISO(report.day), "d MMM")}</span>
              </div>
              <ul className="max-h-80 space-y-2 overflow-y-auto">
                {report.messages.map((message, index) => (
                  <li key={index} className={`break-words rounded-md p-2 text-sm ${message.by === "reported" ? "bg-muted" : ""}`}>
                    <strong>{message.by === "reported" ? "Reported: " : "Reporter: "}</strong><span dir="auto">{message.text}</span>
                  </li>
                ))}
              </ul>
              {report.media.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">The last photos and voice messages from the reported person. They may be upsetting.</p>
                  <div className="flex flex-wrap items-start gap-2">{report.media.map((kind, at) => <Evidence key={at} id={report.id} at={at} kind={kind} />)}</div>
                </div>
              )}
              {report.drawing.length > 0 && (
                <figure>
                  <svg viewBox="0 0 1000 560" role="img" aria-label="What they drew together" className="w-full rounded-md border bg-white" fill="none" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round">
                    {report.drawing.map(({ by, points }, index) => (
                      <path key={index} stroke={by === "reported" ? "#ff4f8b" : "#3350e6"} d={`M${points.slice(0, 2).join(" ")}L${points.join(" ")}`} />
                    ))}
                  </svg>
                  <figcaption className="mt-1 text-sm text-muted-foreground">They drew this together. Pink lines are from the reported person, blue from the reporter.</figcaption>
                </figure>
              )}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="destructive" disabled={decide.isPending || !report.canBlock} onClick={() => decide.mutate({ id: report.id, action: "block" })}>{report.canBlock ? "Block them for today" : "Too late to block"}</Button>
                <Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => decide.mutate({ id: report.id, action: "close" })}>Delete report</Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
