"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useCurrentUser } from "@/lib/hooks/use-current-user";
import { reasons, reportPost } from "@/lib/api/report";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "../ui/dialog";

export function ReportPost({ postId }: { postId: string }) {
  const { user } = useCurrentUser();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!user) return null;

  async function send(data: FormData) {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const message = await reportPost(postId, String(data.get("reason")), String(data.get("details")).trim());
      setOpen(false);
      toast(message);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={next => {
      if (!busy) { setFailed(false); setOpen(next); }
    }}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm" className="shrink-0">Report</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md" hideClose={busy} onKeyDown={event => event.stopPropagation()}>
        <DialogTitle>Report post</DialogTitle>
        <DialogDescription className="mt-2">
          Report the whole post, including its photos and caption. Only project administrators can see your report.
        </DialogDescription>
        <form onSubmit={event => {
          event.preventDefault();
          void send(new FormData(event.currentTarget));
        }}>
          <fieldset disabled={busy} className="mt-5 grid gap-4 text-sm">
            <label>Reason
              <select name="reason" required defaultValue="" className="mt-1 block w-full rounded-lg border p-3">
                <option disabled value="">Choose a reason</option>
                {reasons.map(reason => <option key={reason}>{reason}</option>)}
              </select>
            </label>
            <label>Details (optional)
              <textarea name="details" maxLength={500} rows={4} className="mt-1 block w-full rounded-lg border p-3"
                placeholder="What should we review? Avoid personal details." />
            </label>
            {failed && <p role="alert" className="text-red-700">Could not send your report. Check that you’re signed in and try again.</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit">{busy ? "Sending…" : "Send report"}</Button>
            </div>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
