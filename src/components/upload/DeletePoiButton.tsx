// Temporary until Aser's implementation is merged. Never simulate a successful deletion.
import type { PoiDetail } from "@/lib/types";

type Props = { poi: PoiDetail; onDeleted: () => void };

export const DeletePoiButton: (props: Props) => null = () => null;
