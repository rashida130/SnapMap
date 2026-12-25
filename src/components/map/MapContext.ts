import { createContext } from "react";
import type { Map } from "leaflet";

export const MapContext = createContext<Map | null>(null);
