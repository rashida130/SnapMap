"use client";

import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";

type Props = { value: string; onChange: (value: string) => void };

/** Debounced (300 ms) search by spot name; the committed value lives in the URL as `q`. */
export function SearchBar({ value, onChange }: Props) {
  const [text, setText] = useState(value);
  const lastSent = useRef(value);

  // Debounce typing into the URL.
  useEffect(() => {
    if (text === lastSent.current) return;
    const t = window.setTimeout(() => {
      lastSent.current = text;
      onChange(text);
    }, 300);
    return () => window.clearTimeout(t);
  }, [text, onChange]);

  // Follow external URL changes (back button, shared link) without clobbering typing.
  useEffect(() => {
    if (value !== lastSent.current) {
      lastSent.current = value;
      setText(value);
    }
  }, [value]);

  return (
    <div className="relative min-w-0 flex-1">
      <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        aria-label="Search spots by name"
        placeholder="Search photo spots"
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="h-11 rounded-full border-border bg-white px-12 text-base shadow-sm md:text-sm [&::-webkit-search-cancel-button]:hidden"
      />
      {text && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => setText("")}
          className="absolute right-1.5 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-white/10 hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}
