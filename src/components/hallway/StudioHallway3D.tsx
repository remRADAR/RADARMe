import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  buildHallwayScene,
  sceneAnchors,
  type HallwayScene,
  type SceneAnchor,
  type SceneDoor,
  type SceneFrame,
} from "@/config/hallwayScene";
import {
  computeBirdPassState,
  computeWallArcSpans,
  shouldReportPillMove,
} from "@/lib/hallwayGeometry";
import {
  HALLWAY_FRAME_H,
  HALLWAY_FRAME_W,
  HALLWAY_FRAME_Y,
  HALLWAY_R_INNER,
  HALLWAY_R_OUTER,
  HALLWAY_WALL_HEIGHT,
  dampValue,
  easeExpoOut,
  fovForViewport,
  getFocusPose,
  getWalkPose,
  interpolateFocusPose,
  isPortraitPhone,
  poseToPositionAndLookAt,
  stepToAdjacentAngle,
  type CameraPose,
} from "@/lib/hallwayMath";
import { computeTimeOfDay, type TimeOfDay } from "@/lib/timeOfDay";
import type { Theme } from "@/lib/theme";
import {
  createBirdTexture,
  createDoorSignTexture,
  createSigilTexture,
  createSkyTexture,
} from "./hallwayTextures";
import {
  createAcousticWallTextures,
  createContactShadowTexture,
  createDoorFloorGlowTexture,
  createDrapeTexture,
  createFloorTextures,
  DAY_PALETTE,
  NIGHT_PALETTE,
} from "./studioTextures";

export interface ScreenRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface MatrixScreenAnchor {
  x: number;
  y: number;
  presence: number;
}

export interface StudioHallwayHandle {
  stepSlot: (direction: 1 | -1) => void;
  focusById: (id: string) => void;
  openDoorAndEnter: (doorId: string) => void;
  stepBack: () => void;
  getCurrentAngle: () => number;
  toggleLookBack: () => void;
  isLookingBack: () => boolean;
}

interface StudioHallway3DProps {
  theme: Theme;
  initialAngle: number | null;
  reducedMotion: boolean;
  isOverlayOpen: boolean;
  matrixActive: boolean;
  onFocusChange: (anchor: SceneAnchor | null, pillPos: { x: number; y: number } | null) => void;
  onActivateAnchor: (anchor: SceneAnchor, rect: ScreenRect) => void;
  onAngleChange: (th: number) => void;
  onHoverChange?: (anchor: SceneAnchor | null) => void;
  onMatrixScreenPos?: (pos: MatrixScreenAnchor | null) => void;
  onLookBackChange?: (lookingBack: boolean) => void;
  onTimeOfDay?: (tod: TimeOfDay) => void;
  onReady: () => void;
}

let softwareGlProbe: boolean | null = null;

function detectSoftwareWebGL(): boolean {
  if (typeof document === "undefined") return false;
  if (softwareGlProbe !== null) return softwareGlProbe;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) {
      softwareGlProbe = true;
      return true;
    }
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? "");
    // Safari/iOS enforces a much tighter WebGL-context budget than desktop
    // Chromium. Release the probe context before creating the real renderer.
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    softwareGlProbe = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return softwareGlProbe;
  } catch {
    return false;
  }
}

const _v = new THREE.Vector3();
const _box = new THREE.Box3();

function applyCoverFit(tex: THREE.Texture, targetAspect: number) {
  const img = tex.image as { width?: number; height?: number } | undefined;
  const iw = img?.width ?? 0;
  const ih = img?.height ?? 0;
  if (iw <= 0 || ih <= 0) return;
  const imgAspect = iw / ih;
  if (imgAspect > targetAspect) {
    const scale = targetAspect / imgAspect;
    tex.repeat.set(scale, 1);
    tex.offset.set((1 - scale) / 2, 0);
  } else {
    const scale = imgAspect / targetAspect;
    tex.repeat.set(1, scale);
    tex.offset.set(0, (1 - scale) / 2);
  }
  tex.needsUpdate = true;
}

/**
 * How many artwork textures may be in flight at once.
 *
 * The hallway hangs 24 pieces (~2.3 MB). Requesting all of them simultaneously
 * saturated the connection on slow links and left the scene unable to settle,
 * which is what made the app feel like it was not loading.
 */
const FRAME_TEXTURE_CONCURRENCY = 4;

/** Frames near the visitor that must resolve before the hallway is revealed. */
const FRAME_TEXTURE_PRIORITY_COUNT = 4;

/**
 * Hard ceiling on the preload hand-off. Whatever is still outstanding after
 * this is streamed in behind the already-visible scene, so a stalled request
 * can never hold the reveal.
 */
const FRAME_TEXTURE_READY_TIMEOUT_MS = 2500;

/** Shortest angular distance between two wall angles, in radians. */
function angleDistance(a: number, b: number) {
  const twoPi = Math.PI * 2;
  let d = Math.abs(a - b) % twoPi;
  if (d > Math.PI) d = twoPi - d;
  return d;
}

export const StudioHallway3D = forwardRef<StudioHallwayHandle, StudioHallway3DProps>(
  function StudioHallway3D(props, ref) {
    const {
      theme,
      initialAngle,
      reducedMotion,
      isOverlayOpen,
      matrixActive,
      onFocusChange,
      onActivateAnchor,
      onAngleChange,
      onHoverChange,
      onMatrixScreenPos,
      onLookBackChange,
      onTimeOfDay,
      onReady,
    } = props;

    const mountRef = useRef<HTMLDivElement>(null);

    const cbRef = useRef({
      onFocusChange,
      onActivateAnchor,
      onAngleChange,
      onHoverChange,
      onMatrixScreenPos,
      onLookBackChange,
      onTimeOfDay,
      onReady,
    });
    cbRef.current = {
      onFocusChange,
      onActivateAnchor,
      onAngleChange,
      onHoverChange,
      onMatrixScreenPos,
      onLookBackChange,
      onTimeOfDay,
      onReady,
    };

    const flagsRef = useRef({ reducedMotion, isOverlayOpen, matrixActive });
    flagsRef.current = { reducedMotion, isOverlayOpen, matrixActive };

    const themeRef = useRef<((t: Theme) => void) | null>(null);
    const wakeRef = useRef<(() => void) | null>(null);
    const apiRef = useRef<StudioHallwayHandle>({
      stepSlot: () => {},
      focusById: () => {},
      openDoorAndEnter: () => {},
      stepBack: () => {},
      getCurrentAngle: () => 0,
      toggleLookBack: () => {},
      isLookingBack: () => false,
    });

    useImperativeHandle(ref, () => ({
      stepSlot: (d) => apiRef.current.stepSlot(d),
      focusById: (id) => apiRef.current.focusById(id),
      openDoorAndEnter: (id) => apiRef.current.openDoorAndEnter(id),
      stepBack: () => apiRef.current.stepBack(),
      getCurrentAngle: () => apiRef.current.getCurrentAngle(),
      toggleLookBack: () => apiRef.current.toggleLookBack(),
      isLookingBack: () => apiRef.current.isLookingBack(),
    }));

    useEffect(() => {
      themeRef.current?.(theme);
    }, [theme]);

    useEffect(() => {
      wakeRef.current?.();
    }, [matrixActive]);

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const scene3d: HallwayScene = buildHallwayScene();
      const anchors = sceneAnchors(scene3d);
      const anchorAngles = anchors.map((a) => a.angle);

      const isSoftwareGl = detectSoftwareWebGL();
      const disposables: Array<{ dispose: () => void }> = [];
      const track = <T extends { dispose: () => void }>(item: T): T => {
        disposables.push(item);
        return item;
      };

      /* ------------------------------------------------------------ */
      /* Renderer (with Stencil Buffer for Window-Only Exterior View)  */
      /* ------------------------------------------------------------ */

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: "high-performance",
        alpha: false,
        stencil: true,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.96;
      renderer.shadowMap.enabled = false;
      renderer.autoClear = false;

      const initialW = container.clientWidth || window.innerWidth;
      const initialH = container.clientHeight || window.innerHeight;
      let dprCap = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dprCap);
      renderer.setSize(initialW, initialH);
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      // 4 clean render passes:
      // 1. hallwayScene  -> opaque architectural walls, floor, ceiling, doors, frames, mullions
      // 2. portalScene   -> depth-tested invisible window masks writing stencil = 1
      // 3. exteriorScene -> sky dome, city horizon, sun/moon, occasional birds ONLY where stencil === 1
      // 4. glassScene    -> linen side drapes & translucent glass reflections inside stencil === 1
      const scene = new THREE.Scene();
      const portalScene = new THREE.Scene();
      const exteriorScene = new THREE.Scene();
      const glassScene = new THREE.Scene();

      const camera = new THREE.PerspectiveCamera(
        fovForViewport(initialW, initialH),
        initialW / initialH,
        0.22,
        140,
      );
      // Safari/WebKit can preserve a stale camera basis when a canvas is
      // recreated after a mobile orientation change. Set both explicitly so
      // the hallway always opens upright.
      camera.up.set(0, 1, 0);
      camera.rotation.order = "YXZ";

      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envTarget = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      glassScene.environment = envTarget.texture;
      roomEnv.dispose();
      pmrem.dispose();
      track(envTarget);

      const maxAniso = renderer.capabilities.getMaxAnisotropy();

      /* ------------------------------------------------------------ */
      /* Time of day & Initial Theme Resolution                        */
      /* ------------------------------------------------------------ */

      let tod = computeTimeOfDay();
      cbRef.current.onTimeOfDay?.(tod);

      let currentTheme: Theme =
        typeof document !== "undefined" && document.documentElement.classList.contains("light")
          ? "light"
          : theme;
      const isDark = () => currentTheme === "dark";
      const initialPalette = isDark() ? NIGHT_PALETTE : DAY_PALETTE;

      scene.background = new THREE.Color(initialPalette.bgHex);
      scene.fog = new THREE.FogExp2(initialPalette.fogHex, 0.011);

      /* ------------------------------------------------------------ */
      /* Procedural Architectural Textures & Materials                 */
      /* ------------------------------------------------------------ */

      const floorTextures = createFloorTextures(maxAniso);
      track(floorTextures.map);
      track(floorTextures.roughnessMap);

      const wallTextures = createAcousticWallTextures(maxAniso);
      track(wallTextures.map);
      track(wallTextures.bumpMap);

      const drapeTex = track(createDrapeTexture(maxAniso));
      const poolTex = track(createDoorFloorGlowTexture());

      const floorMat = track(
        new THREE.MeshPhysicalMaterial({
          color: isDark() ? 0x6c5949 : 0xc6b097,
          map: floorTextures.map,
          roughnessMap: floorTextures.roughnessMap,
          roughness: 0.48,
          metalness: 0.04,
          clearcoat: 0.28,
          clearcoatRoughness: 0.34,
        }),
      );

      // Outer wall (`BackSide`) faces INWARD toward corridor camera -> 100% solid opaque plaster
      const outerWallMat = track(
        new THREE.MeshStandardMaterial({
          color: isDark() ? 0x56525e : 0xebe6dd,
          map: wallTextures.map,
          bumpMap: wallTextures.bumpMap,
          bumpScale: 0.014,
          roughness: 0.86,
          metalness: 0.02,
          side: THREE.BackSide,
        }),
      );

      // Inner windowed wall (`FrontSide`) faces OUTWARD toward corridor camera -> solid piers & jambs
      const innerWallMat = track(
        new THREE.MeshStandardMaterial({
          color: isDark() ? 0x4b4752 : 0xe4dfd6,
          map: wallTextures.map,
          bumpMap: wallTextures.bumpMap,
          bumpScale: 0.014,
          roughness: 0.88,
          metalness: 0.02,
          side: THREE.FrontSide,
        }),
      );

      const walnutMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0x30241b,
          roughness: 0.42,
          metalness: 0.08,
          clearcoat: 0.3,
          clearcoatRoughness: 0.34,
        }),
      );

      const outerWalnutMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0x30241b,
          roughness: 0.42,
          metalness: 0.08,
          clearcoat: 0.3,
          clearcoatRoughness: 0.34,
          side: THREE.BackSide,
        }),
      );

      const alcoveBackMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x16141a,
          roughness: 0.78,
          metalness: 0.05,
        }),
      );

      const brassMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xb59150,
          roughness: 0.28,
          metalness: 0.9,
          clearcoat: 0.4,
        }),
      );

      const trimMat = track(
        new THREE.MeshStandardMaterial({
          color: isDark() ? 0xdcd9d4 : 0xfaf8f5,
          roughness: 0.42,
          metalness: 0.26,
        }),
      );

      const coveMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xfff3de,
          emissiveIntensity: initialPalette.coveIntensity,
          roughness: 0.3,
        }),
      );

      const ceilingMat = track(
        new THREE.MeshStandardMaterial({
          color: isDark() ? 0x171922 : 0xebe8e1,
          roughness: 0.92,
          metalness: 0.02,
          side: THREE.FrontSide,
        }),
      );

      /* ------------------------------------------------------------ */
      /* Solid Corridor Shell: Annular Floor, Ceiling & Solid Walls    */
      /* ------------------------------------------------------------ */

      const floorGeo = track(
        new THREE.RingGeometry(HALLWAY_R_INNER - 0.14, HALLWAY_R_OUTER + 0.24, 128),
      );
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);

      const ceilingGeo = track(
        new THREE.RingGeometry(HALLWAY_R_INNER - 0.14, HALLWAY_R_OUTER + 0.24, 128),
      );
      const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
      // Faces -Y downward into the corridor so the ceiling is solid from inside
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.y = HALLWAY_WALL_HEIGHT;
      scene.add(ceiling);

      const addArcWall = (
        thStart: number,
        thEnd: number,
        yBottom: number,
        yTop: number,
        radius: number,
        material: THREE.Material,
      ) => {
        const span = thEnd - thStart;
        if (span <= 0.0015) return;
        const height = yTop - yBottom;
        if (height <= 0.001) return;
        const segs = Math.max(3, Math.ceil((span / (Math.PI * 2)) * 72));
        const geo = track(
          new THREE.CylinderGeometry(
            radius,
            radius,
            height,
            segs,
            1,
            true,
            Math.PI / 2 - thEnd,
            span,
          ),
        );
        const mesh = new THREE.Mesh(geo, material);
        mesh.position.y = yBottom + height / 2;
        scene.add(mesh);
      };

      const DOOR_HEIGHT = 2.95;

      const doorOpenings = scene3d.doors
        .map((d) => ({
          start: d.angle - d.halfWidth,
          end: d.angle + d.halfWidth,
          yBottom: 0,
          yTop: DOOR_HEIGHT,
        }))
        .sort((a, b) => a.start - b.start);

      for (const span of computeWallArcSpans(HALLWAY_WALL_HEIGHT, doorOpenings, true)) {
        addArcWall(span.start, span.end, span.yBottom, span.yTop, HALLWAY_R_OUTER, outerWallMat);
      }

      // Baseboards: solid around the outer wall (except doorways) and continuous on inner wall
      for (const span of computeWallArcSpans(0.2, doorOpenings, false)) {
        addArcWall(span.start, span.end, 0, 0.2, HALLWAY_R_OUTER - 0.04, outerWalnutMat);
      }

      const winOpenings = scene3d.windows
        .map((w) => {
          const half = Math.atan2(w.width / 2, HALLWAY_R_INNER);
          return {
            start: w.angle - half,
            end: w.angle + half,
            yBottom: w.sillY,
            yTop: w.sillY + w.height,
          };
        })
        .sort((a, b) => a.start - b.start);

      for (const span of computeWallArcSpans(HALLWAY_WALL_HEIGHT, winOpenings, true)) {
        addArcWall(span.start, span.end, span.yBottom, span.yTop, HALLWAY_R_INNER, innerWallMat);
      }

      const innerBaseGeo = track(
        new THREE.CylinderGeometry(
          HALLWAY_R_INNER + 0.04,
          HALLWAY_R_INNER + 0.04,
          0.2,
          128,
          1,
          true,
        ),
      );
      const innerBase = new THREE.Mesh(innerBaseGeo, walnutMat);
      innerBase.position.y = 0.1;
      scene.add(innerBase);

      const coveOuter = new THREE.Mesh(
        track(new THREE.TorusGeometry(HALLWAY_R_OUTER - 0.16, 0.04, 8, 128)),
        coveMat,
      );
      coveOuter.rotation.x = Math.PI / 2;
      coveOuter.position.y = HALLWAY_WALL_HEIGHT - 0.16;
      scene.add(coveOuter);

      const coveInner = new THREE.Mesh(
        track(new THREE.TorusGeometry(HALLWAY_R_INNER + 0.16, 0.04, 8, 128)),
        coveMat,
      );
      coveInner.rotation.x = Math.PI / 2;
      coveInner.position.y = HALLWAY_WALL_HEIGHT - 0.16;
      scene.add(coveInner);

      const ribLen = HALLWAY_R_OUTER - HALLWAY_R_INNER + 0.1;
      const ribMid = (HALLWAY_R_INNER + HALLWAY_R_OUTER) / 2;
      const ribGeo = track(new THREE.BoxGeometry(ribLen, 0.2, 0.16));
      for (let i = 0; i < 28; i++) {
        const ang = (i * Math.PI * 2) / 28;
        const g = new THREE.Group();
        g.position.set(ribMid * Math.cos(ang), HALLWAY_WALL_HEIGHT - 0.11, ribMid * Math.sin(ang));
        g.rotation.y = -ang;
        g.add(new THREE.Mesh(ribGeo, walnutMat));
        scene.add(g);
      }

      /* ------------------------------------------------------------ */
      /* Exterior Vista (Stencil-Gated ONLY Through Inner Windows)     */
      /* ------------------------------------------------------------ */

      const skyMat = track(
        new THREE.MeshBasicMaterial({
          map: track(createSkyTexture(tod, maxAniso)),
          side: THREE.BackSide,
          fog: false,
          depthTest: false,
          depthWrite: false,
          stencilWrite: true,
          stencilWriteMask: 0x00,
          stencilFuncMask: 0xff,
          stencilRef: 1,
          stencilFunc: THREE.EqualStencilFunc,
          stencilFail: THREE.KeepStencilOp,
          stencilZFail: THREE.KeepStencilOp,
          stencilZPass: THREE.KeepStencilOp,
        }),
      );
      const skyGeo = track(new THREE.CylinderGeometry(46, 46, 62, 128, 1, true));
      const skyMesh = new THREE.Mesh(skyGeo, skyMat);
      skyMesh.position.y = 1.6 + 0.12 * 62;
      exteriorScene.add(skyMesh);

      const birdTex = track(createBirdTexture());
      const birdMat = track(
        new THREE.MeshBasicMaterial({
          map: birdTex,
          transparent: true,
          opacity: 0.88,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
          stencilWrite: true,
          stencilWriteMask: 0x00,
          stencilFuncMask: 0xff,
          stencilRef: 1,
          stencilFunc: THREE.EqualStencilFunc,
          stencilFail: THREE.KeepStencilOp,
          stencilZFail: THREE.KeepStencilOp,
          stencilZPass: THREE.KeepStencilOp,
        }),
      );
      const birdGeo = track(new THREE.PlaneGeometry(1.35, 1.35));
      const FLOCK_SIZE = 5;
      const birds: Array<{
        mesh: THREE.Mesh;
        radius: number;
        angOffset: number;
        yOffset: number;
        bobPhase: number;
      }> = [];
      for (let i = 0; i < FLOCK_SIZE; i++) {
        const mesh = new THREE.Mesh(birdGeo, birdMat);
        mesh.visible = false;
        exteriorScene.add(mesh);
        birds.push({
          mesh,
          radius: 30 + i * 2.1,
          angOffset: (i - 2) * 0.045,
          yOffset: (i % 3) * 0.75,
          bobPhase: i * 1.15,
        });
      }

      /* ------------------------------------------------------------ */
      /* Doors & Solid Recessed Vestibules                             */
      /* ------------------------------------------------------------ */

      interface DoorRig {
        door: SceneDoor;
        group: THREE.Group;
        leafPivot: THREE.Group;
        portalMat: THREE.MeshBasicMaterial;
        sconceMat: THREE.MeshStandardMaterial;
        glowMat: THREE.MeshBasicMaterial;
        signMat: THREE.MeshBasicMaterial;
        hover: number;
        focus: number;
        closeAmt: number;
        closing: boolean;
        openAmt: number;
        opening: boolean;
      }
      const doorRigs: DoorRig[] = [];
      const interactables: THREE.Mesh[] = [];
      const anchorById = new Map<string, SceneAnchor>();
      const planeById = new Map<string, THREE.Mesh>();

      const jambGeo = track(new THREE.BoxGeometry(0.16, DOOR_HEIGHT, 0.34));
      const headerGeo = track(new THREE.BoxGeometry(2.1, 0.2, 0.34));
      const alcoveSideGeo = track(new THREE.BoxGeometry(0.14, DOOR_HEIGHT, 0.55));
      const alcoveBackGeo = track(new THREE.PlaneGeometry(1.88, DOOR_HEIGHT));
      const alcoveTopGeo = track(new THREE.PlaneGeometry(1.88, 0.55));
      const leafGeo = track(new THREE.BoxGeometry(1.5, 2.72, 0.08));
      const kickGeo = track(new THREE.BoxGeometry(1.46, 0.22, 0.09));
      const handleGeo = track(new THREE.BoxGeometry(0.2, 0.04, 0.08));
      const portalGeo = track(new THREE.PlaneGeometry(1.62, 2.8));
      const signGeo = track(new THREE.PlaneGeometry(1.7, 0.58));
      const glowGeo = track(new THREE.PlaneGeometry(2.8, 2.8));
      const hitGeo = track(new THREE.BoxGeometry(2.1, 3.2, 0.5));
      const thresholdGeo = track(new THREE.BoxGeometry(1.9, 0.03, 0.4));
      const sconceGeo = track(new THREE.BoxGeometry(1.1, 0.05, 0.16));

      for (const door of scene3d.doors) {
        const group = new THREE.Group();
        const r = HALLWAY_R_OUTER - 0.05;
        group.position.set(r * Math.cos(door.angle), 0, r * Math.sin(door.angle));
        group.lookAt(0, 0, 0);
        // lookAt points the group's -Z axis toward the center. PlaneGeometry's
        // front face is +Z, so turn the doorway facade around to face visitors.
        group.rotateY(Math.PI);

        const jl = new THREE.Mesh(jambGeo, walnutMat);
        jl.position.set(-0.98, DOOR_HEIGHT / 2, 0.1);
        group.add(jl);
        const jr = new THREE.Mesh(jambGeo, walnutMat);
        jr.position.set(0.98, DOOR_HEIGHT / 2, 0.1);
        group.add(jr);
        const hd = new THREE.Mesh(headerGeo, trimMat);
        hd.position.set(0, DOOR_HEIGHT + 0.02, 0.1);
        group.add(hd);
        const th = new THREE.Mesh(thresholdGeo, brassMat);
        th.position.set(0, 0.02, 0.12);
        group.add(th);

        // Solid architectural vestibule behind each door opening (never exposes sky void)
        const alcL = new THREE.Mesh(alcoveSideGeo, alcoveBackMat);
        alcL.position.set(-0.9, DOOR_HEIGHT / 2, -0.24);
        group.add(alcL);
        const alcR = new THREE.Mesh(alcoveSideGeo, alcoveBackMat);
        alcR.position.set(0.9, DOOR_HEIGHT / 2, -0.24);
        group.add(alcR);
        const alcTop = new THREE.Mesh(alcoveTopGeo, alcoveBackMat);
        alcTop.rotation.x = Math.PI / 2;
        alcTop.position.set(0, DOOR_HEIGHT - 0.05, -0.24);
        group.add(alcTop);
        const alcBack = new THREE.Mesh(alcoveBackGeo, alcoveBackMat);
        alcBack.position.set(0, DOOR_HEIGHT / 2, -0.46);
        group.add(alcBack);

        const portalMat = track(
          new THREE.MeshBasicMaterial({
            color: door.accentHex,
            transparent: true,
            opacity: 0.24,
            depthWrite: false,
          }),
        );
        const portal = new THREE.Mesh(portalGeo, portalMat);
        portal.position.set(0, 1.42, -0.43);
        group.add(portal);

        const glowMat = track(
          new THREE.MeshBasicMaterial({
            color: door.accentHex,
            map: poolTex,
            transparent: true,
            opacity: 0.22,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        );
        const glow = new THREE.Mesh(glowGeo, glowMat);
        glow.rotation.x = -Math.PI / 2;
        glow.position.set(0, 0.02, -1.15);
        group.add(glow);

        const leafPivot = new THREE.Group();
        leafPivot.position.set(-0.75, 1.4, 0.08);
        leafPivot.rotation.y = door.isExit ? -1.15 : 0.16;
        const leaf = new THREE.Mesh(leafGeo, walnutMat);
        leaf.position.set(0.75, 0, 0);
        leafPivot.add(leaf);
        const kick = new THREE.Mesh(kickGeo, brassMat);
        kick.position.set(0.75, -1.24, 0.015);
        leafPivot.add(kick);
        const handle = new THREE.Mesh(handleGeo, brassMat);
        handle.position.set(1.34, -0.02, 0.07);
        leafPivot.add(handle);
        group.add(leafPivot);

        const sconceMat = track(
          new THREE.MeshStandardMaterial({
            color: door.accentHex,
            emissive: door.accentHex,
            emissiveIntensity: 0.5,
            roughness: 0.3,
            metalness: 0.6,
          }),
        );
        const sconce = new THREE.Mesh(sconceGeo, sconceMat);
        sconce.position.set(0, DOOR_HEIGHT + 0.16, 0.2);
        group.add(sconce);

        const signMat = track(
          new THREE.MeshBasicMaterial({
            map: createDoorSignTexture(door, isDark(), maxAniso),
            side: THREE.DoubleSide,
          }),
        );
        const sign = new THREE.Mesh(signGeo, signMat);
        sign.position.set(0, DOOR_HEIGHT + 0.62, -0.06);
        group.add(sign);

        const hit = new THREE.Mesh(hitGeo, track(new THREE.MeshBasicMaterial({ visible: false })));
        hit.position.set(0, 1.6, 0.2);
        hit.userData.anchorId = door.id;
        group.add(hit);
        interactables.push(hit);

        scene.add(group);
        anchorById.set(door.id, door);
        planeById.set(door.id, portal);

        doorRigs.push({
          door,
          group,
          leafPivot,
          portalMat,
          sconceMat,
          glowMat,
          signMat,
          hover: 0,
          focus: 0,
          closeAmt: 0,
          closing: false,
          openAmt: 0,
          opening: false,
        });
      }

      /* ------------------------------------------------------------ */
      /* Wall Frames (Museum Molding, Wall Shadow, Mat, Glass & Lamp)  */
      /* ------------------------------------------------------------ */

      interface FrameRig {
        frame: SceneFrame;
        group: THREE.Group;
        bezelMat: THREE.MeshPhysicalMaterial;
        lampWashMat: THREE.MeshBasicMaterial;
        hover: number;
        focus: number;
      }
      const frameRigs: FrameRig[] = [];
      const texLoader = new THREE.TextureLoader();
      const texCache = new Map<string, THREE.Texture>();
      const pendingFrameTextures = new Set(scene3d.frames.map((frame) => frame.imageUrl));
      let readyReported = false;
      // Frames nearest the visitor's entry angle resolve first, so the wall the
      // scene opens on is complete before anything behind the camera loads.
      const entryAngleRef = initialAngle ?? scene3d.entryAngle + 0.35;
      const priorityUrls = [...scene3d.frames]
        .sort(
          (a, b) => angleDistance(a.angle, entryAngleRef) - angleDistance(b.angle, entryAngleRef),
        )
        .slice(0, FRAME_TEXTURE_PRIORITY_COUNT)
        .map((frame) => frame.imageUrl);
      const prioritySet = new Set(priorityUrls);
      let priorityOutstanding = priorityUrls.length;
      const reportReady = () => {
        if (readyReported) return;
        readyReported = true;
        cbRef.current.onReady();
      };
      const settlePriority = () => {
        if (priorityOutstanding <= 0) reportReady();
      };
      // Safety net: never let a hung request hold the loading veil.
      const readyFallback = window.setTimeout(reportReady, FRAME_TEXTURE_READY_TIMEOUT_MS);
      /** Bounded worker pool over the artwork queue. */
      const texQueue: Array<() => void> = [];
      let texActive = 0;
      const pumpTexQueue = () => {
        while (texActive < FRAME_TEXTURE_CONCURRENCY && texQueue.length > 0) {
          const start = texQueue.shift();
          if (start) start();
        }
      };
      const enqueueTexLoad = (start: () => void) => {
        texQueue.push(start);
        pumpTexQueue();
      };
      const artW = HALLWAY_FRAME_W - 0.16;
      const artH = HALLWAY_FRAME_H - 0.18;
      const artTargetAspect = artW / artH;

      const outerFrameW = HALLWAY_FRAME_W + 0.14;
      const outerFrameH = HALLWAY_FRAME_H + 0.14;
      const railThick = 0.075;
      const railDepth = 0.074;

      const frameShadowTex = track(createContactShadowTexture());
      const frameShadowMat = track(
        new THREE.MeshBasicMaterial({
          map: frameShadowTex,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: 2,
          polygonOffsetUnits: 2,
        }),
      );
      const frameShadowGeo = track(new THREE.PlaneGeometry(outerFrameW + 0.28, outerFrameH + 0.28));

      const railHorizGeo = track(new THREE.BoxGeometry(outerFrameW, railThick, railDepth));
      const railVertGeo = track(new THREE.BoxGeometry(railThick, HALLWAY_FRAME_H, railDepth));
      const filletHorizGeo = track(new THREE.BoxGeometry(artW + 0.02, 0.014, 0.016));
      const filletVertGeo = track(new THREE.BoxGeometry(0.014, artH + 0.02, 0.016));

      const matGeo = track(new THREE.PlaneGeometry(HALLWAY_FRAME_W, HALLWAY_FRAME_H));
      const artGeo = track(new THREE.PlaneGeometry(artW, artH));
      const frameGlassGeo = track(
        new THREE.PlaneGeometry(HALLWAY_FRAME_W - 0.02, HALLWAY_FRAME_H - 0.02),
      );

      const lampStemGeo = track(new THREE.BoxGeometry(0.018, 0.024, 0.16));
      const lampHoodGeo = track(new THREE.BoxGeometry(0.68, 0.042, 0.088));
      const lampWashGeo = track(new THREE.PlaneGeometry(HALLWAY_FRAME_W + 0.1, 0.85));

      const matBoardMat = track(
        new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.92, metalness: 0.01 }),
      );
      const frameGlassMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xeef6ff,
          roughness: 0.07,
          metalness: 0.08,
          clearcoat: 1.0,
          clearcoatRoughness: 0.08,
          transparent: true,
          opacity: 0.085,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      );

      for (const frame of scene3d.frames) {
        const group = new THREE.Group();
        // Stand slightly inside cylinder sagitta so edges never clip curved wall
        const r = HALLWAY_R_OUTER - 0.05;
        group.position.set(r * Math.cos(frame.angle), 0, r * Math.sin(frame.angle));
        group.lookAt(0, 0, 0);
        // Keep artwork, glass, shadow, and picture light on the gallery side.
        group.rotateY(Math.PI);

        const wallShadow = new THREE.Mesh(frameShadowGeo, frameShadowMat);
        wallShadow.position.set(0, HALLWAY_FRAME_Y - 0.02, 0.008);
        group.add(wallShadow);

        const bezelMat = track(
          new THREE.MeshPhysicalMaterial({
            color: 0x201915,
            emissive: 0xfff3d8,
            emissiveIntensity: 0,
            roughness: 0.3,
            metalness: 0.42,
            clearcoat: 0.38,
            clearcoatRoughness: 0.28,
          }),
        );

        // 4 architectural rails forming a recessed rabbet around mat & artwork
        const railTop = new THREE.Mesh(railHorizGeo, bezelMat);
        railTop.position.set(0, HALLWAY_FRAME_Y + (outerFrameH - railThick) / 2, railDepth / 2);
        group.add(railTop);
        const railBottom = new THREE.Mesh(railHorizGeo, bezelMat);
        railBottom.position.set(0, HALLWAY_FRAME_Y - (outerFrameH - railThick) / 2, railDepth / 2);
        group.add(railBottom);
        const railLeft = new THREE.Mesh(railVertGeo, bezelMat);
        railLeft.position.set(-(outerFrameW - railThick) / 2, HALLWAY_FRAME_Y, railDepth / 2);
        group.add(railLeft);
        const railRight = new THREE.Mesh(railVertGeo, bezelMat);
        railRight.position.set((outerFrameW - railThick) / 2, HALLWAY_FRAME_Y, railDepth / 2);
        group.add(railRight);

        // Archival mat board sits cleanly recessed inside the molding
        const board = new THREE.Mesh(matGeo, matBoardMat);
        board.position.set(0, HALLWAY_FRAME_Y, 0.036);
        group.add(board);

        // Slim brushed-brass inner bevel fillet framing the photograph
        const filT = new THREE.Mesh(filletHorizGeo, brassMat);
        filT.position.set(0, HALLWAY_FRAME_Y + artH / 2 + 0.007, 0.044);
        group.add(filT);
        const filB = new THREE.Mesh(filletHorizGeo, brassMat);
        filB.position.set(0, HALLWAY_FRAME_Y - artH / 2 - 0.007, 0.044);
        group.add(filB);
        const filL = new THREE.Mesh(filletVertGeo, brassMat);
        filL.position.set(-artW / 2 - 0.007, HALLWAY_FRAME_Y, 0.044);
        group.add(filL);
        const filR = new THREE.Mesh(filletVertGeo, brassMat);
        filR.position.set(artW / 2 + 0.007, HALLWAY_FRAME_Y, 0.044);
        group.add(filR);

        const artMat = track(
          new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.36,
            metalness: 0.02,
            emissive: 0xfff8ef,
            emissiveIntensity: 0.04,
            side: THREE.DoubleSide,
          }),
        );
        let tex = texCache.get(frame.imageUrl);
        if (!tex) {
          const isPriority = prioritySet.has(frame.imageUrl);
          const settledForFrame = () => {
            pendingFrameTextures.delete(frame.imageUrl);
            if (!isPriority) return;
            priorityOutstanding -= 1;
            settlePriority();
          };
          enqueueTexLoad(() => {
            texActive += 1;
            tex = track(
              texLoader.load(
                frame.imageUrl,
                (loaded) => {
                  applyCoverFit(loaded, artTargetAspect);
                  artMat.needsUpdate = true;
                  settledForFrame();
                  texActive -= 1;
                  pumpTexQueue();
                  requestRender();
                },
                undefined,
                () => {
                  /* keep blank cream surface gracefully if a texture fails to fetch */
                  settledForFrame();
                  texActive -= 1;
                  pumpTexQueue();
                },
              ),
            );
            const queued = tex;
            queued.colorSpace = THREE.SRGBColorSpace;
            queued.anisotropy = maxAniso;
            queued.minFilter = THREE.LinearMipmapLinearFilter;
            queued.magFilter = THREE.LinearFilter;
            texCache.set(frame.imageUrl, queued);
            artMat.map = queued;
            artMat.needsUpdate = true;
          });
        } else if (tex.image) {
          applyCoverFit(tex, artTargetAspect);
        }
        if (tex) artMat.map = tex;

        const art = new THREE.Mesh(artGeo, artMat);
        art.position.set(0, HALLWAY_FRAME_Y, -0.06);
        art.userData.anchorId = frame.id;
        group.add(art);
        interactables.push(art);

        const frameGlass = new THREE.Mesh(frameGlassGeo, frameGlassMat);
        frameGlass.position.set(0, HALLWAY_FRAME_Y, 0.066);
        frameGlass.renderOrder = 4;
        group.add(frameGlass);

        // Overhead brass gallery picture light & soft warm art wash
        const lampY = HALLWAY_FRAME_Y + outerFrameH / 2 + 0.14;
        const stemL = new THREE.Mesh(lampStemGeo, brassMat);
        stemL.position.set(-0.2, lampY, 0.09);
        group.add(stemL);
        const stemR = new THREE.Mesh(lampStemGeo, brassMat);
        stemR.position.set(0.2, lampY, 0.09);
        group.add(stemR);
        const lampHood = new THREE.Mesh(lampHoodGeo, brassMat);
        lampHood.position.set(0, lampY - 0.01, 0.175);
        lampHood.rotation.x = 0.25;
        group.add(lampHood);

        const lampWashMat = track(
          new THREE.MeshBasicMaterial({
            color: 0xffefd2,
            map: poolTex,
            transparent: true,
            opacity: isDark() ? 0.2 : 0.08,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        );
        const lampWash = new THREE.Mesh(lampWashGeo, lampWashMat);
        lampWash.position.set(0, HALLWAY_FRAME_Y + outerFrameH * 0.28, 0.072);
        lampWash.renderOrder = 3;
        group.add(lampWash);

        scene.add(group);
        anchorById.set(frame.id, frame);
        planeById.set(frame.id, art);

        frameRigs.push({ frame, group, bezelMat, lampWashMat, hover: 0, focus: 0 });
      }

      /* ------------------------------------------------------------ */
      /* Windows: Mullions, Stencil Cutout Portals, Drapes & Floor Glow */
      /* ------------------------------------------------------------ */

      const winSillGeo = track(new THREE.BoxGeometry(3.64, 0.14, 0.48));
      const winJambGeo = track(new THREE.BoxGeometry(0.14, 3.74, 0.4));
      const winLintelGeo = track(new THREE.BoxGeometry(3.64, 0.14, 0.42));
      const winGlassGeo = track(new THREE.PlaneGeometry(3.4, 3.6));
      const winMullionGeo = track(new THREE.BoxGeometry(0.055, 3.6, 0.08));
      const winTransomGeo = track(new THREE.BoxGeometry(3.4, 0.05, 0.07));
      const drapeGeo = track(new THREE.PlaneGeometry(0.46, 3.55));
      const floorPoolGeo = track(new THREE.PlaneGeometry(4.2, 3.4));

      // Stencil mask material: writes stencil = 1 wherever the open window pane passes scene depth test
      const windowStencilMaskMat = track(
        new THREE.MeshBasicMaterial({
          colorWrite: false,
          depthWrite: false,
          depthTest: true,
          side: THREE.DoubleSide,
          stencilWrite: true,
          stencilWriteMask: 0xff,
          stencilFuncMask: 0xff,
          stencilRef: 1,
          stencilFunc: THREE.AlwaysStencilFunc,
          stencilFail: THREE.KeepStencilOp,
          stencilZFail: THREE.KeepStencilOp,
          stencilZPass: THREE.ReplaceStencilOp,
        }),
      );

      const glassMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xdbeafe,
          roughness: 0.08,
          metalness: 0.04,
          transparent: true,
          opacity: 0.12,
          side: THREE.DoubleSide,
          depthWrite: false,
          stencilWrite: true,
          stencilWriteMask: 0x00,
          stencilFuncMask: 0xff,
          stencilRef: 1,
          stencilFunc: THREE.EqualStencilFunc,
          stencilFail: THREE.KeepStencilOp,
          stencilZFail: THREE.KeepStencilOp,
          stencilZPass: THREE.KeepStencilOp,
        }),
      );

      const drapeMat = track(
        new THREE.MeshStandardMaterial({
          color: initialPalette.drapeTint,
          map: drapeTex,
          emissive: initialPalette.drapeEmissive,
          emissiveIntensity: initialPalette.drapeEmissiveIntensity * 0.65,
          roughness: 0.85,
          transparent: true,
          opacity: 0.84,
          depthWrite: false,
          side: THREE.DoubleSide,
          stencilWrite: true,
          stencilWriteMask: 0x00,
          stencilFuncMask: 0xff,
          stencilRef: 1,
          stencilFunc: THREE.EqualStencilFunc,
          stencilFail: THREE.KeepStencilOp,
          stencilZFail: THREE.KeepStencilOp,
          stencilZPass: THREE.KeepStencilOp,
        }),
      );

      const floorPools: THREE.Mesh[] = [];
      const floorPoolMat = track(
        new THREE.MeshBasicMaterial({
          color: initialPalette.shaftColor,
          map: poolTex,
          transparent: true,
          opacity: initialPalette.poolOpacity * 0.45,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );

      for (const win of scene3d.windows) {
        const midY = win.sillY + win.height / 2;
        const rInner = HALLWAY_R_INNER + 0.04;
        const cosA = Math.cos(win.angle);
        const sinA = Math.sin(win.angle);

        // Pass 1 structural frame (sill, jambs, lintel, mullions) inside main scene
        const frameGroup = new THREE.Group();
        frameGroup.position.set(rInner * cosA, 0, rInner * sinA);
        frameGroup.lookAt(2 * rInner * cosA, 0, 2 * rInner * sinA);

        const sill = new THREE.Mesh(winSillGeo, trimMat);
        sill.position.set(0, win.sillY - 0.02, 0.14);
        frameGroup.add(sill);

        const jl = new THREE.Mesh(winJambGeo, walnutMat);
        jl.position.set(-win.width / 2 - 0.05, midY, 0.06);
        frameGroup.add(jl);
        const jr = new THREE.Mesh(winJambGeo, walnutMat);
        jr.position.set(win.width / 2 + 0.05, midY, 0.06);
        frameGroup.add(jr);
        const lintel = new THREE.Mesh(winLintelGeo, walnutMat);
        lintel.position.set(0, win.sillY + win.height + 0.05, 0.06);
        frameGroup.add(lintel);

        const mullion = new THREE.Mesh(winMullionGeo, trimMat);
        mullion.position.set(0, midY, 0.02);
        frameGroup.add(mullion);

        const transom = new THREE.Mesh(winTransomGeo, trimMat);
        transom.position.set(0, win.sillY + win.height * 0.68, 0.02);
        frameGroup.add(transom);

        scene.add(frameGroup);

        // Pass 2 stencil mask pane (slightly behind mullions/sills at r = HALLWAY_R_INNER - 0.02)
        const portalPane = new THREE.Mesh(winGlassGeo, windowStencilMaskMat);
        portalPane.position.set(
          (HALLWAY_R_INNER - 0.02) * cosA,
          midY,
          (HALLWAY_R_INNER - 0.02) * sinA,
        );
        portalPane.lookAt(2 * rInner * cosA, midY, 2 * rInner * sinA);
        portalScene.add(portalPane);

        // Pass 4 sheer drapes + glass reflection inside stencil
        const gGroup = new THREE.Group();
        gGroup.position.set((HALLWAY_R_INNER + 0.01) * cosA, 0, (HALLWAY_R_INNER + 0.01) * sinA);
        gGroup.lookAt(2 * rInner * cosA, 0, 2 * rInner * sinA);

        const glass = new THREE.Mesh(winGlassGeo, glassMat);
        glass.position.set(0, midY, -0.01);
        gGroup.add(glass);

        const drapeL = new THREE.Mesh(drapeGeo, drapeMat);
        drapeL.position.set(-win.width / 2 + 0.24, midY, 0.008);
        gGroup.add(drapeL);

        const drapeR = new THREE.Mesh(drapeGeo, drapeMat);
        drapeR.position.set(win.width / 2 - 0.24, midY, 0.008);
        gGroup.add(drapeR);

        glassScene.add(gGroup);

        // Soft daylight/moonlight pool on floor near inner window
        const pool = new THREE.Mesh(floorPoolGeo, floorPoolMat);
        pool.rotation.x = -Math.PI / 2;
        pool.rotation.z = -win.angle + Math.PI / 2;
        pool.position.set((HALLWAY_R_INNER + 2.0) * cosA, 0.016, (HALLWAY_R_INNER + 2.0) * sinA);
        scene.add(pool);
        floorPools.push(pool);
      }

      /* ------------------------------------------------------------ */
      /* Founder Sigil                                                 */
      /* ------------------------------------------------------------ */

      const sigilTex = track(createSigilTexture(maxAniso));
      const sigilMat = track(
        new THREE.MeshStandardMaterial({
          map: sigilTex,
          emissive: 0xd6b26e,
          emissiveMap: sigilTex,
          emissiveIntensity: 0.24,
          roughness: 0.4,
          metalness: 0.56,
        }),
      );
      const sigilGeo = track(new THREE.PlaneGeometry(2.4, 2.4));
      const sigil = new THREE.Mesh(sigilGeo, sigilMat);
      const sigilR = HALLWAY_R_INNER + 0.07;
      sigil.position.set(
        sigilR * Math.cos(scene3d.sigil.angle),
        2.5,
        sigilR * Math.sin(scene3d.sigil.angle),
      );
      sigil.lookAt(0, 2.5, 0);
      scene.add(sigil);

      const sigilFrame = new THREE.Mesh(
        track(new THREE.TorusGeometry(1.28, 0.035, 8, 64)),
        brassMat,
      );
      sigilFrame.position.copy(sigil.position);
      sigilFrame.lookAt(0, 2.5, 0);
      scene.add(sigilFrame);

      /* ------------------------------------------------------------ */
      /* Lighting                                                      */
      /* ------------------------------------------------------------ */

      const hemi = new THREE.HemisphereLight(0xffffff, 0x3a3228, 1.0);
      scene.add(hemi);

      const glassHemi = new THREE.HemisphereLight(0xffffff, 0x3a3228, 1.0);
      glassScene.add(glassHemi);

      const sun = new THREE.DirectionalLight(0xffffff, 1.35);
      scene.add(sun);

      const fill = new THREE.DirectionalLight(0x9bc4ff, 0.32);
      fill.position.set(-12, 8, -10);
      scene.add(fill);

      // Evenly spaced warm sconces matching bay rhythm so lighting blends evenly as you scroll
      const sconces: THREE.PointLight[] = [];
      const sconceCount = 7;
      for (let i = 0; i < sconceCount; i++) {
        const a = ((i + 0.5) * Math.PI * 2) / sconceCount;
        const pl = new THREE.PointLight(0xfff0d8, 0.9, 24, 1.35);
        pl.position.set(15.2 * Math.cos(a), 4.5, 15.2 * Math.sin(a));
        scene.add(pl);
        sconces.push(pl);
      }

      const applyLightingAndTod = (t: TimeOfDay) => {
        const dark = isDark();
        // Combine real time-of-day with theme lighting mode so switching Day/Night feels coherent
        const effectiveD = dark ? Math.min(t.daylight, 0.22) : Math.max(t.daylight, 0.78);
        const w = t.warmth;

        hemi.intensity = 0.34 + effectiveD * 0.62;
        hemi.color.setHex(effectiveD > 0.5 ? 0xffffff : 0x364d78);
        hemi.groundColor.setHex(effectiveD > 0.5 ? 0x9c8b76 : 0x161412);
        glassHemi.intensity = hemi.intensity;
        glassHemi.color.copy(hemi.color);
        glassHemi.groundColor.copy(hemi.groundColor);

        sun.intensity = 0.24 + effectiveD * 1.1;
        sun.color.setHex(w > 0.4 ? 0xffddb0 : effectiveD > 0.5 ? 0xfff7ea : 0x9ec5ff);
        const el = Math.max(0.08, Math.sin(t.sunElevation));
        sun.position.set(Math.cos(t.sunAzimuth) * 30, el * 26 + 4, Math.sin(t.sunAzimuth) * 30);

        fill.intensity = 0.16 + (1 - effectiveD) * 0.38;

        for (const pl of sconces) {
          pl.intensity = 0.45 + (1 - effectiveD) * 1.45;
          pl.color.setHex(effectiveD > 0.5 ? 0xfff5e4 : 0xffdfad);
        }

        coveMat.emissiveIntensity = 0.28 + (1 - effectiveD) * 0.85;
        floorPoolMat.opacity = 0.08 + effectiveD * 0.18;
        floorPoolMat.color.setHex(effectiveD > 0.5 ? 0xfff6e8 : 0x8fb8ff);
        renderer.toneMappingExposure = 0.88 + effectiveD * 0.08;

        const nextSky = createSkyTexture(t, maxAniso);
        skyMat.map?.dispose();
        skyMat.map = nextSky;
        skyMat.needsUpdate = true;
      };

      applyLightingAndTod(tod);

      /* ------------------------------------------------------------ */
      /* Camera State & Smooth Navigation                              */
      /* ------------------------------------------------------------ */

      let portrait = isPortraitPhone(initialW, initialH);
      const startAngle = initialAngle ?? scene3d.entryAngle + 0.35;
      let currentTh = startAngle;
      let targetTh = startAngle;
      let focused: SceneAnchor | null = null;
      let hoveredId: string | null = null;
      let lookingBack = false;
      let lookBackAmt = 0;
      let lastReportedPill: { x: number; y: number } | null = null;

      type Glide = {
        active: boolean;
        from: CameraPose;
        to: CameraPose;
        start: number;
        duration: number;
      };
      const glide: Glide = {
        active: false,
        from: getWalkPose(startAngle, portrait),
        to: getWalkPose(startAngle, portrait),
        start: 0,
        duration: 880,
      };

      let introActive = !reducedMotion && initialAngle === null;
      const introStart = performance.now();
      const introFrom: CameraPose = {
        ...getWalkPose(startAngle - 0.18, portrait),
        r: getWalkPose(startAngle, portrait).r - 0.45,
      };
      let pose: CameraPose = introActive ? { ...introFrom } : getWalkPose(startAngle, portrait);

      const applyPose = (p: CameraPose) => {
        const { px, py, pz, lx, ly, lz } = poseToPositionAndLookAt(p);
        camera.position.set(px, py, pz);
        camera.lookAt(lx, ly, lz);
        camera.updateMatrixWorld();
      };

      const projectRect = (anchor: SceneAnchor): ScreenRect => {
        const plane = planeById.get(anchor.id);
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        if (!plane) return { left: w / 2 - 100, top: h / 2 - 140, width: 200, height: 280 };
        plane.updateWorldMatrix(true, false);
        _box.setFromObject(plane);
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (let i = 0; i < 8; i++) {
          _v.set(
            i & 1 ? _box.max.x : _box.min.x,
            i & 2 ? _box.max.y : _box.min.y,
            i & 4 ? _box.max.z : _box.min.z,
          );
          _v.project(camera);
          const sx = ((_v.x + 1) / 2) * w;
          const sy = (-(_v.y - 1) / 2) * h;
          if (sx < minX) minX = sx;
          if (sx > maxX) maxX = sx;
          if (sy < minY) minY = sy;
          if (sy > maxY) maxY = sy;
        }
        return {
          left: minX,
          top: minY,
          width: Math.max(40, maxX - minX),
          height: Math.max(40, maxY - minY),
        };
      };

      const reportFocusPill = (anchor: SceneAnchor) => {
        const rect = projectRect(anchor);
        const nextPos = {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height * 0.5,
        };
        if (shouldReportPillMove(lastReportedPill, nextPos)) {
          lastReportedPill = nextPos;
          cbRef.current.onFocusChange(anchor, nextPos);
        }
      };

      const beginGlide = (to: CameraPose, duration: number) => {
        if (duration <= 0) {
          glide.active = false;
          currentTh = to.th;
          targetTh = to.th;
          pose = { ...to };
          applyPose(pose);
          return;
        }
        glide.active = true;
        glide.from = { ...pose };
        glide.to = to;
        glide.start = performance.now();
        glide.duration = duration;
      };

      const focusAnchor = (anchor: SceneAnchor) => {
        introActive = false;
        lookingBack = false;
        focused = anchor;
        lastReportedPill = null;
        const to = getFocusPose(anchor.angle, anchor.side, portrait, currentTh);
        beginGlide(to, reducedMotion ? 0 : 860);
        cbRef.current.onAngleChange(to.th);
        reportFocusPill(anchor);
        requestRender();
      };

      const stepBack = () => {
        if (!focused) return;
        focused = null;
        lastReportedPill = null;
        const to = getWalkPose(currentTh, portrait);
        beginGlide(to, reducedMotion ? 0 : 800);
        cbRef.current.onFocusChange(null, null);
        requestRender();
      };

      const setLookBack = (next: boolean) => {
        if (lookingBack === next) return;
        lookingBack = next;
        if (next) {
          focused = null;
          lastReportedPill = null;
          cbRef.current.onFocusChange(null, null);
        }
        cbRef.current.onLookBackChange?.(next);
        requestRender();
      };

      const openDoorAndEnter = (doorId: string) => {
        const rig = doorRigs.find((d) => d.door.id === doorId);
        if (!rig) return;
        introActive = false;
        lookingBack = false;
        focused = rig.door;
        lastReportedPill = null;

        if (rig.door.isExit) {
          rig.closing = true;
          rig.closeAmt = 0;
        } else {
          rig.opening = true;
          rig.openAmt = 0;
          const focus = getFocusPose(rig.door.angle, "outer", portrait, currentTh);
          beginGlide(
            {
              ...focus,
              r: HALLWAY_R_OUTER - 0.85,
              y: 1.66,
              pitch: 0.01,
            },
            reducedMotion ? 0 : 620,
          );
        }
        requestRender();
      };

      apiRef.current = {
        stepSlot: (dir) => {
          if (focused) stepBack();
          if (lookingBack) setLookBack(false);
          targetTh = stepToAdjacentAngle(targetTh, anchorAngles, dir);
          if (reducedMotion) {
            currentTh = targetTh;
            pose = getWalkPose(currentTh, portrait);
            applyPose(pose);
          }
          requestRender();
        },
        focusById: (id) => {
          const a = anchorById.get(id);
          if (a) focusAnchor(a);
        },
        openDoorAndEnter,
        stepBack,
        getCurrentAngle: () => currentTh,
        toggleLookBack: () => setLookBack(!lookingBack),
        isLookingBack: () => lookingBack,
      };

      /* ------------------------------------------------------------ */
      /* Interaction                                                   */
      /* ------------------------------------------------------------ */

      const raycaster = new THREE.Raycaster();
      const ndc = new THREE.Vector2();
      let pointerDown = false;
      let startX = 0;
      let startY = 0;
      let startTargetTh = targetTh;
      let dragged = false;
      let lastReport = 0;

      const updateNdc = (cx: number, cy: number) => {
        const rect = renderer.domElement.getBoundingClientRect();
        ndc.x = ((cx - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((cy - rect.top) / rect.height) * 2 + 1;
      };

      const raycastAt = (cx: number, cy: number): SceneAnchor | null => {
        updateNdc(cx, cy);
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(interactables, false);
        if (!hits.length) return null;
        const id = hits[0].object.userData.anchorId as string | undefined;
        return id ? (anchorById.get(id) ?? null) : null;
      };

      const onPointerDown = (e: PointerEvent) => {
        if (flagsRef.current.isOverlayOpen) return;
        pointerDown = true;
        dragged = false;
        startX = e.clientX;
        startY = e.clientY;
        startTargetTh = targetTh;
        renderer.domElement.style.cursor = "grabbing";
      };

      const onPointerMove = (e: PointerEvent) => {
        if (flagsRef.current.isOverlayOpen) {
          if (hoveredId !== null) {
            hoveredId = null;
            cbRef.current.onHoverChange?.(null);
            requestRender();
          }
          return;
        }
        if (pointerDown) {
          const dx = e.clientX - startX;
          const dy = e.clientY - startY;
          if (!dragged && Math.hypot(dx, dy) > 7) {
            dragged = true;
            if (focused) stepBack();
            if (lookingBack) setLookBack(false);
          }
          if (dragged) {
            // 50% calibrated drag sensitivity synced 1:1 with screen movement
            const sens = portrait ? 0.0021 : 0.0012;
            const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
            targetTh = startTargetTh + delta * sens;
            if (reducedMotion) {
              currentTh = targetTh;
              pose = getWalkPose(currentTh, portrait);
              applyPose(pose);
            }
            requestRender();
          }
          return;
        }

        const hit = raycastAt(e.clientX, e.clientY);
        const nextId = hit?.id ?? null;
        if (nextId !== hoveredId) {
          hoveredId = nextId;
          cbRef.current.onHoverChange?.(hit);
          requestRender();
        }
        renderer.domElement.style.cursor = hit ? "pointer" : "grab";
      };

      const onPointerUp = (e: PointerEvent) => {
        if (!pointerDown) return;
        pointerDown = false;
        renderer.domElement.style.cursor = "grab";
        if (dragged || flagsRef.current.isOverlayOpen) return;

        const hit = raycastAt(e.clientX, e.clientY);
        if (!hit) {
          if (focused) stepBack();
          return;
        }
        if (focused && focused.id === hit.id) {
          cbRef.current.onActivateAnchor(hit, projectRect(hit));
        } else {
          focusAnchor(hit);
        }
      };

      const onWheel = (e: WheelEvent) => {
        if (flagsRef.current.isOverlayOpen) return;
        e.preventDefault();
        if (focused) stepBack();
        if (lookingBack) setLookBack(false);
        const rawDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        const delta = e.deltaMode === 1 ? rawDelta * 33 : rawDelta;
        // 50% scroll cadence synced smoothly with corridor lighting & shadow transition
        targetTh += delta * 0.00055;
        if (reducedMotion) {
          currentTh = targetTh;
          pose = getWalkPose(currentTh, portrait);
          applyPose(pose);
        }
        requestRender();
      };

      const onKeyDown = (e: KeyboardEvent) => {
        if (flagsRef.current.isOverlayOpen) return;
        const t = e.target as HTMLElement | null;
        if (
          t?.isContentEditable ||
          t instanceof HTMLInputElement ||
          t instanceof HTMLTextAreaElement
        )
          return;

        if (e.key === "Escape") {
          if (focused) {
            e.preventDefault();
            stepBack();
          } else if (lookingBack) {
            e.preventDefault();
            setLookBack(false);
          }
        } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault();
          apiRef.current.stepSlot(1);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          apiRef.current.stepSlot(-1);
        } else if (e.key === "Enter" && focused) {
          e.preventDefault();
          cbRef.current.onActivateAnchor(focused, projectRect(focused));
        } else if (e.key.toLowerCase() === "b") {
          e.preventDefault();
          setLookBack(!lookingBack);
        }
      };

      const onResize = () => {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        portrait = isPortraitPhone(w, h);
        camera.fov = fovForViewport(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        renderer.setPixelRatio(dprCap);
        requestRender();
      };

      const onContextLost = (e: Event) => {
        e.preventDefault();
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      };

      const onContextRestored = () => {
        requestRender();
      };

      renderer.domElement.addEventListener("pointerdown", onPointerDown);
      renderer.domElement.addEventListener("webglcontextlost", onContextLost);
      renderer.domElement.addEventListener("webglcontextrestored", onContextRestored);
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
      renderer.domElement.addEventListener("wheel", onWheel, { passive: false });
      window.addEventListener("keydown", onKeyDown);
      window.addEventListener("resize", onResize);

      /* ------------------------------------------------------------ */
      /* Render Pipeline (On-demand + Idle Settle + Software GL Gap)   */
      /* ------------------------------------------------------------ */

      let rafId = 0;
      let breathTimer: number | null = null;
      let birdWakeTimer: number | null = null;
      let disposed = false;
      let lastTime = performance.now();
      let frameTimes: number[] = [];
      let qualityCooldown = 0;
      const mountStart = performance.now();

      const updateBirds = (nowMs: number): boolean => {
        const elapsedSec = (nowMs - mountStart) / 1000;
        const state = computeBirdPassState(elapsedSec, tod.birdActivity);
        if (!state.active) {
          for (const b of birds) b.mesh.visible = false;
          return false;
        }
        // Lead bird glides softly across the window quadrant facing camera
        const baseTh = currentTh + Math.PI + (state.progress - 0.5) * 1.1;
        for (let i = 0; i < birds.length; i++) {
          const b = birds[i];
          const a = baseTh + b.angOffset;
          b.mesh.visible = true;
          b.mesh.position.set(
            Math.cos(a) * b.radius,
            5.8 + b.yOffset + Math.sin(elapsedSec * 1.4 + b.bobPhase) * 0.28,
            Math.sin(a) * b.radius,
          );
          b.mesh.lookAt(0, b.mesh.position.y, 0);
          const flap = 0.72 + Math.abs(Math.sin(elapsedSec * 6.5 + b.bobPhase)) * 0.45;
          b.mesh.scale.set(1, flap, 1);
        }
        return true;
      };

      const renderFrame = () => {
        renderer.clear(true, true, true);
        renderer.render(scene, camera);
        renderer.render(portalScene, camera);
        renderer.clearDepth();
        renderer.render(exteriorScene, camera);
        renderer.render(glassScene, camera);
      };

      const scheduleNextFrame = () => {
        if (disposed || rafId || breathTimer !== null) return;
        if (isSoftwareGl) {
          breathTimer = window.setTimeout(() => {
            breathTimer = null;
            if (!disposed) rafId = requestAnimationFrame(step);
          }, 16);
        } else {
          rafId = requestAnimationFrame(step);
        }
      };

      function requestRender() {
        if (disposed) return;
        scheduleNextFrame();
      }

      const step = () => {
        rafId = 0;
        if (disposed) return;

        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        frameTimes.push(dt);
        if (frameTimes.length > 90) frameTimes.shift();
        if (frameTimes.length === 90 && now > qualityCooldown) {
          const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
          if (avg > 0.026 && dprCap > 1) {
            dprCap = Math.max(1, dprCap - 0.25);
            renderer.setPixelRatio(dprCap);
            qualityCooldown = now + 2500;
            frameTimes = [];
          }
        }

        let needsMore = false;

        if (introActive) {
          const t = Math.min(1, (now - introStart) / 1100);
          const k = easeExpoOut(t);
          const target = getWalkPose(startAngle, portrait);
          pose = {
            th: introFrom.th + (target.th - introFrom.th) * k,
            r: introFrom.r + (target.r - introFrom.r) * k,
            yaw: introFrom.yaw + (target.yaw - introFrom.yaw) * k,
            y: introFrom.y + (target.y - introFrom.y) * k,
            pitch: introFrom.pitch + (target.pitch - introFrom.pitch) * k,
          };
          currentTh = pose.th;
          if (t < 1) needsMore = true;
          else introActive = false;
        } else if (glide.active) {
          const t = Math.min(1, (now - glide.start) / glide.duration);
          pose = interpolateFocusPose(glide.from, glide.to, t);
          currentTh = pose.th;
          targetTh = currentTh;
          if (t < 1) {
            needsMore = true;
          } else {
            glide.active = false;
            if (focused) reportFocusPill(focused);
          }
        } else if (!focused) {
          // Tight tau (0.14s) keeps motion locked directly to scroll/drag without outrunning lighting
          const nextTh = dampValue(currentTh, targetTh, dt, 0.14);
          const targetLook = lookingBack ? 1 : 0;
          const nextLook = dampValue(lookBackAmt, targetLook, dt, 0.16);
          if (Math.abs(targetTh - nextTh) > 1e-4 || Math.abs(targetLook - nextLook) > 1e-3) {
            needsMore = true;
          } else {
            // Snap cleanly on settle
            currentTh = targetTh;
            lookBackAmt = targetLook;
          }
          currentTh = needsMore ? nextTh : targetTh;
          lookBackAmt = needsMore ? nextLook : targetLook;

          const walk = getWalkPose(currentTh, portrait);
          pose = {
            ...walk,
            yaw: walk.yaw - Math.PI * lookBackAmt,
            pitch: walk.pitch * (1 - lookBackAmt),
          };
        }

        applyPose(pose);
        const idleMotionActive = !reducedMotion && !flagsRef.current.isOverlayOpen;
        const idlePhase = (now - mountStart) / 1000;
        if (idleMotionActive) {
          // A small camera breath is visible on narrow mobile screens where
          // the exterior sky/parallax may be outside the current crop.
          camera.position.y += Math.sin(idlePhase * 0.8) * 0.025;
        }

        for (const rig of doorRigs) {
          const th = hoveredId === rig.door.id ? 1 : 0;
          const tf = focused?.id === rig.door.id ? 1 : 0;
          rig.hover = dampValue(rig.hover, th, dt, 0.14);
          rig.focus = dampValue(rig.focus, tf, dt, 0.14);
          if (Math.abs(th - rig.hover) > 0.01 || Math.abs(tf - rig.focus) > 0.01) {
            needsMore = true;
          }

          if (rig.closing) {
            if (rig.closeAmt < 1) {
              rig.closeAmt = Math.min(1, rig.closeAmt + dt * 1.65);
              needsMore = true;
            } else {
              rig.closing = false;
            }
          }
          if (rig.opening) {
            if (rig.openAmt < 1) {
              rig.openAmt = Math.min(1, rig.openAmt + dt * 1.9);
              needsMore = true;
            } else {
              rig.opening = false;
            }
          }
          // A leaf that swung open re-seats itself once the visitor moves on;
          // without this decay a cancelled entry left the door frozen open.
          if (!rig.opening && !rig.closing && rig.openAmt > 0 && focused?.id !== rig.door.id) {
            rig.openAmt = Math.max(0, rig.openAmt - dt * 1.5);
            needsMore = true;
          }

          const ajarAngle = rig.door.isExit ? -1.15 : 0.16;
          const closedOrAjar = ajarAngle + (0 - ajarAngle) * rig.closeAmt;
          const swingTarget = Math.PI * 0.48;
          const swingDelta = (swingTarget - closedOrAjar) * easeExpoOut(rig.openAmt);
          // Once the closing (exit) door sits flush, hover/focus must not
          // re-crack it open — the shut beat has to stay visibly shut.
          const idleSwing = (rig.hover * 0.1 + rig.focus * 0.22) * (1 - rig.closeAmt);
          rig.leafPivot.rotation.y = closedOrAjar + swingDelta + idleSwing;

          rig.portalMat.opacity = 0.22 + rig.hover * 0.18 + rig.focus * 0.28 + rig.openAmt * 0.56;
          rig.sconceMat.emissiveIntensity =
            0.5 + rig.hover * 0.6 + rig.focus * 0.9 + rig.openAmt * 1.2;
          rig.glowMat.opacity = 0.2 + rig.hover * 0.16 + rig.focus * 0.22 + rig.openAmt * 0.35;
        }

        for (const rig of frameRigs) {
          const th = hoveredId === rig.frame.id ? 1 : 0;
          const tf = focused?.id === rig.frame.id ? 1 : 0;
          rig.hover = dampValue(rig.hover, th, dt, 0.14);
          rig.focus = dampValue(rig.focus, tf, dt, 0.14);
          if (Math.abs(th - rig.hover) > 0.01 || Math.abs(tf - rig.focus) > 0.01) {
            needsMore = true;
          }
          // Subtle warm bezel illumination & picture-light lift when hovered/focused
          rig.bezelMat.emissiveIntensity = rig.hover * 0.14 + rig.focus * 0.2;
          rig.lampWashMat.opacity = (isDark() ? 0.2 : 0.08) + rig.hover * 0.08 + rig.focus * 0.12;
        }

        const birdsFlying = updateBirds(now);
        if (birdsFlying) needsMore = true;

        // Keep the hallway alive after interaction settles. The prior on-demand
        // loop rendered one frame and then stopped, so visitors saw a static
        // canvas unless they moved the camera or a bird flyby happened. This
        // subtle parallax/light pulse is cheap, pauses for overlays, and still
        // honors the user's reduced-motion preference.
        if (idleMotionActive) {
          const baseCoveIntensity = isDark()
            ? NIGHT_PALETTE.coveIntensity
            : DAY_PALETTE.coveIntensity;
          skyMesh.rotation.y = currentTh * 0.1 + Math.sin(idlePhase * 0.22) * 0.04;
          coveMat.emissiveIntensity = baseCoveIntensity + Math.sin(idlePhase * 1.1) * 0.12;
          needsMore = true;
        } else {
          skyMesh.rotation.y = currentTh * 0.1;
        }

        renderFrame();

        if (now - lastReport > 140) {
          lastReport = now;
          cbRef.current.onAngleChange(currentTh);
        }

        if (needsMore) {
          scheduleNextFrame();
        }
      };

      wakeRef.current = requestRender;

      // Occasional wake timer to trigger the quiet bird flock flyby every ~7s check
      birdWakeTimer = window.setInterval(() => {
        if (disposed || flagsRef.current.isOverlayOpen) return;
        const st = computeBirdPassState((performance.now() - mountStart) / 1000, tod.birdActivity);
        if (st.active) requestRender();
      }, 2500);

      const todTimer = window.setInterval(() => {
        const next = computeTimeOfDay();
        if (Math.abs(next.hour - tod.hour) > 0.008) {
          tod = next;
          applyLightingAndTod(tod);
          cbRef.current.onTimeOfDay?.(tod);
          requestRender();
        }
      }, 60_000);

      themeRef.current = (next: Theme) => {
        currentTheme = next;
        const dark = next === "dark";
        const pal = dark ? NIGHT_PALETTE : DAY_PALETTE;

        (scene.background as THREE.Color).setHex(pal.bgHex);
        if (scene.fog instanceof THREE.FogExp2) scene.fog.color.setHex(pal.fogHex);

        floorMat.color.setHex(dark ? 0x6c5949 : 0xc6b097);
        outerWallMat.color.setHex(dark ? 0x56525e : 0xebe6dd);
        innerWallMat.color.setHex(dark ? 0x4b4752 : 0xe4dfd6);
        ceilingMat.color.setHex(dark ? 0x171922 : 0xebe8e1);
        trimMat.color.setHex(dark ? 0xdcd9d4 : 0xfaf8f5);
        drapeMat.color.setHex(pal.drapeTint);
        drapeMat.emissive.setHex(pal.drapeEmissive);
        drapeMat.emissiveIntensity = pal.drapeEmissiveIntensity * 0.65;

        for (const rig of doorRigs) {
          rig.signMat.map?.dispose();
          rig.signMat.map = createDoorSignTexture(rig.door, dark, maxAniso);
          rig.signMat.needsUpdate = true;
        }

        applyLightingAndTod(tod);
        requestRender();
      };

      if (!isSoftwareGl) renderer.compile(scene, camera);
      applyPose(pose);
      updateBirds(performance.now());
      renderFrame();
      reportReady();
      requestRender();

      return () => {
        disposed = true;
        wakeRef.current = null;
        window.clearTimeout(readyFallback);
        texQueue.length = 0;
        if (rafId) cancelAnimationFrame(rafId);
        if (breathTimer !== null) window.clearTimeout(breathTimer);
        if (birdWakeTimer !== null) window.clearInterval(birdWakeTimer);
        window.clearInterval(todTimer);
        renderer.domElement.removeEventListener("pointerdown", onPointerDown);
        renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
        renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        renderer.domElement.removeEventListener("wheel", onWheel);
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("resize", onResize);

        const canvasEl = renderer.domElement;
        try {
          canvasEl.remove();
        } catch {
          /* teardown must never throw */
        }
        window.setTimeout(() => {
          try {
            renderer.dispose();
            if (!isSoftwareGl) {
              renderer.getContext()?.getExtension("WEBGL_lose_context")?.loseContext();
            }
          } catch {
            /* ignore */
          }
        }, 0);
        for (const d of disposables) {
          try {
            d.dispose();
          } catch {
            /* ignore */
          }
        }
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
      <div
        ref={mountRef}
        data-testid="studio-hallway-canvas-mount"
        className="studio-hallway-canvas"
      />
    );
  },
);
