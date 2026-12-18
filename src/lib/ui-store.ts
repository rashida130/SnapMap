// UI store (Zustand) — Snapmap Shared Contract, Section 9.3.
// This is how P2's map talks to P3's dialogs. The selected spot is NOT here:
// it is the `poi` URL parameter.
import { create, type StoreApi, type UseBoundStore } from "zustand";
import type { LatLng, PoiSummary } from "./types";

export type UploadIntent =
  | { mode: "existing"; poi: Pick<PoiSummary, "id" | "name" | "category" | "location"> }
  | { mode: "new"; location?: LatLng }      // location prefilled when chosen on the map
  | { mode: "choose" };                      // user picks inside the dialog

export type UiState = {
  upload: UploadIntent | null;
  openUpload: (intent: UploadIntent) => void;
  closeUpload: () => void;
  profileSheetOpen: boolean;
  setProfileSheetOpen: (open: boolean) => void;
};

export const useUiStore: UseBoundStore<StoreApi<UiState>> = create<UiState>()((set) => ({
  upload: null,
  openUpload: (intent) => set({ upload: intent }),
  closeUpload: () => set({ upload: null }),
  profileSheetOpen: false,
  setProfileSheetOpen: (open) => set({ profileSheetOpen: open }),
}));
