import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { StudioDoorway } from "@/config/hallwayRegistry";
import type { MatrixScreenAnchor } from "@/components/hallway/StudioHallway3D";
import { StudioFrameContext, type HallwayFocusRequest } from "@/components/layout/studioFrame";

/**
 * The studio frame provider.
 *
 * The context object, its value type and `useStudioFrame` live in
 * `@/components/layout/studioFrame` so this module exports a component and
 * nothing else — that is what keeps React Fast Refresh working here.
 */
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
