"use client";

import dynamic from "next/dynamic";
import type { LatLng } from "@/lib/types";

export type PickerProps = {
  value: LatLng | null;
  onChange: (l: LatLng) => void;
  initialCenter?: LatLng;
  height?: number;
};

export const LocationPickerMap = dynamic<PickerProps>(() => import("./Picker"), { ssr: false });
