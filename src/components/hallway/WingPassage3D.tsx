import { useEffect, useRef } from "react";
import * as THREE from "three";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import type { BranchDoorDestination, StudioDoorway } from "@/config/hallwayRegistry";

interface WingPassage3DProps {
  wing: StudioDoorway;
  onEnterRoute: (route: string) => void;
  onClose: () => void;
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function safeAccent(hex: string): string {
  return HEX_RE.test(hex) ? hex : "#d9a441";
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return [canvas, ctx];
}

function speckle(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  alpha: number,
) {
  for (let i = 0; i < count; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const l = Math.random() > 0.5 ? 255 : 0;
    ctx.fillStyle =
      "rgba(" + l + "," + l + "," + l + "," + (Math.random() * alpha).toFixed(3) + ")";
    ctx.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}

/**
 * Wing door plaques.
 *
 * Black and white, matching the hallway signage: the passageway doors are
 * architecture, not accent chips. `accent` is accepted for call-site
 * compatibility but deliberately ignored — the plate is monochrome.
 */
function plaqueTexture(label: string, _accent?: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 1;
  ctx.strokeRect(5, 5, 246, 54);
  ctx.fillStyle = "#ffffff";
  ctx.font = "600 20px 'DM Mono', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label.toUpperCase().slice(0, 18), 128, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Enclosed twin-door wing passageway, fully in the studio's 3D language.
 * You open the door, walk down a narrow enclosed corridor that still reads as
 * the same hallway, and reach two accent-lit doors. No web-styled panels.
 */
export function WingPassage3D({ wing, onEnterRoute, onClose }: WingPassage3DProps) {
  const doors = wing.branchDoors ?? [];
  return (
    <ErrorBoundary
      fallback={
        <section
          role="dialog"
          aria-modal="true"
          aria-label={wing.title + " — passageway"}
          className="fixed inset-0 z-20 grid place-items-center bg-[#080604] p-6 text-amber-50"
          data-testid="wing-passage-fallback"
        >
          <div className="max-w-md rounded-2xl border border-amber-500/25 bg-[#141109] p-6 text-center">
            <h1 className="font-display text-xl font-semibold">{wing.title}</h1>
            <p className="mt-2 text-sm text-amber-100/75">
              The passageway paused on this device. The two doors are still reachable directly.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {doors.map((door) =>
                door.externalUrl ? (
                  <a
                    key={door.id}
                    href={door.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center rounded-full border border-amber-400/40 bg-amber-500/15 px-4 text-xs font-semibold text-amber-100 hover:bg-amber-500/25"
                  >
                    {door.label}
                  </a>
                ) : (
                  <button
                    key={door.id}
                    type="button"
                    onClick={() => door.to && onEnterRoute(door.to)}
                    className="inline-flex min-h-10 items-center rounded-full border border-amber-400/40 bg-amber-500/15 px-4 text-xs font-semibold text-amber-100 hover:bg-amber-500/25"
                  >
                    {door.label}
                  </button>
                ),
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 inline-flex min-h-9 items-center rounded-full border border-white/20 px-4 font-mono text-[11px] uppercase tracking-[0.14em] text-white/85"
            >
              Return to Main Hallway
            </button>
          </div>
        </section>
      }
    >
      <WingPassageGL wing={wing} onEnterRoute={onEnterRoute} onClose={onClose} />
    </ErrorBoundary>
  );
}

function WingPassageGL({
  wing,
  onEnterRoute,
  onClose,
}: {
  wing: StudioDoorway;
  onEnterRoute: (route: string) => void;
  onClose: () => void;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const enterRef = useRef(onEnterRoute);
  const closeRef = useRef(onClose);
  useEffect(() => {
    enterRef.current = onEnterRoute;
  }, [onEnterRoute]);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x080604);

    const camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 60);
    camera.rotation.order = "YXZ";

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // ---- Procedural textures ----
    const [wallCanvas, wallCtx] = makeCanvas(256, 256);
    wallCtx.fillStyle = "#1b1611";
    wallCtx.fillRect(0, 0, 256, 256);
    speckle(wallCtx, 256, 256, 900, 0.05);
    const wallTex = new THREE.CanvasTexture(wallCanvas);
    wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
    wallTex.repeat.set(2, 1);
    wallTex.colorSpace = THREE.SRGBColorSpace;

    const [floorCanvas, floorCtx] = makeCanvas(256, 256);
    floorCtx.fillStyle = "#0b0908";
    floorCtx.fillRect(0, 0, 256, 256);
    speckle(floorCtx, 256, 256, 1400, 0.07);
    const floorTex = new THREE.CanvasTexture(floorCanvas);
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(3, 10);
    floorTex.colorSpace = THREE.SRGBColorSpace;

    // ---- Materials ----
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 });
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.98 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x241f19, roughness: 0.7 });
    const jambMat = new THREE.MeshStandardMaterial({
      color: 0x8a5a22,
      roughness: 0.6,
      emissive: 0x5c3a10,
      emissiveIntensity: 0.35,
    });

    // ---- Enclosed corridor shell (2.6 wide x 2.9 high x 11 deep) ----
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.9), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-1.3, 1.45, 0);
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.9), wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(1.3, 1.45, 0);
    scene.add(rightWall);

    const endWall = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.9), wallMat);
    endWall.position.set(0, 1.45, -5.5);
    scene.add(endWall);

    // Entry wall with a doorway behind the visitor (z = 5.5)
    const entryLeft = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.9, 0.3), wallMat);
    entryLeft.position.set(-0.925, 1.45, 5.5);
    scene.add(entryLeft);
    const entryRight = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.9, 0.3), wallMat);
    entryRight.position.set(0.925, 1.45, 5.5);
    scene.add(entryRight);
    const entryTop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.6, 0.3), wallMat);
    entryTop.position.set(0, 2.6, 5.5);
    scene.add(entryTop);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 11), floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 11),
      new THREE.MeshStandardMaterial({ color: 0x0a0806, roughness: 1 }),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 2.9;
    scene.add(ceiling);

    // Baseboards + corridor runner keep it reading as the same studio hallway
    const baseLeft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 11), trimMat);
    baseLeft.position.set(-1.275, 0.06, 0);
    scene.add(baseLeft);
    const baseRight = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 11), trimMat);
    baseRight.position.set(1.275, 0.06, 0);
    scene.add(baseRight);
    const baseEnd = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.05), trimMat);
    baseEnd.position.set(0, 0.06, -5.475);
    scene.add(baseEnd);
    const runner = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 9.4),
      new THREE.MeshStandardMaterial({ color: 0x3a1a12, roughness: 1 }),
    );
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(0, 0.011, -0.4);
    scene.add(runner);

    // ---- Lighting ----
    scene.add(new THREE.AmbientLight(0x2a2016, 0.75));
    const pendantOne = new THREE.PointLight(0xffd9a0, 14, 7, 2);
    pendantOne.position.set(0, 2.5, -2);
    scene.add(pendantOne);
    const pendantTwo = new THREE.PointLight(0xffd9a0, 12, 7, 2);
    pendantTwo.position.set(0, 2.5, 3);
    scene.add(pendantTwo);
    const entrySpill = new THREE.PointLight(0xffd9a0, 7, 5, 2);
    entrySpill.position.set(0, 1.8, 4.8);
    scene.add(entrySpill);

    const glowDiscOne = new THREE.Mesh(
      new THREE.CircleGeometry(0.09, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe3b0 }),
    );
    glowDiscOne.rotation.x = Math.PI / 2;
    glowDiscOne.position.set(0, 2.88, -2);
    scene.add(glowDiscOne);
    const glowDiscTwo = new THREE.Mesh(
      new THREE.CircleGeometry(0.09, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe3b0 }),
    );
    glowDiscTwo.rotation.x = Math.PI / 2;
    glowDiscTwo.position.set(0, 2.88, 3);
    scene.add(glowDiscTwo);

    // ---- Entry door (the one you came through; click it to go back) ----
    const backMeshes: THREE.Mesh[] = [];
    const entryPivot = new THREE.Group();
    entryPivot.position.set(-0.55, 0, 5.5);
    scene.add(entryPivot);
    const entryLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.3, 0.08), trimMat);
    entryLeaf.position.set(0.55, 1.15, 0);
    entryLeaf.userData.back = true;
    entryPivot.add(entryLeaf);
    backMeshes.push(entryLeaf);
    const entryJambLeft = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.4, 0.34), jambMat);
    entryJambLeft.position.set(-0.6, 1.2, 5.5);
    scene.add(entryJambLeft);
    const entryJambRight = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.4, 0.34), jambMat);
    entryJambRight.position.set(0.6, 1.2, 5.5);
    scene.add(entryJambRight);
    const entryJambTop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.34), jambMat);
    entryJambTop.position.set(0, 2.35, 5.5);
    scene.add(entryJambTop);

    // ---- Two branch doors at the end of the passage ----
    const doors = wing.branchDoors ?? [];
    const pickables: THREE.Mesh[] = [];
    const doorStates: Array<{
      hinge: THREE.Group;
      trim: THREE.MeshStandardMaterial;
      light: THREE.PointLight;
    }> = [];

    doors.slice(0, 2).forEach((door: BranchDoorDestination, idx: number) => {
      const accent = safeAccent(door.accentHex);
      const xCenter = idx === 0 ? -0.65 : 0.65;
      const accentColor = new THREE.Color(accent);

      const hinge = new THREE.Group();
      hinge.position.set(idx === 0 ? xCenter - 0.5 : xCenter + 0.5, 0, -5.5);
      scene.add(hinge);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.2, 0.07), trimMat);
      leaf.position.set(idx === 0 ? 0.5 : -0.5, 1.1, 0);
      leaf.userData.doorIndex = idx;
      hinge.add(leaf);
      pickables.push(leaf);

      const trim = new THREE.MeshStandardMaterial({
        color: accentColor,
        emissive: accentColor,
        emissiveIntensity: 0.55,
        roughness: 0.5,
      });
      const stripLeft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.36, 0.1), trim);
      stripLeft.position.set(xCenter - 0.55, 1.15, -5.48);
      stripLeft.userData.doorIndex = idx;
      scene.add(stripLeft);
      pickables.push(stripLeft);
      const stripRight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.36, 0.1), trim);
      stripRight.position.set(xCenter + 0.55, 1.15, -5.48);
      stripRight.userData.doorIndex = idx;
      scene.add(stripRight);
      pickables.push(stripRight);
      const stripTop = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.06, 0.1), trim);
      stripTop.position.set(xCenter, 2.33, -5.48);
      stripTop.userData.doorIndex = idx;
      scene.add(stripTop);
      pickables.push(stripTop);

      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(0.9, 0.22),
        new THREE.MeshBasicMaterial({ map: plaqueTexture(door.label, accent) }),
      );
      plaque.position.set(xCenter, 2.52, -5.44);
      plaque.userData.doorIndex = idx;
      scene.add(plaque);
      pickables.push(plaque);

      const spill = new THREE.Mesh(
        new THREE.PlaneGeometry(1.1, 1.4),
        new THREE.MeshBasicMaterial({
          color: accentColor,
          transparent: true,
          opacity: 0.12,
          depthWrite: false,
        }),
      );
      spill.rotation.x = -Math.PI / 2;
      spill.position.set(xCenter, 0.02, -4.8);
      scene.add(spill);

      const light = new THREE.PointLight(accentColor, 4, 3.5, 2);
      light.position.set(xCenter, 1.6, -5.0);
      scene.add(light);

      doorStates.push({ hinge, trim, light });
    });

    // ---- Entry glide: door swings shut behind you as you walk in ----
    const ENTRY_MS = reducedMotion ? 0 : 2400;
    const REST_Z = 1.5;
    const START_Z = 4.5;
    const DOOR_OPEN = 1.2;
    let entryT = ENTRY_MS === 0 ? 1 : 0;
    if (entryT >= 1) {
      camera.position.set(0, 1.5, REST_Z);
      entryPivot.rotation.y = 0;
    } else {
      camera.position.set(0, 1.5, START_Z);
      entryPivot.rotation.y = DOOR_OPEN;
    }
    let entryDone = entryT >= 1;

    let yaw = 0;
    let pitch = 0;
    let targetYaw = 0;
    let targetPitch = 0;
    let dragging = false;
    let downX = 0;
    let downY = 0;
    let moved = 0;
    let lastX = 0;
    let lastY = 0;
    let disposed = false;
    let frameId = 0;
    let hoveredDoor = -1;
    const start = performance.now();
    const clock = new THREE.Clock();

    const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    function pick(clientX: number, clientY: number): { doorIndex: number; back: boolean } | null {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(pickables.concat(backMeshes), false);
      if (!hits.length) return null;
      const ud = hits[0].object.userData;
      if (ud.back) return { doorIndex: -1, back: true };
      if (typeof ud.doorIndex === "number") return { doorIndex: ud.doorIndex, back: false };
      return null;
    }

    function activate(hit: { doorIndex: number; back: boolean }) {
      if (hit.back) {
        closeRef.current();
        return;
      }
      const door = doors[hit.doorIndex];
      if (!door) return;
      if (door.externalUrl) {
        window.open(door.externalUrl, "_blank", "noopener,noreferrer");
        return;
      }
      if (door.to) enterRef.current(door.to);
    }

    const applyHover = (hit: { doorIndex: number; back: boolean } | null) => {
      const nextIndex = hit && !hit.back ? hit.doorIndex : -1;
      if (nextIndex === hoveredDoor) return;
      if (hoveredDoor >= 0 && doorStates[hoveredDoor]) {
        const st = doorStates[hoveredDoor];
        st.hinge.rotation.y = 0;
        st.trim.emissiveIntensity = 0.55;
        st.light.intensity = 4;
      }
      hoveredDoor = nextIndex;
      if (hoveredDoor >= 0 && doorStates[hoveredDoor]) {
        const st = doorStates[hoveredDoor];
        st.hinge.rotation.y = hoveredDoor === 0 ? 0.14 : -0.14;
        st.trim.emissiveIntensity = 1.1;
        st.light.intensity = 7;
      }
      renderer.domElement.style.cursor = hit ? "pointer" : "";
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      dragging = true;
      moved = 0;
      downX = e.clientX;
      downY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (dragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        moved += Math.abs(dx) + Math.abs(dy);
        lastX = e.clientX;
        lastY = e.clientY;
        targetYaw = Math.max(-0.85, Math.min(0.85, targetYaw - dx * 0.0026));
        targetPitch = Math.max(-0.25, Math.min(0.35, targetPitch + dy * 0.002));
      } else if (entryDone) {
        applyHover(pick(e.clientX, e.clientY));
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      const stationary =
        Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY) < 8 && moved < 12;
      if (entryDone && stationary) {
        const hit = pick(e.clientX, e.clientY);
        if (hit) activate(hit);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };

    const onResize = () => {
      if (disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frameId);
    };

    const domEl = renderer.domElement;
    domEl.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    domEl.addEventListener("webglcontextlost", onContextLost);

    const tick = () => {
      if (disposed) return;
      frameId = requestAnimationFrame(tick);
      const dt = Math.min(0.08, Math.max(0.001, clock.getDelta()));
      const now = performance.now();

      if (!entryDone) {
        entryT = Math.min(1, (now - start) / ENTRY_MS);
        const eased = easeInOut(entryT);
        camera.position.z = lerp(START_Z, REST_Z, eased);
        const shutT = clamp01(entryT / 0.45);
        entryPivot.rotation.y = DOOR_OPEN * (1 - shutT);
        if (entryT >= 1) entryDone = true;
      }

      const k = 1 - Math.exp(-7.5 * dt);
      yaw += (targetYaw - yaw) * k;
      pitch += (targetPitch - pitch) * k;
      camera.rotation.set(pitch, yaw, 0);

      renderer.render(scene, camera);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      domEl.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      domEl.removeEventListener("webglcontextlost", onContextLost);
      const seen = new Set<THREE.BufferGeometry>();
      const mats = new Set<THREE.Material>();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (!seen.has(obj.geometry)) {
            seen.add(obj.geometry);
            obj.geometry.dispose();
          }
          const m = obj.material;
          if (Array.isArray(m)) m.forEach((x) => mats.add(x));
          else if (m) mats.add(m);
        }
      });
      mats.forEach((m) => m.dispose());
      wallTex.dispose();
      floorTex.dispose();
      renderer.dispose();
      container.innerHTML = "";
    };
  }, [wing]);

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label={wing.title + " — enclosed passageway with two doors"}
      className="fixed inset-0 z-20 overflow-hidden bg-[#080604] select-none"
      data-testid="wing-passage-gl"
    >
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
        data-testid="wing-passage-gl-canvas"
      />

      {/* Screen-reader access to the passage — never visible on screen */}
      <nav className="sr-only" aria-label="Passageway doors">
        {(wing.branchDoors ?? []).map((door) =>
          door.externalUrl ? (
            <a key={door.id} href={door.externalUrl} target="_blank" rel="noopener noreferrer">
              {door.label}
            </a>
          ) : (
            <button key={door.id} type="button" onClick={() => door.to && onEnterRoute(door.to)}>
              {door.label}
            </button>
          ),
        )}
        <button type="button" onClick={onClose}>
          Return to Main Hallway
        </button>
      </nav>
    </section>
  );
}
