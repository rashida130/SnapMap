"use client";

import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Result } from "@/lib/types";
import { Button } from "../ui/button";
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from "../ui/dialog";

type Props = {
  trigger: ReactNode;
  title: string;
  description: string;
  children?: ReactNode;
  submit: (data: FormData) => Promise<Result<void>>;
  onDeleted?: () => void;
};

export function ContentDialog({ trigger, title, description, children, submit, onDeleted }: Props) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(data: FormData) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await submit(data);
      if (!result.ok) return setError(result.error.message);
      setOpen(false);
      onDeleted?.();
      for (const key of ["pois", "poi", "user", "profile", "me"]) {
        void client.invalidateQueries({ queryKey: [key] });
      }
    } catch {
      setError("Could not confirm the change. Refresh and check before trying again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={next => {
      if (!busy) { setOpen(next); setError(""); }
    }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent hideClose={busy} className="max-w-md" onKeyDown={e => e.stopPropagation()}>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="mt-2">{description}</DialogDescription>
        <form className="mt-5" onSubmit={e => {
          e.preventDefault();
          e.stopPropagation();
          void save(new FormData(e.currentTarget));
        }}>
          <fieldset disabled={busy} className="grid gap-4 text-sm">
            {children}
            {error && <p role="alert" className="text-red-700">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" variant={onDeleted ? "destructive" : "default"}>
                {busy ? "Working…" : onDeleted ? "Confirm deletion" : "Save changes"}
              </Button>
            </div>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
