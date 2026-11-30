import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  ALL_HALLWAY_ANCHORS,
  STUDIO_DOORWAYS,
  STUDIO_WALL_FRAMES,
  STUDIO_WINDOWS,
  type HallwayAnchor,
  type StudioDoorway,
  type StudioWallFramePlaceholder,
} from "@/config/hallwayRegistry";
import {
  HALLWAY_FRAME_H,
  HALLWAY_FRAME_W,
  HALLWAY_FRAME_Y,
  HALLWAY_R_INNER,
  HALLWAY_R_OUTER,
  HALLWAY_WALL_HEIGHT,
  dampValue,
  easeExpoOut,
  getFocusPose,
  getWalkOffset,
  getWalkPose,
  interpolateFocusPose,
  isSmallScreenViewport,
  poseToPositionAndLookAt,
  snapSlotAngle,
  type CameraPose,
} from "@/lib/hallwayMath";
import type { Theme } from "@/lib/theme";
import {
  createAcousticWallTextures,
  createContactShadowTexture,
  createDoorwaySignTexture,
  createDrapeTexture,
  createFloorTextures,
  createLightShaftTexture,
  createSkyBackdropTexture,
  createWallLabelTexture,
  getStudioPalette,
} from "./studioTextures";

export interface ScreenRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface StudioHallwayHandle {
  stepSlot: (direction: 1 | -1) => void;
  focusById: (id: string) => void;
  stepBack: () => void;
  getCurrentAngle: () => number;
}

interface StudioHallway3DProps {
  theme: Theme;
  initialAngle: number | null;
  reducedMotion: boolean;
  isOverlayOpen: boolean;
  onFocusChange: (anchor: HallwayAnchor | null, pillPos: { x: number; y: number } | null) => void;
  onActivateAnchor: (anchor: HallwayAnchor, rect: ScreenRect) => void;
  onAngleChange: (th: number) => void;
  onReady: () => void;
}

function detectSoftwareWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

const _projVec = new THREE.Vector3();

export const StudioHallway3D = forwardRef<StudioHallwayHandle, StudioHallway3DProps>(
  function StudioHallway3D(
    {
      theme,
      initialAngle,
      reducedMotion,
      isOverlayOpen,
      onFocusChange,
      onActivateAnchor,
      onAngleChange,
      onReady,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement>(null);

    // Keep latest props in refs so the Three.js instance mounts once and never resets on HUD updates.
    const callbacksRef = useRef({
      onFocusChange,
      onActivateAnchor,
      onAngleChange,
      onReady,
    });
    callbacksRef.current = { onFocusChange, onActivateAnchor, onAngleChange, onReady };

    const flagsRef = useRef({ reducedMotion, isOverlayOpen });
    flagsRef.current = { reducedMotion, isOverlayOpen };

    const themeApplyRef = useRef<((nextTheme: Theme) => void) | null>(null);
    const apiRef = useRef<StudioHallwayHandle>({
      stepSlot: () => {},
      focusById: () => {},
      stepBack: () => {},
      getCurrentAngle: () => 0,
    });

    useImperativeHandle(ref, () => ({
      stepSlot: (dir) => apiRef.current.stepSlot(dir),
      focusById: (id) => apiRef.current.focusById(id),
      stepBack: () => apiRef.current.stepBack(),
      getCurrentAngle: () => apiRef.current.getCurrentAngle(),
    }));

    // Live-sync 3D studio lighting, outside sky, drapes, and shafts when device/user theme changes.
    useEffect(() => {
      themeApplyRef.current?.(theme);
    }, [theme]);

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      const disposables: Array<{ dispose: () => void }> = [];
      const track = <T extends { dispose: () => void }>(item: T): T => {
        disposables.push(item);
        return item;
      };

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: "high-performance",
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const palette = getStudioPalette(theme);
      scene.background = new THREE.Color(palette.bgHex);
      scene.fog = new THREE.Fog(palette.fogHex, 12, 48);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envTarget = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      roomEnv.dispose();
      pmrem.dispose();
      track(envTarget);

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      let isPortraitSmall = isSmallScreenViewport(width, height) && height > width;
      const camera = new THREE.PerspectiveCamera(width >= height ? 56 : 70, width / height, 0.05, 100);

      const maxAniso = renderer.capabilities.getMaxAnisotropy();

      // Lighting rig (balanced warm/cool contrast + window directional sun/moon + studio sconces)
      const hemiLight = new THREE.HemisphereLight(
        palette.hemiSky,
        palette.hemiGround,
        palette.hemiIntensity,
      );
      scene.add(hemiLight);

      const sunLight = new THREE.DirectionalLight(palette.sunColor, palette.sunIntensity);
      sunLight.position.set(16, 9, 8);
      scene.add(sunLight);

      const sconceLights: THREE.PointLight[] = [];
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2 + 0.35;
        const pl = new THREE.PointLight(palette.sconceColor, palette.sconceIntensity, 24, 1.4);
        pl.position.set(15.1 * Math.cos(ang), 4.6, 15.1 * Math.sin(ang));
        scene.add(pl);
        sconceLights.push(pl);
      }

      // Procedural PBR materials
      const floorTextures = createFloorTextures(maxAniso);
      track(floorTextures.map);
      track(floorTextures.roughnessMap);
      const floorMat = track(
        new THREE.MeshStandardMaterial({
          color: palette.floorTint,
          map: floorTextures.map,
          roughnessMap: floorTextures.roughnessMap,
          roughness: 0.42,
          metalness: 0.06,
        }),
      );

      const wallTextures = createAcousticWallTextures(maxAniso);
      track(wallTextures.map);
      track(wallTextures.bumpMap);

      const outerWallMat = track(
        new THREE.MeshStandardMaterial({
          color: palette.wallTint,
          map: wallTextures.map,
          bumpMap: wallTextures.bumpMap,
          bumpScale: 0.035,
          roughness: 0.78,
          metalness: 0.04,
          side: THREE.BackSide,
        }),
      );

      const innerWallMat = track(
        new THREE.MeshStandardMaterial({
          color: palette.pillarTint,
          map: wallTextures.map,
          bumpMap: wallTextures.bumpMap,
          bumpScale: 0.03,
          roughness: 0.72,
          metalness: 0.04,
          side: THREE.FrontSide,
        }),
      );

      const ceilingMat = track(
        new THREE.MeshStandardMaterial({
          color: palette.ceilingHex,
          roughness: 0.88,
          metalness: 0.02,
          side: THREE.BackSide,
        }),
      );

      const trimMat = track(
        new THREE.MeshStandardMaterial({
          color: palette.trimHex,
          roughness: 0.28,
          metalness: 0.72,
        }),
      );

      const walnutMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x2c221b,
          roughness: 0.52,
          metalness: 0.08,
        }),
      );

      // Floor & Ceiling
      const floorGeo = track(new THREE.CircleGeometry(HALLWAY_R_OUTER + 0.1, 128));
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.rotation.x = -Math.PI / 2;
      scene.add(floorMesh);

      const ceilingGeo = track(new THREE.CircleGeometry(HALLWAY_R_OUTER + 0.1, 128));
      const ceilingMesh = new THREE.Mesh(ceilingGeo, ceilingMat);
      ceilingMesh.rotation.x = -Math.PI / 2;
      ceilingMesh.position.y = HALLWAY_WALL_HEIGHT;
      scene.add(ceilingMesh);

      // Inner studio cylinder wall
      const innerGeo = track(
        new THREE.CylinderGeometry(HALLWAY_R_INNER, HALLWAY_R_INNER, HALLWAY_WALL_HEIGHT, 96, 1, true),
      );
      const innerWallMesh = new THREE.Mesh(innerGeo, innerWallMat);
      innerWallMesh.position.y = HALLWAY_WALL_HEIGHT / 2;
      scene.add(innerWallMesh);

      // Outer studio cylinder wall segmented around the 6 REAL open window bays!
      const sortedWindows = [...STUDIO_WINDOWS].sort((a, b) => a.angle - b.angle);
      const halfWinAngularWidth = Math.atan2(sortedWindows[0].width / 2, HALLWAY_R_OUTER);

      const addWallArc = (thStart: number, thEnd: number, yBottom: number, yTop: number) => {
        const span = thEnd - thStart;
        if (span <= 0.002) return;
        const heightSeg = yTop - yBottom;
        const radialSegs = Math.max(4, Math.ceil((span / (Math.PI * 2)) * 144));
        const thetaStart = Math.PI / 2 - thEnd;
        const geo = track(
          new THREE.CylinderGeometry(
            HALLWAY_R_OUTER,
            HALLWAY_R_OUTER,
            heightSeg,
            radialSegs,
            1,
            true,
            thetaStart,
            span,
          ),
        );
        const mesh = new THREE.Mesh(geo, outerWallMat);
        mesh.position.y = yBottom + heightSeg / 2;
        scene.add(mesh);
      };

      for (let i = 0; i < sortedWindows.length; i++) {
        const win = sortedWindows[i];
        const nextWin = sortedWindows[(i + 1) % sortedWindows.length];
        const nextAngle = i === sortedWindows.length - 1 ? nextWin.angle + Math.PI * 2 : nextWin.angle;

        // Solid full-height outer wall arc between this window and the next
        addWallArc(win.angle + halfWinAngularWidth, nextAngle - halfWinAngularWidth, 0, HALLWAY_WALL_HEIGHT);

        // Sill wall below window and header wall above window
        addWallArc(win.angle - halfWinAngularWidth, win.angle + halfWinAngularWidth, 0, win.sillY);
        addWallArc(
          win.angle - halfWinAngularWidth,
          win.angle + halfWinAngularWidth,
          win.sillY + win.height,
          HALLWAY_WALL_HEIGHT,
        );
      }

      // Exterior Sky & Horizon Panorama outside the open studio windows
      let skyTexDay: THREE.CanvasTexture | null = null;
      let skyTexNight: THREE.CanvasTexture | null = null;
      const getSkyTex = (t: Theme) => {
        if (t === "light") {
          if (!skyTexDay) skyTexDay = track(createSkyBackdropTexture("light", maxAniso));
          return skyTexDay;
        }
        if (!skyTexNight) skyTexNight = track(createSkyBackdropTexture("dark", maxAniso));
        return skyTexNight;
      };

      const exteriorMat = track(
        new THREE.MeshBasicMaterial({
          map: getSkyTex(theme),
          side: THREE.BackSide,
          fog: false,
        }),
      );
      const exteriorGeo = track(new THREE.CylinderGeometry(24, 24, 15, 72, 1, true));
      const exteriorSkyMesh = new THREE.Mesh(exteriorGeo, exteriorMat);
      exteriorSkyMesh.position.y = 3.2;
      scene.add(exteriorSkyMesh);

      // Shared textures for drapes, shafts, contact shadows
      const drapeTex = track(createDrapeTexture(maxAniso));
      const drapeMat = track(
        new THREE.MeshStandardMaterial({
          color: palette.drapeTint,
          map: drapeTex,
          emissive: palette.drapeEmissive,
          emissiveIntensity: palette.drapeEmissiveIntensity,
          roughness: 0.88,
          metalness: 0.0,
          side: THREE.DoubleSide,
        }),
      );

      const glassMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          roughness: 0.06,
          metalness: 0.05,
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
        }),
      );

      const shaftTex = track(createLightShaftTexture());
      const shaftMat = track(
        new THREE.MeshBasicMaterial({
          color: palette.shaftColor,
          map: shaftTex,
          transparent: true,
          opacity: palette.shaftOpacity,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        }),
      );

      const poolMat = track(
        new THREE.MeshBasicMaterial({
          color: palette.shaftColor,
          map: shaftTex,
          transparent: true,
          opacity: palette.poolOpacity,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
          blending: THREE.AdditiveBlending,
        }),
      );

      const contactShadowTex = track(createContactShadowTexture());
      const contactShadowMat = track(
        new THREE.MeshBasicMaterial({
          map: contactShadowTex,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
        }),
      );

      // Build 6 Open Architectural Window Bays with White Drapes + Frame View Ambience
      interface DrapeRig {
        mesh: THREE.Mesh;
        baseZ: Float32Array;
        phase: number;
      }
      const drapeRigs: DrapeRig[] = [];

      const sillGeo = track(new THREE.BoxGeometry(2.82, 0.1, 0.44));
      const jambGeo = track(new THREE.BoxGeometry(0.11, 3.16, 0.32));
      const lintelGeo = track(new THREE.BoxGeometry(2.82, 0.12, 0.34));
      const mullionVGeo = track(new THREE.BoxGeometry(0.035, 3.06, 0.05));
      const mullionHGeo = track(new THREE.BoxGeometry(2.55, 0.035, 0.05));
      const rodGeo = track(new THREE.CylinderGeometry(0.022, 0.022, 3.18, 12));
      const finialGeo = track(new THREE.SphereGeometry(0.045, 10, 10));
      const ringGeo = track(new THREE.TorusGeometry(0.034, 0.008, 6, 12));
      const glassGeo = track(new THREE.PlaneGeometry(2.55, 3.1));
      const shaftGeo = track(new THREE.PlaneGeometry(2.45, 4.4));
      const poolGeo = track(new THREE.PlaneGeometry(2.75, 4.1));

      for (let wIdx = 0; wIdx < STUDIO_WINDOWS.length; wIdx++) {
        const win = STUDIO_WINDOWS[wIdx];
        const group = new THREE.Group();
        const wx = HALLWAY_R_OUTER * Math.cos(win.angle);
        const wz = HALLWAY_R_OUTER * Math.sin(win.angle);
        group.position.set(wx, 0, wz);
        group.lookAt(0, 0, 0);

        const midY = win.sillY + win.height / 2;

        // Casing: Sill, Jambs, Lintel, Mullions
        const sill = new THREE.Mesh(sillGeo, trimMat);
        sill.position.set(0, win.sillY - 0.02, 0.08);
        group.add(sill);

        const leftJamb = new THREE.Mesh(jambGeo, walnutMat);
        leftJamb.position.set(-win.width / 2 - 0.04, midY, 0.04);
        group.add(leftJamb);

        const rightJamb = new THREE.Mesh(jambGeo, walnutMat);
        rightJamb.position.set(win.width / 2 + 0.04, midY, 0.04);
        group.add(rightJamb);

        const lintel = new THREE.Mesh(lintelGeo, walnutMat);
        lintel.position.set(0, win.sillY + win.height + 0.04, 0.04);
        group.add(lintel);

        const mV = new THREE.Mesh(mullionVGeo, trimMat);
        mV.position.set(0, midY, -0.02);
        group.add(mV);

        const mH = new THREE.Mesh(mullionHGeo, trimMat);
        mH.position.set(0, win.sillY + win.height * 0.68, -0.02);
        group.add(mH);

        // Glass pane
        const glass = new THREE.Mesh(glassGeo, glassMat);
        glass.position.set(0, midY, -0.04);
        glass.renderOrder = 2;
        group.add(glass);

        // Curtain rod + finials + rings
        const rodY = win.sillY + win.height + 0.16;
        const rod = new THREE.Mesh(rodGeo, trimMat);
        rod.rotation.z = Math.PI / 2;
        rod.position.set(0, rodY, 0.24);
        group.add(rod);

        for (const sideSign of [-1, 1]) {
          const finial = new THREE.Mesh(finialGeo, trimMat);
          finial.position.set(sideSign * 1.62, rodY, 0.24);
          group.add(finial);
        }

        // White Drapes (Left & Right pleated panels)
        for (const sideSign of [-1, 1]) {
          const drapeW = 0.72;
          const drapeH = win.height + 0.26;
          const drapeGeo = track(new THREE.PlaneGeometry(drapeW, drapeH, 14, 6));
          const posAttr = drapeGeo.attributes.position as THREE.BufferAttribute;
          const baseZ = new Float32Array(posAttr.count);
          for (let v = 0; v < posAttr.count; v++) {
            const vx = posAttr.getX(v);
            const u = (vx + drapeW / 2) / drapeW;
            const pleatZ = Math.sin(u * Math.PI * 7) * 0.055;
            posAttr.setZ(v, pleatZ);
            baseZ[v] = pleatZ;
          }
          drapeGeo.computeVertexNormals();

          const drape = new THREE.Mesh(drapeGeo, drapeMat);
          drape.position.set(sideSign * (win.width / 2 - 0.12), midY - 0.02, 0.24);
          group.add(drape);
          drapeRigs.push({ mesh: drape, baseZ, phase: wIdx * 1.1 + sideSign * 0.5 });

          for (let r = 0; r < 4; r++) {
            const ring = new THREE.Mesh(ringGeo, trimMat);
            ring.position.set(
              sideSign * (win.width / 2 - 0.36) + r * 0.16 * sideSign,
              rodY - 0.01,
              0.24,
            );
            ring.rotation.y = Math.PI / 2;
            group.add(ring);
          }
        }

        // Frame View Ambience: Angled light shaft + floor light pool
        const shaft = new THREE.Mesh(shaftGeo, shaftMat);
        shaft.position.set(0, 1.48, 1.55);
        shaft.rotation.x = -Math.PI / 3.1;
        shaft.renderOrder = 3;
        group.add(shaft);

        const pool = new THREE.Mesh(poolGeo, poolMat);
        pool.position.set(0, 0.018, 2.05);
        pool.rotation.x = -Math.PI / 2;
        pool.renderOrder = 1;
        group.add(pool);

        scene.add(group);
      }

      // Interactive Raycast Targets & Projected Anchors
      const interactables: THREE.Mesh[] = [];
      const anchorMetaMap = new Map<
        string,
        { anchor: HallwayAnchor; planeMesh: THREE.Mesh; ringMat?: THREE.MeshStandardMaterial }
      >();
      const doorwaySignEntries: Array<{
        doorway: StudioDoorway;
        material: THREE.MeshBasicMaterial;
      }> = [];
      const wallLabelEntries: Array<{
        frame: StudioWallFramePlaceholder;
        material: THREE.MeshBasicMaterial;
      }> = [];

      // Doorways to Rooms (Multi-part architectural studio doorways)
      const doorJambGeo = track(new THREE.BoxGeometry(0.14, 2.66, 0.26));
      const doorHeaderGeo = track(new THREE.BoxGeometry(1.78, 0.18, 0.28));
      const doorPanelGeo = track(new THREE.BoxGeometry(1.26, 2.48, 0.07));
      const doorGlassGeo = track(new THREE.PlaneGeometry(0.28, 1.42));
      const doorHandleGeo = track(new THREE.BoxGeometry(0.16, 0.035, 0.06));
      const doorSillStripGeo = track(new THREE.BoxGeometry(1.62, 0.025, 0.34));
      const doorSconceGeo = track(new THREE.BoxGeometry(0.95, 0.05, 0.16));
      const doorPortalGeo = track(new THREE.PlaneGeometry(1.42, 2.52));
      const doorSignGeo = track(new THREE.PlaneGeometry(1.48, 0.55));
      const doorHitGeo = track(new THREE.BoxGeometry(1.78, 3.1, 0.4));

      for (const doorway of STUDIO_DOORWAYS) {
        const group = new THREE.Group();
        const radius = doorway.side === "outer" ? HALLWAY_R_OUTER - 0.04 : HALLWAY_R_INNER + 0.04;
        const dx = radius * Math.cos(doorway.angle);
        const dz = radius * Math.sin(doorway.angle);
        group.position.set(dx, 0, dz);
        if (doorway.side === "outer") {
          group.lookAt(0, 0, 0);
        } else {
          group.lookAt(2 * dx, 0, 2 * dz);
        }

        // Recessed portal glow representing the interior room beyond
        const portalMat = track(
          new THREE.MeshBasicMaterial({
            color: doorway.accentHex,
            transparent: true,
            opacity: 0.24,
          }),
        );
        const portalMesh = new THREE.Mesh(doorPortalGeo, portalMat);
        portalMesh.position.set(0, 1.28, 0.01);
        group.add(portalMesh);

        // Door jambs + header lintel + floor brass threshold
        const jambL = new THREE.Mesh(doorJambGeo, walnutMat);
        jambL.position.set(-0.78, 1.33, 0.08);
        group.add(jambL);

        const jambR = new THREE.Mesh(doorJambGeo, walnutMat);
        jambR.position.set(0.78, 1.33, 0.08);
        group.add(jambR);

        const header = new THREE.Mesh(doorHeaderGeo, trimMat);
        header.position.set(0, 2.71, 0.09);
        group.add(header);

        const threshold = new THREE.Mesh(doorSillStripGeo, trimMat);
        threshold.position.set(0, 0.016, 0.1);
        group.add(threshold);

        // Acoustic studio door leaf slightly ajar (+0.26 rad)
        const leafPivot = new THREE.Group();
        leafPivot.position.set(-0.64, 1.26, 0.05);
        leafPivot.rotation.y = 0.26;
        const doorLeaf = new THREE.Mesh(doorPanelGeo, walnutMat);
        doorLeaf.position.set(0.63, 0, 0);
        leafPivot.add(doorLeaf);

        const visionSlit = new THREE.Mesh(doorGlassGeo, portalMat);
        visionSlit.position.set(0.86, 0.12, 0.04);
        leafPivot.add(visionSlit);

        const handle = new THREE.Mesh(doorHandleGeo, trimMat);
        handle.position.set(1.12, -0.05, 0.06);
        leafPivot.add(handle);
        group.add(leafPivot);

        // Overhead studio sconce bar + doorway placard
        const sconce = new THREE.Mesh(doorSconceGeo, trimMat);
        sconce.position.set(0, 2.86, 0.2);
        group.add(sconce);

        const signTex = track(createDoorwaySignTexture(doorway, theme, maxAniso));
        const signMat = track(new THREE.MeshBasicMaterial({ map: signTex }));
        doorwaySignEntries.push({ doorway, material: signMat });
        const signMesh = new THREE.Mesh(doorSignGeo, signMat);
        signMesh.position.set(0, 3.28, 0.09);
        group.add(signMesh);

        // Contact shadow grounding
        const cShadow = new THREE.Mesh(
          track(new THREE.PlaneGeometry(2.1, 1.2)),
          contactShadowMat,
        );
        cShadow.rotation.x = -Math.PI / 2;
        cShadow.position.set(0, 0.014, 0.35);
        group.add(cShadow);

        // Raycast proxy
        const hitMesh = new THREE.Mesh(
          doorHitGeo,
          track(new THREE.MeshBasicMaterial({ visible: false })),
        );
        hitMesh.position.set(0, 1.65, 0.14);
        hitMesh.userData.anchorId = doorway.id;
        group.add(hitMesh);
        interactables.push(hitMesh);

        anchorMetaMap.set(doorway.id, { anchor: doorway, planeMesh: portalMesh });
        scene.add(group);
      }

      // Reserved Wall Image Plaques (scheduled for Hall of Music Icons redesign)
      const texLoader = new THREE.TextureLoader();
      const loadedTextures = new Map<string, THREE.Texture>();
      const frameBoxGeo = track(new THREE.BoxGeometry(HALLWAY_FRAME_W + 0.09, HALLWAY_FRAME_H + 0.09, 0.06));
      const matPlaneGeo = track(new THREE.PlaneGeometry(HALLWAY_FRAME_W + 0.02, HALLWAY_FRAME_H + 0.02));
      const artPlaneGeo = track(new THREE.PlaneGeometry(HALLWAY_FRAME_W - 0.1, HALLWAY_FRAME_H - 0.1));
      const labelPlaneGeo = track(new THREE.PlaneGeometry(0.95, 0.33));
      const shadowPlaneGeo = track(new THREE.PlaneGeometry(HALLWAY_FRAME_W * 1.28, HALLWAY_FRAME_H * 1.2));

      const frameBackingMat = track(
        new THREE.MeshStandardMaterial({ color: 0xf4eee4, roughness: 0.9, metalness: 0.0 }),
      );

      for (const frame of STUDIO_WALL_FRAMES) {
        const group = new THREE.Group();
        const radius = frame.side === "outer" ? HALLWAY_R_OUTER - 0.03 : HALLWAY_R_INNER + 0.03;
        const fx = radius * Math.cos(frame.angle);
        const fz = radius * Math.sin(frame.angle);
        group.position.set(fx, 0, fz);
        if (frame.side === "outer") {
          group.lookAt(0, 0, 0);
        } else {
          group.lookAt(2 * fx, 0, 2 * fz);
        }

        const dropShadow = new THREE.Mesh(shadowPlaneGeo, contactShadowMat);
        dropShadow.position.set(0.04, HALLWAY_FRAME_Y - 0.05, 0.01);
        group.add(dropShadow);

        const bezel = new THREE.Mesh(frameBoxGeo, trimMat);
        bezel.position.set(0, HALLWAY_FRAME_Y, 0.045);
        group.add(bezel);

        const matBoard = new THREE.Mesh(matPlaneGeo, frameBackingMat);
        matBoard.position.set(0, HALLWAY_FRAME_Y, 0.077);
        group.add(matBoard);

        const artMat = track(
          new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.58,
            metalness: 0.04,
          }),
        );
        if (frame.imageUrl) {
          let tex = loadedTextures.get(frame.imageUrl);
          if (!tex) {
            tex = track(
              texLoader.load(frame.imageUrl, () => {
                requestRender();
              }),
            );
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = maxAniso;
            loadedTextures.set(frame.imageUrl, tex);
          }
          artMat.map = tex;
        }
        const artMesh = new THREE.Mesh(artPlaneGeo, artMat);
        artMesh.position.set(0, HALLWAY_FRAME_Y, 0.082);
        artMesh.userData.anchorId = frame.id;
        group.add(artMesh);
        interactables.push(artMesh);

        const labelTex = track(createWallLabelTexture(frame, theme, maxAniso));
        const labelMat = track(
          new THREE.MeshBasicMaterial({ map: labelTex, transparent: true }),
        );
        wallLabelEntries.push({ frame, material: labelMat });
        const labelMesh = new THREE.Mesh(labelPlaneGeo, labelMat);
        labelMesh.position.set(-HALLWAY_FRAME_W / 2 + 0.475, HALLWAY_FRAME_Y - HALLWAY_FRAME_H / 2 - 0.28, 0.02);
        group.add(labelMesh);

        anchorMetaMap.set(frame.id, { anchor: frame, planeMesh: artMesh });
        scene.add(group);
      }

      // Live Theme Update Hook (updates materials/sky/lights cleanly without recreating scene)
      themeApplyRef.current = (nextTheme: Theme) => {
        const nextPalette = getStudioPalette(nextTheme);
        (scene.background as THREE.Color).setHex(nextPalette.bgHex);
        if (scene.fog instanceof THREE.Fog) {
          scene.fog.color.setHex(nextPalette.fogHex);
        }
        outerWallMat.color.setHex(nextPalette.wallTint);
        innerWallMat.color.setHex(nextPalette.pillarTint);
        floorMat.color.setHex(nextPalette.floorTint);
        ceilingMat.color.setHex(nextPalette.ceilingHex);
        trimMat.color.setHex(nextPalette.trimHex);
        drapeMat.color.setHex(nextPalette.drapeTint);
        drapeMat.emissive.setHex(nextPalette.drapeEmissive);
        drapeMat.emissiveIntensity = nextPalette.drapeEmissiveIntensity;

        hemiLight.color.setHex(nextPalette.hemiSky);
        hemiLight.groundColor.setHex(nextPalette.hemiGround);
        hemiLight.intensity = nextPalette.hemiIntensity;
        sunLight.color.setHex(nextPalette.sunColor);
        sunLight.intensity = nextPalette.sunIntensity;
        for (const pl of sconceLights) {
          pl.color.setHex(nextPalette.sconceColor);
          pl.intensity = nextPalette.sconceIntensity;
        }
        shaftMat.color.setHex(nextPalette.shaftColor);
        shaftMat.opacity = nextPalette.shaftOpacity;
        poolMat.color.setHex(nextPalette.shaftColor);
        poolMat.opacity = nextPalette.poolOpacity;

        exteriorMat.map = getSkyTex(nextTheme);
        exteriorMat.needsUpdate = true;

        for (const entry of doorwaySignEntries) {
          const oldMap = entry.material.map;
          entry.material.map = track(createDoorwaySignTexture(entry.doorway, nextTheme, maxAniso));
          entry.material.needsUpdate = true;
          oldMap?.dispose();
        }
        for (const entry of wallLabelEntries) {
          const oldMap = entry.material.map;
          entry.material.map = track(createWallLabelTexture(entry.frame, nextTheme, maxAniso));
          entry.material.needsUpdate = true;
          oldMap?.dispose();
        }
        requestRender();
      };

      // Camera & Corridor State
      const walkOffset = getWalkOffset(isPortraitSmall);
      const startAngle = initialAngle ?? walkOffset;
      let targetTh = startAngle;
      let currentTh = startAngle;
      let focusedAnchor: HallwayAnchor | null = null;

      type GlideState = {
        active: boolean;
        from: CameraPose;
        to: CameraPose;
        startTime: number;
        durationMs: number;
      };
      const glide: GlideState = {
        active: false,
        from: getWalkPose(startAngle, isPortraitSmall),
        to: getWalkPose(startAngle, isPortraitSmall),
        startTime: 0,
        durationMs: 950,
      };

      // Opening camera step-in (subtle glide forward into the hallway)
      let introActive = !flagsRef.current.reducedMotion && initialAngle === null;
      const introStartTime = performance.now();
      const introDurationMs = 1300;
      const introFrom = {
        ...getWalkPose(startAngle + 0.14, isPortraitSmall),
        r: getWalkPose(startAngle, isPortraitSmall).r - 0.35,
      };

      let activePose: CameraPose = introActive ? { ...introFrom } : getWalkPose(startAngle, isPortraitSmall);

      const applyCameraPose = (pose: CameraPose) => {
        const { px, py, pz, lx, ly, lz } = poseToPositionAndLookAt(pose);
        camera.position.set(px, py, pz);
        camera.lookAt(lx, ly, lz);
      };

      const projectAnchorScreenRect = (anchor: HallwayAnchor): ScreenRect => {
        const meta = anchorMetaMap.get(anchor.id);
        if (!meta) return { left: width / 2 - 120, top: height / 2 - 160, width: 240, height: 320 };
        meta.planeMesh.updateWorldMatrix(true, false);
        const box = new THREE.Box3().setFromObject(meta.planeMesh);
        const corners = [
          new THREE.Vector3(box.min.x, box.min.y, box.min.z),
          new THREE.Vector3(box.max.x, box.min.y, box.min.z),
          new THREE.Vector3(box.min.x, box.max.y, box.min.z),
          new THREE.Vector3(box.max.x, box.max.y, box.min.z),
          new THREE.Vector3(box.min.x, box.min.y, box.max.z),
          new THREE.Vector3(box.max.x, box.min.y, box.max.z),
          new THREE.Vector3(box.min.x, box.max.y, box.max.z),
          new THREE.Vector3(box.max.x, box.max.y, box.max.z),
        ];
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const c of corners) {
          c.project(camera);
          const sx = ((c.x + 1) / 2) * (container.clientWidth || window.innerWidth);
          const sy = (-(c.y - 1) / 2) * (container.clientHeight || window.innerHeight);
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

      const startFocusGlide = (anchor: HallwayAnchor) => {
        introActive = false;
        focusedAnchor = anchor;
        const focusPose = getFocusPose(anchor.angle, anchor.side, isPortraitSmall, currentTh);
        const duration = flagsRef.current.reducedMotion ? 0 : 950;
        if (duration === 0) {
          glide.active = false;
          currentTh = focusPose.th;
          targetTh = focusPose.th;
          activePose = { ...focusPose };
          applyCameraPose(activePose);
        } else {
          glide.active = true;
          glide.from = { ...activePose };
          glide.to = focusPose;
          glide.startTime = performance.now();
          glide.durationMs = duration;
        }
        callbacksRef.current.onAngleChange(focusPose.th);
        const rect = projectAnchorScreenRect(anchor);
        callbacksRef.current.onFocusChange(anchor, {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height * 0.54,
        });
        requestRender();
      };

      const stepBackToWalk = () => {
        if (!focusedAnchor) return;
        const offset = getWalkOffset(isPortraitSmall);
        const nextWalkTh = currentTh + offset;
        focusedAnchor = null;
        targetTh = nextWalkTh;
        const walkPose = getWalkPose(nextWalkTh, isPortraitSmall);
        const duration = flagsRef.current.reducedMotion ? 0 : 950;
        if (duration === 0) {
          glide.active = false;
          currentTh = nextWalkTh;
          activePose = walkPose;
          applyCameraPose(activePose);
        } else {
          glide.active = true;
          glide.from = { ...activePose };
          glide.to = walkPose;
          glide.startTime = performance.now();
          glide.durationMs = duration;
        }
        callbacksRef.current.onFocusChange(null, null);
        requestRender();
      };

      apiRef.current = {
        stepSlot: (dir) => {
          if (focusedAnchor) stepBackToWalk();
          const offset = getWalkOffset(isPortraitSmall);
          targetTh = snapSlotAngle(targetTh, dir, offset);
          if (flagsRef.current.reducedMotion) {
            currentTh = targetTh;
            activePose = getWalkPose(currentTh, isPortraitSmall);
            applyCameraPose(activePose);
          }
          requestRender();
        },
        focusById: (id) => {
          const found = ALL_HALLWAY_ANCHORS.find((a) => a.id === id);
          if (found) startFocusGlide(found);
        },
        stepBack: () => stepBackToWalk(),
        getCurrentAngle: () => currentTh,
      };

      // Pointer & Wheel Interactions
      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();
      let pointerDown = false;
      let startX = 0;
      let startY = 0;
      let startTargetTh = targetTh;
      let dragged = false;
      let lastAngleReport = 0;

      const updateNdc = (clientX: number, clientY: number) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      };

      const raycastAt = (clientX: number, clientY: number): HallwayAnchor | null => {
        updateNdc(clientX, clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(interactables, false);
        if (hits.length === 0) return null;
        const anchorId = hits[0].object.userData.anchorId as string | undefined;
        return anchorId ? anchorMetaMap.get(anchorId)?.anchor ?? null : null;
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
        if (flagsRef.current.isOverlayOpen) return;
        if (pointerDown) {
          const dx = e.clientX - startX;
          const dy = e.clientY - startY;
          if (!dragged && Math.hypot(dx, dy) > 6) {
            dragged = true;
            if (focusedAnchor) stepBackToWalk();
          }
          if (dragged) {
            const sensitivity = isSmallScreenViewport(window.innerWidth, window.innerHeight)
              ? 0.0042
              : 0.0022;
            const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
            targetTh = startTargetTh + delta * sensitivity;
            if (flagsRef.current.reducedMotion) {
              currentTh = targetTh;
              activePose = getWalkPose(currentTh, isPortraitSmall);
              applyCameraPose(activePose);
            }
            requestRender();
          }
          return;
        }

        // Hover cursor feedback when not dragging
        const hovered = raycastAt(e.clientX, e.clientY);
        renderer.domElement.style.cursor = hovered ? "pointer" : "grab";
        if (focusedAnchor && hovered?.id === focusedAnchor.id) {
          callbacksRef.current.onFocusChange(focusedAnchor, { x: e.clientX, y: e.clientY });
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        if (!pointerDown) return;
        pointerDown = false;
        renderer.domElement.style.cursor = "grab";
        if (dragged || flagsRef.current.isOverlayOpen) return;

        const hit = raycastAt(e.clientX, e.clientY);
        if (!hit) {
          if (focusedAnchor) stepBackToWalk();
          return;
        }
        if (focusedAnchor && focusedAnchor.id === hit.id) {
          callbacksRef.current.onActivateAnchor(hit, projectAnchorScreenRect(hit));
        } else {
          startFocusGlide(hit);
        }
      };

      const onWheel = (e: WheelEvent) => {
        if (flagsRef.current.isOverlayOpen) return;
        e.preventDefault();
        if (focusedAnchor) stepBackToWalk();
        const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
        targetTh -= delta * 0.0016;
        if (flagsRef.current.reducedMotion) {
          currentTh = targetTh;
          activePose = getWalkPose(currentTh, isPortraitSmall);
          applyCameraPose(activePose);
        }
        requestRender();
      };

      const onKeyDown = (e: KeyboardEvent) => {
        if (flagsRef.current.isOverlayOpen) return;
        const targetEl = e.target as HTMLElement | null;
        if (
          targetEl?.isContentEditable ||
          targetEl instanceof HTMLInputElement ||
          targetEl instanceof HTMLTextAreaElement
        ) {
          return;
        }
        if (e.key === "Escape" && focusedAnchor) {
          e.preventDefault();
          stepBackToWalk();
        } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault();
          apiRef.current.stepSlot(1);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          apiRef.current.stepSlot(-1);
        } else if (e.key === "Enter" && focusedAnchor) {
          e.preventDefault();
          callbacksRef.current.onActivateAnchor(
            focusedAnchor,
            projectAnchorScreenRect(focusedAnchor),
          );
        }
      };

      const onResize = () => {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        isPortraitSmall = isSmallScreenViewport(w, h) && h > w;
        camera.fov = w >= h ? 56 : 70;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
        requestRender();
      };

      renderer.domElement.addEventListener("pointerdown", onPointerDown);
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
      renderer.domElement.addEventListener("wheel", onWheel, { passive: false });
      window.addEventListener("keydown", onKeyDown);
      window.addEventListener("resize", onResize);

      // Render scheduling (GPU rAF vs Software WebGL afterDraw pacing)
      let frameId = 0;
      let disposed = false;
      let renderBusy = false;
      let renderDirty = false;
      let lastTime = performance.now();

      function afterDraw(cb: () => void) {
        if (disposed) return;
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== "function") {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      const animateDrapes = (elapsedSec: number) => {
        if (flagsRef.current.reducedMotion || isSoftwareGl) return;
        for (const rig of drapeRigs) {
          const posAttr = rig.mesh.geometry.attributes.position as THREE.BufferAttribute;
          for (let v = 0; v < posAttr.count; v++) {
            const yNorm = Math.max(0, (1.65 - posAttr.getY(v)) / 3.3);
            const sway = Math.sin(elapsedSec * 1.15 + rig.phase + posAttr.getX(v) * 2.8) * 0.045 * yNorm;
            posAttr.setZ(v, rig.baseZ[v] + sway);
          }
          posAttr.needsUpdate = true;
        }
      };

      function stepFrame() {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        let needsMore = false;

        if (introActive) {
          const t = Math.min(1, (now - introStartTime) / introDurationMs);
          const k = easeExpoOut(t);
          const targetPose = getWalkPose(startAngle, isPortraitSmall);
          activePose = {
            th: introFrom.th + (targetPose.th - introFrom.th) * k,
            r: introFrom.r + (targetPose.r - introFrom.r) * k,
            yaw: introFrom.yaw + (targetPose.yaw - introFrom.yaw) * k,
            y: introFrom.y + (targetPose.y - introFrom.y) * k,
            pitch: introFrom.pitch + (targetPose.pitch - introFrom.pitch) * k,
          };
          currentTh = activePose.th;
          if (t >= 1) introActive = false;
          else needsMore = true;
        } else if (glide.active) {
          const t = Math.min(1, (now - glide.startTime) / glide.durationMs);
          activePose = interpolateFocusPose(glide.from, glide.to, t);
          currentTh = activePose.th;
          targetTh = currentTh;
          if (t >= 1) {
            glide.active = false;
            if (focusedAnchor) {
              const rect = projectAnchorScreenRect(focusedAnchor);
              callbacksRef.current.onFocusChange(focusedAnchor, {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height * 0.54,
              });
            }
          } else {
            needsMore = true;
          }
        } else if (!focusedAnchor) {
          const nextTh = dampValue(currentTh, targetTh, dt, 0.36);
          if (Math.abs(targetTh - nextTh) > 1e-4) {
            currentTh = nextTh;
            needsMore = true;
          } else {
            currentTh = targetTh;
          }
          activePose = getWalkPose(currentTh, isPortraitSmall);
        }

        // Subtle exterior parallax shift synced to corridor angle
        exteriorSkyMesh.rotation.y = currentTh * 0.25;
        animateDrapes(now * 0.001);

        applyCameraPose(activePose);
        renderer.render(scene, camera);

        if (now - lastAngleReport > 140) {
          lastAngleReport = now;
          callbacksRef.current.onAngleChange(currentTh);
        }

        const done = () => {
          renderBusy = false;
          if (disposed) return;
          if (renderDirty || needsMore || (!flagsRef.current.reducedMotion && !isSoftwareGl)) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      }

      function requestRender() {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        renderDirty = false;
        frameId = requestAnimationFrame(stepFrame);
      }

      // Pre-warm shaders on GPU, then emit initial paint & ready signal
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      applyCameraPose(activePose);
      renderer.render(scene, camera);
      callbacksRef.current.onReady();
      requestRender();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        renderer.domElement.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        renderer.domElement.removeEventListener("wheel", onWheel);
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("resize", onResize);
        for (const d of disposables) {
          d.dispose();
        }
        renderer.dispose();
      };
      // Mount once; theme and callbacks are synchronized via refs & themeApplyRef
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
