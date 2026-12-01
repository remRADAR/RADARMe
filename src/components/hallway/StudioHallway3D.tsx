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
  createFrameLabelTexture,
  createSigilTexture,
  createSkyTexture,
} from "./hallwayTextures";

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
    /*
     * Deliberately NOT calling WEBGL_lose_context.loseContext() on this
     * probe. It used to, and in headless Chromium (SwiftShader) force-losing
     * a throwaway context is enough to take the renderer process down — e2e
     * saw it as "Protocol error: session closed" right after navigation.
     * The probe canvas is never attached to the DOM, so its context is
     * reclaimed along with the canvas; there is nothing to force.
     *
     * The result is memoised: the probe used to build a fresh context on
     * every mount, which is both wasteful and another way to exhaust the
     * browser's context budget.
     */
    softwareGlProbe = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return softwareGlProbe;
  } catch {
    return false;
  }
}

const _v = new THREE.Vector3();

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
      stepBack: () => {},
      getCurrentAngle: () => 0,
      toggleLookBack: () => {},
      isLookingBack: () => false,
    });

    useImperativeHandle(ref, () => ({
      stepSlot: (d) => apiRef.current.stepSlot(d),
      focusById: (id) => apiRef.current.focusById(id),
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
      /* Renderer                                                      */
      /* ------------------------------------------------------------ */

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: "high-performance",
        alpha: false,
        stencil: false,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.enabled = false;

      const initialW = container.clientWidth || window.innerWidth;
      const initialH = container.clientHeight || window.innerHeight;
      let dprCap = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dprCap);
      renderer.setSize(initialW, initialH);
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(
        fovForViewport(initialW, initialH),
        initialW / initialH,
        0.05,
        140,
      );

      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envTarget = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      roomEnv.dispose();
      pmrem.dispose();
      track(envTarget);

      const maxAniso = renderer.capabilities.getMaxAnisotropy();

      /* ------------------------------------------------------------ */
      /* Time of day                                                   */
      /* ------------------------------------------------------------ */

      let tod = computeTimeOfDay();
      cbRef.current.onTimeOfDay?.(tod);

      /* ------------------------------------------------------------ */
      /* Materials                                                     */
      /* ------------------------------------------------------------ */

      const isDark = () => theme === "dark";

      const floorMat = track(
        new THREE.MeshPhysicalMaterial({
          // A gallery floor, not a lightbox: the old 0xd8c6ae with clearcoat
          // under a 2.1-intensity sun clipped to pure white.
          color: isDark() ? 0x241d17 : 0x9c8a72,
          roughness: 0.42,
          metalness: 0.04,
          clearcoat: 0.35,
          clearcoatRoughness: 0.3,
        }),
      );

      const wallMat = track(
        new THREE.MeshStandardMaterial({
          color: isDark() ? 0x3a3740 : 0xf2f0ec,
          roughness: 0.86,
          metalness: 0.02,
        }),
      );

      const galleryMat = track(
        new THREE.MeshStandardMaterial({
          color: isDark() ? 0x2f2c34 : 0xe8e4dc,
          roughness: 0.9,
          metalness: 0.02,
        }),
      );

      const walnutMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0x2e231b,
          roughness: 0.42,
          metalness: 0.08,
          clearcoat: 0.32,
          clearcoatRoughness: 0.34,
        }),
      );

      const brassMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xb08d4e,
          roughness: 0.28,
          metalness: 0.92,
          clearcoat: 0.4,
        }),
      );

      const trimMat = track(
        new THREE.MeshStandardMaterial({
          color: isDark() ? 0xe8e6e2 : 0xffffff,
          roughness: 0.4,
          metalness: 0.3,
        }),
      );

      const coveMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xfff4e0,
          emissiveIntensity: isDark() ? 1.1 : 0.5,
          roughness: 0.3,
        }),
      );

      const glassMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xdfeaf5,
          roughness: 0.06,
          metalness: 0.0,
          transparent: true,
          opacity: 0.1,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );

      /* ------------------------------------------------------------ */
      /* Shell: floor, ceiling, walls                                  */
      /* ------------------------------------------------------------ */

      const floorGeo = track(new THREE.CircleGeometry(HALLWAY_R_OUTER + 0.2, 128));
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);

      const ceilingMat = track(
        new THREE.MeshStandardMaterial({
          color: isDark() ? 0x14151b : 0xf6f5f2,
          roughness: 0.95,
        }),
      );
      const ceilingGeo = track(new THREE.CircleGeometry(HALLWAY_R_OUTER + 0.2, 128));
      const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
      ceiling.rotation.x = -Math.PI / 2;
      ceiling.position.y = HALLWAY_WALL_HEIGHT;
      scene.add(ceiling);

      const addArc = (
        thStart: number,
        thEnd: number,
        yBottom: number,
        yTop: number,
        radius: number,
        material: THREE.Material,
        inward: boolean,
      ) => {
        const span = thEnd - thStart;
        if (span <= 0.0015) return;
        const height = yTop - yBottom;
        if (height <= 0.001) return;
        const segs = Math.max(3, Math.ceil((span / (Math.PI * 2)) * 160));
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
        if (inward) mesh.scale.x = -1;
        scene.add(mesh);
      };

      const DOOR_HEIGHT = 2.95;

      const doorOpenings = scene3d.doors
        .map((d) => ({ start: d.angle - d.halfWidth, end: d.angle + d.halfWidth }))
        .sort((a, b) => a.start - b.start);

      let cursor = 0;
      for (const opening of doorOpenings) {
        addArc(cursor, opening.start, 0, HALLWAY_WALL_HEIGHT, HALLWAY_R_OUTER, wallMat, false);
        addArc(
          opening.start,
          opening.end,
          DOOR_HEIGHT,
          HALLWAY_WALL_HEIGHT,
          HALLWAY_R_OUTER,
          wallMat,
          false,
        );
        cursor = opening.end;
      }
      addArc(cursor, Math.PI * 2, 0, HALLWAY_WALL_HEIGHT, HALLWAY_R_OUTER, wallMat, false);

      const winOpenings = scene3d.windows
        .map((w) => {
          const half = Math.atan2(w.width / 2, HALLWAY_R_INNER);
          return {
            start: w.angle - half,
            end: w.angle + half,
            sill: w.sillY,
            top: w.sillY + w.height,
          };
        })
        .sort((a, b) => a.start - b.start);

      let icursor = 0;
      for (const o of winOpenings) {
        addArc(icursor, o.start, 0, HALLWAY_WALL_HEIGHT, HALLWAY_R_INNER, galleryMat, true);
        addArc(o.start, o.end, 0, o.sill, HALLWAY_R_INNER, galleryMat, true);
        addArc(o.start, o.end, o.top, HALLWAY_WALL_HEIGHT, HALLWAY_R_INNER, galleryMat, true);
        icursor = o.end;
      }
      addArc(icursor, Math.PI * 2, 0, HALLWAY_WALL_HEIGHT, HALLWAY_R_INNER, galleryMat, true);

      const baseGeo = track(
        new THREE.CylinderGeometry(
          HALLWAY_R_OUTER - 0.05,
          HALLWAY_R_OUTER - 0.05,
          0.2,
          128,
          1,
          true,
        ),
      );
      const base = new THREE.Mesh(baseGeo, walnutMat);
      base.position.y = 0.1;
      scene.add(base);

      const innerBaseGeo = track(
        new THREE.CylinderGeometry(
          HALLWAY_R_INNER + 0.05,
          HALLWAY_R_INNER + 0.05,
          0.2,
          128,
          1,
          true,
        ),
      );
      const innerBase = new THREE.Mesh(innerBaseGeo, walnutMat);
      innerBase.position.y = 0.1;
      innerBase.scale.x = -1;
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
      /* Exterior: sky dome + birds                                    */
      /* ------------------------------------------------------------ */

      const skyMat = track(
        new THREE.MeshBasicMaterial({
          map: track(createSkyTexture(tod, maxAniso)),
          side: THREE.BackSide,
          fog: false,
        }),
      );
      const skyGeo = track(new THREE.CylinderGeometry(46, 46, 60, 128, 1, true));
      const skyMesh = new THREE.Mesh(skyGeo, skyMat);
      // The painted horizon sits at v≈0.38 from the bottom of the texture, so
      // the cylinder centre must be 0.12 × height above eye level for the
      // skyline to land on the floor line.
      skyMesh.position.y = 1.6 + 0.12 * 60;
      scene.add(skyMesh);

      const birdMat = track(
        new THREE.MeshBasicMaterial({
          map: track(createBirdTexture()),
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
        }),
      );
      const birdGeo = track(new THREE.PlaneGeometry(1.5, 1.5));
      const BIRD_COUNT = 18;
      const birds: Array<{
        mesh: THREE.Mesh;
        radius: number;
        speed: number;
        phase: number;
        y: number;
        bob: number;
      }> = [];
      for (let i = 0; i < BIRD_COUNT; i++) {
        const mesh = new THREE.Mesh(birdGeo, birdMat);
        mesh.visible = false;
        scene.add(mesh);
        birds.push({
          mesh,
          radius: 26 + (i % 5) * 3.2,
          speed: 0.055 + (i % 7) * 0.012,
          phase: (i / BIRD_COUNT) * Math.PI * 2,
          y: 7 + (i % 6) * 1.5,
          bob: (i % 4) * 0.7,
        });
      }

      /* ------------------------------------------------------------ */
      /* Doors                                                         */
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
      }
      const doorRigs: DoorRig[] = [];
      const interactables: THREE.Mesh[] = [];
      const anchorById = new Map<string, SceneAnchor>();
      const planeById = new Map<string, THREE.Mesh>();

      const jambGeo = track(new THREE.BoxGeometry(0.16, DOOR_HEIGHT, 0.3));
      const headerGeo = track(new THREE.BoxGeometry(2.1, 0.2, 0.32));
      const leafGeo = track(new THREE.BoxGeometry(1.5, 2.72, 0.08));
      const kickGeo = track(new THREE.BoxGeometry(1.46, 0.22, 0.09));
      const handleGeo = track(new THREE.BoxGeometry(0.2, 0.04, 0.08));
      const portalGeo = track(new THREE.PlaneGeometry(1.62, 2.8));
      const signGeo = track(new THREE.PlaneGeometry(1.7, 0.58));
      const glowGeo = track(new THREE.PlaneGeometry(2.6, 2.6));
      const hitGeo = track(new THREE.BoxGeometry(2.1, 3.2, 0.5));
      const thresholdGeo = track(new THREE.BoxGeometry(1.9, 0.03, 0.4));
      const sconceGeo = track(new THREE.BoxGeometry(1.1, 0.05, 0.16));

      for (const door of scene3d.doors) {
        const group = new THREE.Group();
        const r = HALLWAY_R_OUTER - 0.05;
        group.position.set(r * Math.cos(door.angle), 0, r * Math.sin(door.angle));
        group.lookAt(0, 0, 0);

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

        const portalMat = track(
          new THREE.MeshBasicMaterial({
            color: door.accentHex,
            transparent: true,
            opacity: 0.2,
            depthWrite: false,
          }),
        );
        const portal = new THREE.Mesh(portalGeo, portalMat);
        portal.position.set(0, 1.42, 0.02);
        group.add(portal);

        const glowMat = track(
          new THREE.MeshBasicMaterial({
            color: door.accentHex,
            transparent: true,
            opacity: 0.1,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        );
        const glow = new THREE.Mesh(glowGeo, glowMat);
        glow.rotation.x = -Math.PI / 2;
        glow.position.set(0, 0.025, 1.1);
        group.add(glow);

        const leafPivot = new THREE.Group();
        leafPivot.position.set(-0.75, 1.4, 0.08);
        leafPivot.rotation.y = door.isExit ? -1.15 : 0.16;
        const leaf = new THREE.Mesh(leafGeo, walnutMat);
        leaf.position.set(0.75, 0, 0);
        leafPivot.add(leaf);
        const kick = new THREE.Mesh(kickGeo, brassMat);
        kick.position.set(0.75, -1.24, 0.01);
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
          new THREE.MeshBasicMaterial({ map: createDoorSignTexture(door, isDark(), maxAniso) }),
        );
        const sign = new THREE.Mesh(signGeo, signMat);
        sign.position.set(0, DOOR_HEIGHT + 0.62, 0.12);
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
        });
      }

      /* ------------------------------------------------------------ */
      /* Wall images                                                   */
      /* ------------------------------------------------------------ */

      interface FrameRig {
        frame: SceneFrame;
        group: THREE.Group;
        bezelMat: THREE.MeshPhysicalMaterial;
        hover: number;
        focus: number;
      }
      const frameRigs: FrameRig[] = [];
      const texLoader = new THREE.TextureLoader();
      const texCache = new Map<string, THREE.Texture>();

      const bezelGeo = track(
        new THREE.BoxGeometry(HALLWAY_FRAME_W + 0.1, HALLWAY_FRAME_H + 0.1, 0.07),
      );
      const matGeo = track(new THREE.PlaneGeometry(HALLWAY_FRAME_W + 0.02, HALLWAY_FRAME_H + 0.02));
      const artGeo = track(new THREE.PlaneGeometry(HALLWAY_FRAME_W - 0.12, HALLWAY_FRAME_H - 0.12));
      const labelGeo = track(new THREE.PlaneGeometry(1.0, 0.31));
      const matBoardMat = track(
        new THREE.MeshStandardMaterial({ color: 0xf6f2ea, roughness: 0.92 }),
      );

      for (const frame of scene3d.frames) {
        const group = new THREE.Group();
        const r = HALLWAY_R_OUTER - 0.04;
        group.position.set(r * Math.cos(frame.angle), 0, r * Math.sin(frame.angle));
        group.lookAt(0, 0, 0);

        const bezelMat = track(
          new THREE.MeshPhysicalMaterial({
            color: 0x1a1a1e,
            emissive: 0xffffff,
            emissiveIntensity: 0,
            roughness: 0.24,
            metalness: 0.8,
            clearcoat: 0.5,
          }),
        );
        const bezel = new THREE.Mesh(bezelGeo, bezelMat);
        bezel.position.set(0, HALLWAY_FRAME_Y, 0.05);
        group.add(bezel);

        const board = new THREE.Mesh(matGeo, matBoardMat);
        board.position.set(0, HALLWAY_FRAME_Y, 0.085);
        group.add(board);

        const artMat = track(
          new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.03 }),
        );
        let tex = texCache.get(frame.imageUrl);
        if (!tex) {
          tex = track(
            texLoader.load(frame.imageUrl, (loaded) => {
              // Cover-fit: crop the image to the frame's aspect instead of
              // stretching it. The hero series is 9:16 portrait; the frames
              // are taller than wide but not that tall, so without this the
              // art is visibly squashed.
              const img = loaded.image as { width?: number; height?: number } | undefined;
              const iw = img?.width ?? 0;
              const ih = img?.height ?? 0;
              if (iw > 0 && ih > 0) {
                const frameAspect = (HALLWAY_FRAME_W - 0.12) / (HALLWAY_FRAME_H - 0.12);
                const imgAspect = iw / ih;
                if (imgAspect > frameAspect) {
                  // Image is wider: crop the sides.
                  const scale = frameAspect / imgAspect;
                  loaded.repeat.set(scale, 1);
                  loaded.offset.set((1 - scale) / 2, 0);
                } else {
                  // Image is taller: crop top and bottom.
                  const scale = imgAspect / frameAspect;
                  loaded.repeat.set(1, scale);
                  loaded.offset.set(0, (1 - scale) / 2);
                }
                loaded.needsUpdate = true;
              }
              requestRender();
            }),
          );
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = maxAniso;
          texCache.set(frame.imageUrl, tex);
        }
        artMat.map = tex;

        const art = new THREE.Mesh(artGeo, artMat);
        // 0.02 clear of the mat board: at 0.005 the two planes z-fight and the
        // frame edges break up into jagged white slivers.
        art.position.set(0, HALLWAY_FRAME_Y, 0.105);
        art.userData.anchorId = frame.id;
        group.add(art);
        interactables.push(art);

        const labelMat = track(
          new THREE.MeshBasicMaterial({
            map: createFrameLabelTexture(frame, isDark(), maxAniso),
            transparent: true,
          }),
        );
        const label = new THREE.Mesh(labelGeo, labelMat);
        label.position.set(
          -HALLWAY_FRAME_W / 2 + 0.5,
          HALLWAY_FRAME_Y - HALLWAY_FRAME_H / 2 - 0.26,
          0.03,
        );
        group.add(label);

        scene.add(group);
        anchorById.set(frame.id, frame);
        planeById.set(frame.id, art);

        frameRigs.push({ frame, group, bezelMat, hover: 0, focus: 0 });
      }

      /* ------------------------------------------------------------ */
      /* Windows (inner wall)                                          */
      /* ------------------------------------------------------------ */

      const winSillGeo = track(new THREE.BoxGeometry(3.6, 0.12, 0.5));
      const winJambGeo = track(new THREE.BoxGeometry(0.13, 3.7, 0.4));
      const winLintelGeo = track(new THREE.BoxGeometry(3.6, 0.14, 0.42));
      const winGlassGeo = track(new THREE.PlaneGeometry(3.4, 3.6));
      const winMullionGeo = track(new THREE.BoxGeometry(0.04, 3.6, 0.06));

      for (const win of scene3d.windows) {
        const group = new THREE.Group();
        const r = HALLWAY_R_INNER + 0.04;
        group.position.set(r * Math.cos(win.angle), 0, r * Math.sin(win.angle));
        group.lookAt(2 * r * Math.cos(win.angle), 0, 2 * r * Math.sin(win.angle));

        const midY = win.sillY + win.height / 2;

        const sill = new THREE.Mesh(winSillGeo, trimMat);
        sill.position.set(0, win.sillY - 0.02, 0.12);
        group.add(sill);

        const jl = new THREE.Mesh(winJambGeo, walnutMat);
        jl.position.set(-win.width / 2 - 0.05, midY, 0.05);
        group.add(jl);
        const jr = new THREE.Mesh(winJambGeo, walnutMat);
        jr.position.set(win.width / 2 + 0.05, midY, 0.05);
        group.add(jr);
        const lintel = new THREE.Mesh(winLintelGeo, walnutMat);
        lintel.position.set(0, win.sillY + win.height + 0.05, 0.05);
        group.add(lintel);

        const glass = new THREE.Mesh(winGlassGeo, glassMat);
        glass.position.set(0, midY, -0.02);
        glass.renderOrder = 2;
        group.add(glass);

        const mullion = new THREE.Mesh(winMullionGeo, trimMat);
        mullion.position.set(0, midY, -0.01);
        group.add(mullion);

        scene.add(group);
      }

      /* ------------------------------------------------------------ */
      /* Founder sigil                                                 */
      /* ------------------------------------------------------------ */

      const sigilTex = track(createSigilTexture(maxAniso));
      const sigilMat = track(
        new THREE.MeshStandardMaterial({
          map: sigilTex,
          emissive: 0xd6b26e,
          emissiveMap: sigilTex,
          emissiveIntensity: 0.22,
          roughness: 0.42,
          metalness: 0.55,
        }),
      );
      const sigilGeo = track(new THREE.PlaneGeometry(2.4, 2.4));
      const sigil = new THREE.Mesh(sigilGeo, sigilMat);
      const sigilR = HALLWAY_R_INNER + 0.06;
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

      const sun = new THREE.DirectionalLight(0xffffff, 2.0);
      scene.add(sun);

      const fill = new THREE.DirectionalLight(0x9bc4ff, 0.35);
      fill.position.set(-12, 8, -10);
      scene.add(fill);

      const sconces: THREE.PointLight[] = [];
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + 0.2;
        const pl = new THREE.PointLight(0xfff0d8, 0.9, 22, 1.4);
        pl.position.set(15.2 * Math.cos(a), 4.4, 15.2 * Math.sin(a));
        scene.add(pl);
        sconces.push(pl);
      }

      const applyTimeOfDay = (t: TimeOfDay) => {
        const d = t.daylight;
        const w = t.warmth;

        hemi.intensity = 0.22 + d * 0.62;
        hemi.color.setHex(d > 0.5 ? 0xffffff : 0x2a3a5c);
        hemi.groundColor.setHex(d > 0.5 ? 0x8a7a66 : 0x14120f);

        // The sun used to reach 2.25 and, with a 1.14 exposure, clipped the
        // floor and the mat boards to flat white. Keep the highlight headroom.
        sun.intensity = 0.12 + d * 1.15;
        sun.color.setHex(w > 0.4 ? 0xffd9a8 : d > 0.5 ? 0xfff6e8 : 0x9ec5ff);
        const el = Math.max(0.08, Math.sin(t.sunElevation));
        sun.position.set(Math.cos(t.sunAzimuth) * 30, el * 26 + 4, Math.sin(t.sunAzimuth) * 30);

        fill.intensity = 0.12 + (1 - d) * 0.4;

        for (const pl of sconces) {
          pl.intensity = 0.35 + (1 - d) * 1.5;
          pl.color.setHex(d > 0.5 ? 0xfff4e2 : 0xffe0b0);
        }

        coveMat.emissiveIntensity = 0.25 + (1 - d) * 1.0;
        renderer.toneMappingExposure = 0.86 + d * 0.1;

        const next = createSkyTexture(t, maxAniso);
        skyMat.map?.dispose();
        skyMat.map = next;
        skyMat.needsUpdate = true;
      };

      applyTimeOfDay(tod);

      /* ------------------------------------------------------------ */
      /* Camera state                                                  */
      /* ------------------------------------------------------------ */

      let portrait = isPortraitPhone(initialW, initialH);
      const startAngle = initialAngle ?? scene3d.entryAngle + 0.35;
      let currentTh = startAngle;
      let targetTh = startAngle;
      let focused: SceneAnchor | null = null;
      let hoveredId: string | null = null;
      let lookingBack = false;
      let lookBackAmt = 0;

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
        duration: 900,
      };

      let introActive = !reducedMotion && initialAngle === null;
      const introStart = performance.now();
      const introFrom: CameraPose = {
        ...getWalkPose(startAngle - 0.2, portrait),
        r: getWalkPose(startAngle, portrait).r - 0.5,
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
        const box = new THREE.Box3().setFromObject(plane);
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (let i = 0; i < 8; i++) {
          _v.set(
            i & 1 ? box.max.x : box.min.x,
            i & 2 ? box.max.y : box.min.y,
            i & 4 ? box.max.z : box.min.z,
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
        const to = getFocusPose(anchor.angle, anchor.side, portrait, currentTh);
        beginGlide(to, reducedMotion ? 0 : 880);
        cbRef.current.onAngleChange(to.th);
        const rect = projectRect(anchor);
        cbRef.current.onFocusChange(anchor, {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height * 0.5,
        });
        requestRender();
      };

      const stepBack = () => {
        if (!focused) return;
        focused = null;
        const to = getWalkPose(currentTh, portrait);
        beginGlide(to, reducedMotion ? 0 : 820);
        cbRef.current.onFocusChange(null, null);
        requestRender();
      };

      const setLookBack = (next: boolean) => {
        if (lookingBack === next) return;
        lookingBack = next;
        if (next) {
          focused = null;
          cbRef.current.onFocusChange(null, null);
        }
        cbRef.current.onLookBackChange?.(next);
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
            const sens = portrait ? 0.0045 : 0.0026;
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
        if (focused && hit?.id === focused.id) {
          cbRef.current.onFocusChange(focused, { x: e.clientX, y: e.clientY });
        }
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
        const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
        targetTh += delta * 0.0014;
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

      renderer.domElement.addEventListener("pointerdown", onPointerDown);
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
      renderer.domElement.addEventListener("wheel", onWheel, { passive: false });
      window.addEventListener("keydown", onKeyDown);
      window.addEventListener("resize", onResize);

      /* ------------------------------------------------------------ */
      /* Render loop                                                   */
      /* ------------------------------------------------------------ */

      let rafId = 0;
      let disposed = false;
      let lastTime = performance.now();
      let frameTimes: number[] = [];
      let qualityCooldown = 0;

      const animateBirds = (t: number) => {
        const activity = tod.birdActivity;
        for (let i = 0; i < birds.length; i++) {
          const b = birds[i];
          const visible = activity > 0.02 && i / birds.length < activity;
          b.mesh.visible = visible;
          if (!visible) continue;
          const a = b.phase + t * b.speed;
          b.mesh.position.set(
            Math.cos(a) * b.radius,
            b.y + Math.sin(t * 0.9 + b.bob) * 0.5,
            Math.sin(a) * b.radius,
          );
          b.mesh.lookAt(0, b.mesh.position.y, 0);
          const flap = 0.75 + Math.abs(Math.sin(t * 6 + b.phase)) * 0.5;
          b.mesh.scale.set(1, flap, 1);
        }
      };

      const step = () => {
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

        if (introActive) {
          const t = Math.min(1, (now - introStart) / 1200);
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
          if (t >= 1) introActive = false;
        } else if (glide.active) {
          const t = Math.min(1, (now - glide.start) / glide.duration);
          pose = interpolateFocusPose(glide.from, glide.to, t);
          currentTh = pose.th;
          targetTh = currentTh;
          if (focused) {
            const rect = projectRect(focused);
            cbRef.current.onFocusChange(focused, {
              x: rect.left + rect.width / 2,
              y: rect.top + rect.height * 0.5,
            });
          }
          if (t >= 1) glide.active = false;
        } else if (!focused) {
          currentTh = dampValue(currentTh, targetTh, dt, 0.26);
          const walk = getWalkPose(currentTh, portrait);
          const targetLook = lookingBack ? 1 : 0;
          lookBackAmt = dampValue(lookBackAmt, targetLook, dt, 0.22);
          pose = {
            ...walk,
            yaw: walk.yaw - Math.PI * lookBackAmt,
            pitch: walk.pitch * (1 - lookBackAmt),
          };
        }

        applyPose(pose);

        for (const rig of doorRigs) {
          const th = hoveredId === rig.door.id ? 1 : 0;
          const tf = focused?.id === rig.door.id ? 1 : 0;
          rig.hover = dampValue(rig.hover, th, dt, 0.12);
          rig.focus = dampValue(rig.focus, tf, dt, 0.12);

          if (rig.closing) {
            rig.closeAmt = Math.min(1, rig.closeAmt + dt * 1.6);
          }

          const openAngle = rig.door.isExit ? -1.15 : 0.16;
          const base = openAngle + (0 - openAngle) * rig.closeAmt;
          rig.leafPivot.rotation.y = base + rig.hover * 0.1 + rig.focus * 0.22;

          rig.portalMat.opacity = 0.18 + rig.hover * 0.2 + rig.focus * 0.3;
          rig.sconceMat.emissiveIntensity = 0.5 + rig.hover * 0.7 + rig.focus * 1.0;
          rig.glowMat.opacity = 0.1 + rig.hover * 0.16 + rig.focus * 0.24;
        }

        for (const rig of frameRigs) {
          const th = hoveredId === rig.frame.id ? 1 : 0;
          const tf = focused?.id === rig.frame.id ? 1 : 0;
          rig.hover = dampValue(rig.hover, th, dt, 0.12);
          rig.focus = dampValue(rig.focus, tf, dt, 0.12);
          rig.bezelMat.emissiveIntensity = rig.hover * 0.4 + rig.focus * 0.3;
          rig.group.position.y = rig.hover * 0.012 + rig.focus * 0.006;
        }

        sigilMat.emissiveIntensity = 0.18 + Math.sin(now * 0.0011) * 0.08;

        animateBirds(now * 0.001);
        skyMesh.rotation.y = currentTh * 0.12;

        renderer.render(scene, camera);

        if (now - lastReport > 120) {
          lastReport = now;
          cbRef.current.onAngleChange(currentTh);
        }

        rafId = requestAnimationFrame(step);
      };

      function requestRender() {
        if (disposed) return;
        if (!rafId) rafId = requestAnimationFrame(step);
      }

      wakeRef.current = requestRender;

      const todTimer = window.setInterval(() => {
        const next = computeTimeOfDay();
        if (Math.abs(next.hour - tod.hour) > 0.008) {
          tod = next;
          applyTimeOfDay(tod);
          cbRef.current.onTimeOfDay?.(tod);
        }
      }, 60_000);

      themeRef.current = (next: Theme) => {
        const dark = next === "dark";
        floorMat.color.setHex(dark ? 0x2a2119 : 0xd8c6ae);
        wallMat.color.setHex(dark ? 0x3a3740 : 0xf2f0ec);
        galleryMat.color.setHex(dark ? 0x2f2c34 : 0xe8e4dc);
        ceilingMat.color.setHex(dark ? 0x14151b : 0xf6f5f2);
        trimMat.color.setHex(dark ? 0xe8e6e2 : 0xffffff);
        for (const rig of doorRigs) {
          rig.signMat.map?.dispose();
          rig.signMat.map = createDoorSignTexture(rig.door, dark, maxAniso);
          rig.signMat.needsUpdate = true;
        }
        requestRender();
      };

      if (!isSoftwareGl) renderer.compile(scene, camera);
      applyPose(pose);
      renderer.render(scene, camera);
      cbRef.current.onReady();
      requestRender();

      return () => {
        disposed = true;
        /*
         * Drop the render callback before tearing anything down. `wakeRef`
         * outlives the effect (it is a ref on the component), so the frame
         * scheduler and any hover/visibility handler could still call
         * `requestRender` after the renderer was disposed — a render against
         * a dead GL context is exactly the kind of thing that takes the
         * renderer process down rather than throwing where we can see it.
         */
        wakeRef.current = null;
        cancelAnimationFrame(rafId);
        window.clearInterval(todTimer);
        renderer.domElement.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        renderer.domElement.removeEventListener("wheel", onWheel);
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("resize", onResize);
        /*
         * Unmount has to be total: the renderer's canvas must leave the DOM,
         * or the GL context it holds stays alive and every visit to the
         * hallway leaks one. `dispose()` alone frees three.js objects but
         * leaves the canvas attached.
         *
         * Detach the canvas synchronously — that is cheap and it is what
         * actually takes the hallway off screen. The GL teardown is deferred
         * to the next task: running it inside React's commit, while the
         * router is swapping the tree, is what killed the renderer process
         * in headless ("Protocol error: session closed" immediately after
         * the room URL changed).
         */
        const canvasEl = renderer.domElement;
        try {
          canvasEl.remove();
        } catch {
          /* teardown must never throw during navigation */
        }
        window.setTimeout(() => {
          try {
            renderer.dispose();
            /*
             * dispose() frees three.js resources but does NOT release the GL
             * context. Without an explicit release every hallway visit leaks
             * one, and browsers cap concurrent contexts — the tab then loses
             * its context mid-navigation. Release it through the standard
             * extension, now that the frame loop is cancelled and the canvas
             * is detached, so nothing can render against a dead context.
             *
             * Skipped under software GL: SwiftShader is exactly where a
             * forced release is most likely to take the process down, and in
             * headless the context dies with the page anyway.
             */
            if (!isSoftwareGl) {
              renderer.getContext()?.getExtension("WEBGL_lose_context")?.loseContext();
            }
          } catch {
            /* a failed release must never surface as a navigation error */
          }
        }, 0);
        for (const d of disposables) {
          try {
            d.dispose();
          } catch {
            /* one bad resource should not abort the rest of the teardown */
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
