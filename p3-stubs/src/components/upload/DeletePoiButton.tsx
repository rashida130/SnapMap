// STUB: Aser's real component replaces this file.
import type { PoiDetail } from "@/lib/types";
export function DeletePoiButton({ onDeleted }: { poi: PoiDetail; onDeleted: () => void }) {
  return <button type="button" onClick={onDeleted}>Delete</button>;
}
