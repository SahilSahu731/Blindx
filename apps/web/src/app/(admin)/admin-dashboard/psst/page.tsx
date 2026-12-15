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
        <p className="text-muted-foreground">Each report holds the last 30 messages of one chat and is deleted after 30 days. Nobody here can see who either person was. Three reports from different people block someone automatically until the next day.</p>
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
