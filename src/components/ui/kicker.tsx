import { cn } from "@/lib/utils";

/** Mono section label written like a code comment: "// Nearby spots". */
export function Kicker({ className, children, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground",
        className,
      )}
      {...props}
    >
      {"// "}
      {children}
    </p>
  );
}
