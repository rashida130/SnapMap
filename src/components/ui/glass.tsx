import { cn } from "@/lib/utils";


export function Glass({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="glass"
      className={cn("border border-white/10 bg-card/70 backdrop-blur-xl", className)}
      {...props}
    />
  );
}
