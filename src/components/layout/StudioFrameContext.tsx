import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { StudioDoorway } from "@/config/hallwayRegistry";
import type { MatrixScreenAnchor } from "@/components/hallway/StudioHallway3D";

export interface HallwayFocusRequest {
  doorwayId: string;
  nonce: number;
}

interface StudioFrameContextValue {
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

const StudioFrameContext = createContext<StudioFrameContextValue | null>(null);

export function StudioFrameProvider({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [matrixActive, setMatrixActive] = useState(false);
  const [activeWing, setActiveWing] = useState<StudioDoorway | null>(null);
  const [matrixScreenPos, setMatrixScreenPos] = useState<MatrixScreenAnchor | null>(null);
  const [currentAngle, setCurrentAngle] = useState(0);
  const [pendingFocus, setPendingFocus] = useState<HallwayFocusRequest | null>(null);
  const walkHandlerRef = useRef<((doorwayId: string) => void) | null>(null);

  const registerWalkHandler = useCallback((handler: ((doorwayId: string) => void) | null) => {
    walkHandlerRef.current = handler;
  }, []);

  const requestWalkToDoorway = useCallback((doorwayId: string) => {
    setMapOpen(false);
    setMenuOpen(false);
    setActiveWing(null);
    if (walkHandlerRef.current) {
      walkHandlerRef.current(doorwayId);
    } else {
      setPendingFocus({ doorwayId, nonce: Date.now() });
    }
  }, []);

  useEffect(() => {
    if (pendingFocus && walkHandlerRef.current) {
      walkHandlerRef.current(pendingFocus.doorwayId);
      setPendingFocus(null);
    }
  }, [pendingFocus]);

  return (
    <StudioFrameContext.Provider
      value={{
        menuOpen,
        setMenuOpen,
        mapOpen,
        setMapOpen,
        matrixActive,
        setMatrixActive,
        activeWing,
        setActiveWing,
        matrixScreenPos,
        setMatrixScreenPos,
        currentAngle,
        setCurrentAngle,
        pendingFocus,
        requestWalkToDoorway,
        registerWalkHandler,
      }}
    >
      {children}
    </StudioFrameContext.Provider>
  );
}

export function useStudioFrame() {
  const ctx = useContext(StudioFrameContext);
  if (!ctx) throw new Error("useStudioFrame must be used within StudioFrameProvider");
  return ctx;
}
