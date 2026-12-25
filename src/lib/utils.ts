import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** shadcn's class-name helper (shadcn init creates this same file). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
