"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff } from "lucide-react";
import { signIn, signUp } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

function returnPath(value: string | null) {
  if (!value?.startsWith("/") || value.startsWith("//") || /[\\\x00-\x1f]/.test(value)) return "/";
  const url = new URL(value, "https://snapmap.invalid");
  if (url.pathname.startsWith("//") || /^\/(login|signup)(\/|$)/.test(url.pathname)) return "/";
  return url.pathname + url.search + url.hash;
}

export function AuthForm({ mode }: { mode: "signup" | "login" }) {
  const signup = mode === "signup";
  const client = useQueryClient();
  const next = returnPath(useSearchParams().get("next"));
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    const field = (key: string) => String(fields.get(key) ?? "");
    const credentials = { email: field("email").trim(), password: field("password") };
    setPending(true);
    setError("");
    try {
      const result = signup
        ? await signUp({ ...credentials, username: field("username"), displayName: field("displayName") })
        : await signIn(credentials);
      if (!result.ok) {
        setError(result.error.message);
        setPending(false);
        return;
      }
      await client.cancelQueries({ queryKey: qk.me() });
      client.setQueryData(qk.me(), result.data);
      // Start a fresh page after authentication. Restoring a cached map route
      // reattaches Leaflet controls to a map that was removed on navigation.
      window.location.replace(next);
    } catch {
      setError("We couldn't reach your account. Please try again.");
      setPending(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-muted px-4 pb-8 pt-24">
      <section className="w-full max-w-md rounded-3xl border bg-card p-6 shadow-sm sm:p-9">
        <h1 className="text-3xl font-semibold tracking-tight">{signup ? "Create your account" : "Welcome back"}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {signup ? "Join Snapmap to share your favourite photo spots." : "Sign in to Snapmap to share your photos."}
        </p>
        {process.env.NEXT_PUBLIC_USE_MOCKS === "true" && (
          <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Demo mode stores accounts on this device. Use a made-up email and password.</p>
        )}
        <form className="mt-6 grid gap-4 text-sm font-medium [&_input]:mt-1.5 [&_input]:h-11 [&_input]:rounded-xl" onSubmit={submit}>
          {signup && <>
            <label>Display name<Input name="displayName" autoComplete="name" required maxLength={50} /></label>
            <label>Username<Input name="username" autoComplete="username" required minLength={3} maxLength={20} aria-describedby="username-help" />
              <span id="username-help" className="mt-1 block text-xs font-normal text-muted-foreground">3–20 letters, numbers or underscores</span>
            </label>
          </>}
          <label>Email<Input name="email" type="email" autoComplete="email" required /></label>
          <div>
            <label htmlFor={mode + "-password"}>Password</label>
            <div className="relative">
              <Input id={mode + "-password"} name="password" type={visible ? "text" : "password"} className="pr-12"
                autoComplete={signup ? "new-password" : "current-password"} required minLength={signup ? 8 : undefined} />
              <button type="button" aria-label={visible ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 px-3 text-muted-foreground" onClick={() => setVisible(!visible)}>
                {visible ? <EyeOff size={18}/> : <Eye size={18}/>}
              </button>
            </div>
            {signup && <p className="mt-1 text-xs font-normal text-muted-foreground">At least 8 characters</p>}
          </div>
          {error && <p role="alert" className="text-destructive">{error}</p>}
          <Button type="submit" disabled={pending} className="h-11 rounded-full">
            {pending ? "Please wait…" : signup ? "Create account" : "Sign in"}
          </Button>
        </form>
        <p className="mt-6 text-center text-sm">
          {signup ? "Already a member? " : "New to Snapmap? "}
          <Link className="font-semibold underline underline-offset-4" href={(signup ? "/login" : "/signup") + "?next=" + encodeURIComponent(next)}>
            {signup ? "Sign in" : "Create account"}
          </Link>
        </p>
      </section>
    </div>
  );
}
