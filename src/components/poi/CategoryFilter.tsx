"use client";

import { CATEGORIES } from "@/lib/constants";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Props = { value: string | null; onChange: (value: string | null) => void };

const ALL = "all"; // Radix Select doesn't allow an empty-string value.

export function CategoryFilter({ value, onChange }: Props) {
  return (
    <Select value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? null : v)}>
      <SelectTrigger aria-label="Filter by category" className="w-[9.5rem] shrink-0">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>All categories</SelectItem>
        {CATEGORIES.map((c) => (
          <SelectItem key={c.value} value={c.value}>
            <span className="size-2 rounded-full" style={{ backgroundColor: c.color }} />
            {c.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
