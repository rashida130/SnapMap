import { cn } from "@/lib/utils";

/** Small section heading. */
export function Kicker({ className, children, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "font-semibold text-xs uppercase tracking-[0.14em] text-muted-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </p>
  );
}
