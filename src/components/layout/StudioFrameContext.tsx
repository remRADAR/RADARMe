import { createContext, useContext } from "react";
import type { StudioDoorway } from "@/config/hallwayRegistry";
import type { MatrixScreenAnchor } from "@/components/hallway/StudioHallway3D";

export interface HallwayFocusRequest {
  doorwayId: string;
  nonce: number;
}

export interface StudioFrameContextValue {
  menuOpen: boolean;
  setMenuOpen: (v: boolean | ((prev: boolean) => boolean)) => void;
  mapOpen: boolean;
  setMapOpen: (v: boolean | ((prev: boolean) => boolean)) => void;
  matrixActive: boolean;
  setMatrixActive: (v: boolean | ((prev: boolean) => boolean)) => void;
  activeWing: StudioDoorway | null;
  setActiveWing: (wing: StudioDoorway | null) => void;
  matrixScreenPos: MatrixScreenAnchor | null;
  setMatrixScreenPos: (pos: MatrixScreenAnchor | null) => void;
  currentAngle: number;
  setCurrentAngle: (angle: number) => void;
  pendingFocus: HallwayFocusRequest | null;
  requestWalkToDoorway: (doorwayId: string) => void;
  registerWalkHandler: (handler: ((doorwayId: string) => void) | null) => void;
}

export const StudioFrameContext = createContext<StudioFrameContextValue | null>(null);

export function useStudioFrame() {
  const ctx = useContext(StudioFrameContext);
  if (!ctx) throw new Error("useStudioFrame must be used within StudioFrameProvider");
  return ctx;
}
