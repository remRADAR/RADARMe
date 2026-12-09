import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useNavigate } from "@tanstack/react-router";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { studioAudio } from "@/lib/studioAudio";

type RoomPropId = "tv" | "vinyl" | "boombox" | "telephone" | "portrait";

interface RoomPropMeta {
  id: RoomPropId;
  label: string;
  to?: string;
  externalUrl?: string;
  action?: "mochi" | "audio";
}

/**
 * The five original RADARRoom elements, rebuilt as interactive 3D props.
 * The room itself is the interface: no HUD buttons, no instructional text.
 */
const ROOM_PROPS: Record<RoomPropId, RoomPropMeta> = {
  tv: {
    id: "tv",
    label: "Community Channel television",
    externalUrl: "https://www.instagram.com/channel/Abb6oZ2Ug1FKhWyh/",
  },
  vinyl: { id: "vinyl", label: "STAY AKTIV vinyl", to: "/network/playlists" },
  boombox: { id: "boombox", label: "Stereo boombox", to: "/network/discovery", action: "audio" },
  telephone: {
    id: "telephone",
    label: "Rotary telephone — speak to RADAR",
    to: "/intelligence/chat",
  },
  portrait: { id: "portrait", label: "Framed portrait — RADAR Magazine", to: "/network/magazine" },
};

const PROP_IDS: RoomPropId[] = ["tv", "vinyl", "boombox", "telephone", "portrait"];

function detectSoftwareWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") || probe.getContext("webgl");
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
    ctx.fillStyle = `rgba(${l},${l},${l},${(Math.random() * alpha).toFixed(3)})`;
    ctx.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}

function buildRoomTextures() {
  // Warm plaster wall
  const [wallCanvas, wallCtx] = makeCanvas(256, 256);
  wallCtx.fillStyle = "#1b1611";
  wallCtx.fillRect(0, 0, 256, 256);
  speckle(wallCtx, 256, 256, 900, 0.05);
  const wallTex = new THREE.CanvasTexture(wallCanvas);
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  wallTex.repeat.set(4, 2);
  wallTex.colorSpace = THREE.SRGBColorSpace;

  // Deep carpet floor
  const [floorCanvas, floorCtx] = makeCanvas(256, 256);
  floorCtx.fillStyle = "#0b0908";
  floorCtx.fillRect(0, 0, 256, 256);
  speckle(floorCtx, 256, 256, 1400, 0.07);
  const floorTex = new THREE.CanvasTexture(floorCanvas);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(7, 8);
  floorTex.colorSpace = THREE.SRGBColorSpace;

  // Gold shag rug
  const [rugCanvas, rugCtx] = makeCanvas(256, 256);
  const rugGrad = rugCtx.createRadialGradient(128, 128, 12, 128, 128, 140);
  rugGrad.addColorStop(0, "#a87c33");
  rugGrad.addColorStop(0.75, "#7d5a20");
  rugGrad.addColorStop(1, "#5c4014");
  rugCtx.fillStyle = rugGrad;
  rugCtx.fillRect(0, 0, 256, 256);
  speckle(rugCtx, 256, 256, 900, 0.1);
  const rugTex = new THREE.CanvasTexture(rugCanvas);
  rugTex.colorSpace = THREE.SRGBColorSpace;

  // CRT static (redrawn while running)
  const [staticCanvas, staticCtx] = makeCanvas(128, 96);
  const staticTex = new THREE.CanvasTexture(staticCanvas);
  staticTex.colorSpace = THREE.SRGBColorSpace;

  // Framed portrait art
  const [artCanvas, artCtx] = makeCanvas(128, 168);
  const artGrad = artCtx.createLinearGradient(0, 0, 0, 168);
  artGrad.addColorStop(0, "#2e261f");
  artGrad.addColorStop(1, "#15100c");
  artCtx.fillStyle = artGrad;
  artCtx.fillRect(0, 0, 128, 168);
  artCtx.fillStyle = "#8b6248";
  artCtx.beginPath();
  artCtx.ellipse(64, 62, 26, 34, 0, 0, Math.PI * 2);
  artCtx.fill();
  artCtx.fillStyle = "#6b442a";
  artCtx.beginPath();
  artCtx.moveTo(18, 168);
  artCtx.quadraticCurveTo(64, 104, 110, 168);
  artCtx.closePath();
  artCtx.fill();
  artCtx.fillStyle = "rgba(168,140,111,0.4)";
  artCtx.fillRect(0, 128, 128, 40);
  const portraitTex = new THREE.CanvasTexture(artCanvas);
  portraitTex.colorSpace = THREE.SRGBColorSpace;

  return { wallTex, floorTex, rugTex, staticCanvas, staticCtx, staticTex, portraitTex };
}

function tagProps(group: THREE.Group, id: RoomPropId, meshes: THREE.Mesh[]) {
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.userData.propId = id;
      meshes.push(child);
    }
  });
}

export function RadarRoomGLStage() {
  return (
    <ErrorBoundary
      fallback={
        <section
          aria-label="The RADARRoom"
          className="fixed inset-0 grid place-items-center bg-[#0e0c09] p-6 text-amber-50"
          data-testid="radarroom-gl-fallback"
        >
          <div className="max-w-md rounded-2xl border border-amber-500/25 bg-[#141109] p-6 text-center">
            <h1 className="font-display text-xl font-semibold">The RADARRoom</h1>
            <p className="mt-2 text-sm text-amber-100/75">
              The 3D room paused on this device. Step into the RADARRoom destinations directly.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {PROP_IDS.map((id) => {
                const meta = ROOM_PROPS[id];
                return meta.to ? (
                  <a
                    key={id}
                    href={meta.to}
                    className="inline-flex min-h-10 items-center rounded-full border border-amber-400/40 bg-amber-500/15 px-4 text-xs font-semibold text-amber-100 hover:bg-amber-500/25"
                  >
                    {meta.label}
                  </a>
                ) : null;
              })}
            </div>
          </div>
        </section>
      }
    >
      <RadarRoomGLCanvas />
    </ErrorBoundary>
  );
}

function RadarRoomGLCanvas() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070503);

    const camera = new THREE.PerspectiveCamera(56, width / height, 0.1, 80);
    camera.rotation.order = "YXZ";

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: "high-performance",
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const textures = buildRoomTextures();
    const propMeshes: THREE.Mesh[] = [];
    const propGroups: Partial<Record<RoomPropId, THREE.Group>> = {};

    // ---- Materials ----
    const wallMat = new THREE.MeshStandardMaterial({ map: textures.wallTex, roughness: 0.95 });
    const floorMat = new THREE.MeshStandardMaterial({ map: textures.floorTex, roughness: 0.98 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x241f19, roughness: 0.7 });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x57534e,
      roughness: 0.5,
      metalness: 0.35,
    });

    // ---- Room shell (12 wide x 3.4 high x 14 deep, door wall at z=7) ----
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 3.4), wallMat);
    backWall.position.set(0, 1.7, -7);
    scene.add(backWall);

    const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(5.15, 3.4, 0.3), wallMat);
    frontLeft.position.set(-3.425, 1.7, 7);
    scene.add(frontLeft);

    const frontRight = new THREE.Mesh(new THREE.BoxGeometry(5.15, 3.4, 0.3), wallMat);
    frontRight.position.set(3.425, 1.7, 7);
    scene.add(frontRight);

    const frontTop = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.0, 0.3), wallMat);
    frontTop.position.set(0, 2.9, 7);
    scene.add(frontTop);

    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.4), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-6, 1.7, 0);
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.4), wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(6, 1.7, 0);
    scene.add(rightWall);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 14), floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 14),
      new THREE.MeshStandardMaterial({ color: 0x0a0806, roughness: 1 }),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 3.4;
    scene.add(ceiling);

    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 7.6),
      new THREE.MeshStandardMaterial({ map: textures.rugTex, roughness: 1 }),
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.3, 0.012, -0.8);
    scene.add(rug);

    // ---- Door (hinged left, swings shut behind the visitor) ----
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.83, 0, 7);
    scene.add(doorPivot);
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.66, 2.4, 0.09), trimMat);
    doorLeaf.position.set(0.83, 1.2, 0);
    doorPivot.add(doorLeaf);

    const jambMat = new THREE.MeshStandardMaterial({
      color: 0x8a5a22,
      roughness: 0.6,
      emissive: 0x5c3a10,
      emissiveIntensity: 0.35,
    });
    const jambLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.5, 0.36), jambMat);
    jambLeft.position.set(-0.91, 1.25, 7);
    scene.add(jambLeft);
    const jambRight = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.5, 0.36), jambMat);
    jambRight.position.set(0.91, 1.25, 7);
    scene.add(jambRight);
    const jambTop = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.12, 0.36), jambMat);
    jambTop.position.set(0, 2.46, 7);
    scene.add(jambTop);

    // ---- Lighting ----
    scene.add(new THREE.AmbientLight(0x33261a, 0.6));
    const lampLight = new THREE.PointLight(0xffd9a0, 30, 14, 2);
    lampLight.position.set(-4.3, 1.85, -5.4);
    scene.add(lampLight);
    const tvGlow = new THREE.PointLight(0xbcd8ff, 7, 6, 2);
    tvGlow.position.set(0.8, 1.8, -5.2);
    scene.add(tvGlow);
    const ceilingFill = new THREE.PointLight(0x8899bb, 5, 18, 2);
    ceilingFill.position.set(0, 3.1, 0);
    scene.add(ceilingFill);

    // ---- Fringed lamp (the room's warm light source) ----
    const lampPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.05, 1.25, 10),
      darkMetalMat,
    );
    lampPole.position.set(-4.3, 0.925, -5.4);
    scene.add(lampPole);
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.08, 16), trimMat);
    lampBase.position.set(-4.3, 0.3, -5.4);
    scene.add(lampBase);
    const lampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.46, 0.52, 24, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xffc766,
        emissive: 0xffb347,
        emissiveIntensity: 1.15,
        side: THREE.DoubleSide,
        roughness: 0.8,
      }),
    );
    lampShade.position.set(-4.3, 1.82, -5.4);
    scene.add(lampShade);

    // ---- Prop: CRT TV on a low plinth (RADAR TV) ----
    const tvGroup = new THREE.Group();
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.15, 1.3), trimMat);
    plinth.position.y = 0.575;
    const tvBody = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.2, 1.0), darkMetalMat);
    tvBody.position.set(0, 1.75, 0);
    const tvScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.12, 0.82),
      new THREE.MeshBasicMaterial({ map: textures.staticTex }),
    );
    tvScreen.position.set(-0.14, 1.78, 0.505);
    const tvDial = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.82, 0.05), trimMat);
    tvDial.position.set(0.62, 1.78, 0.5);
    tvGroup.add(plinth, tvBody, tvScreen, tvDial);
    tvGroup.position.set(0.8, 0, -6.05);
    scene.add(tvGroup);
    tagProps(tvGroup, "tv", propMeshes);
    propGroups.tv = tvGroup;

    // Lava lamp glow on the plinth
    const lavaBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.1, 0.42, 12),
      new THREE.MeshStandardMaterial({
        color: 0xff7a1a,
        emissive: 0xff5e00,
        emissiveIntensity: 1.4,
        roughness: 0.3,
      }),
    );
    lavaBody.position.set(-0.55, 1.36, -6.1);
    scene.add(lavaBody);
    const lavaCap = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.12, 12), darkMetalMat);
    lavaCap.position.set(-0.55, 1.63, -6.1);
    scene.add(lavaCap);

    // ---- Prop: leaning STAY AKTIV vinyl (Playlists) ----
    const vinylGroup = new THREE.Group();
    const lp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 0.04, 40),
      new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.35 }),
    );
    lp.rotation.x = Math.PI / 2;
    const lpLabel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.17, 0.05, 24),
      new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.6 }),
    );
    lpLabel.rotation.x = Math.PI / 2;
    lpLabel.position.z = 0.004;
    vinylGroup.add(lp, lpLabel);
    vinylGroup.position.set(2.5, 0.5, -5.95);
    vinylGroup.rotation.x = -0.3;
    vinylGroup.rotation.z = 0.1;
    scene.add(vinylGroup);
    tagProps(vinylGroup, "vinyl", propMeshes);
    propGroups.vinyl = vinylGroup;

    // ---- Prop: chrome stereo boombox (Discovery + soundtrack) ----
    const boomboxGroup = new THREE.Group();
    const bbBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.5, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.35, metalness: 0.55 }),
    );
    bbBody.position.y = 0.25;
    const speakerGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.06, 24);
    const speakerMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.7 });
    const spLeft = new THREE.Mesh(speakerGeo, speakerMat);
    spLeft.rotation.x = Math.PI / 2;
    spLeft.position.set(-0.3, 0.22, 0.17);
    const spRight = new THREE.Mesh(speakerGeo, speakerMat);
    spRight.rotation.x = Math.PI / 2;
    spRight.position.set(0.3, 0.22, 0.17);
    const bbHandle = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.05), darkMetalMat);
    bbHandle.position.set(0, 0.56, 0);
    boomboxGroup.add(bbBody, spLeft, spRight, bbHandle);
    boomboxGroup.position.set(-2.7, 0, -1.2);
    boomboxGroup.rotation.y = 0.55;
    scene.add(boomboxGroup);
    tagProps(boomboxGroup, "boombox", propMeshes);
    propGroups.boombox = boomboxGroup;

    // ---- Prop: beige rotary telephone (Speak to RADAR / Mochi) ----
    const phoneGroup = new THREE.Group();
    const phoneMat = new THREE.MeshStandardMaterial({ color: 0xd6cebd, roughness: 0.65 });
    const phoneBase = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.32), phoneMat);
    phoneBase.position.y = 0.08;
    const handset = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.1), phoneMat);
    handset.position.set(0, 0.2, -0.04);
    const dial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.03, 20),
      new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.5 }),
    );
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, 0.1, 0.13);
    phoneGroup.add(phoneBase, handset, dial);
    phoneGroup.position.set(2.1, 0, 1.3);
    phoneGroup.rotation.y = -0.5;
    scene.add(phoneGroup);
    tagProps(phoneGroup, "telephone", propMeshes);
    propGroups.telephone = phoneGroup;

    // ---- Prop: framed portrait on the right wall (Magazine) ----
    const portraitGroup = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.38, 0.07), trimMat);
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 1.24),
      new THREE.MeshStandardMaterial({ map: textures.portraitTex, roughness: 0.9 }),
    );
    art.position.z = 0.045;
    portraitGroup.add(frame, art);
    portraitGroup.position.set(5.9, 2.0, -2.2);
    portraitGroup.rotation.y = -Math.PI / 2;
    scene.add(portraitGroup);
    tagProps(portraitGroup, "portrait", propMeshes);
    propGroups.portrait = portraitGroup;

    // ---- Ticker Wall (registry hotspot hs-room-ticker, hover-only) ----
    const tickerTextures: THREE.Texture[] = [];
    const founderCardFrame = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.48, 0.1), trimMat);
    founderCardFrame.position.set(-4.3, 1.55, -6.91);
    scene.add(founderCardFrame);
    const founderCardMat = new THREE.MeshBasicMaterial({ color: 0xf4ead8 });
    const founderCard = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 1.24), founderCardMat);
    founderCard.position.set(-4.3, 1.55, -6.84);
    scene.add(founderCard);
    const founderCardLoader = new THREE.TextureLoader();
    founderCardLoader.load(
      "/icons/radarme-source.png",
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        founderCardMat.map = tex;
        founderCardMat.needsUpdate = true;
        tickerTextures.push(tex);
      },
      undefined,
      () => {},
    );

    const tickerBand = new THREE.Mesh(
      new THREE.PlaneGeometry(8.4, 1.05),
      new THREE.MeshStandardMaterial({ color: 0x0d0a07, roughness: 0.35, metalness: 0.25 }),
    );
    tickerBand.position.set(0, 2.55, -6.96);
    scene.add(tickerBand);
    const tickerGlow = new THREE.PointLight(0xffc766, 4, 6, 2);
    tickerGlow.position.set(0, 2.4, -6.2);
    scene.add(tickerGlow);
    const tickerLoader = new THREE.TextureLoader();
    for (let i = 0; i < 8; i++) {
      const num = String(i + 1).padStart(2, "0");
      const logoMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9 });
      const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.26), logoMat);
      logo.position.set(-3.5 + i * 1.0, 2.55, -6.94);
      scene.add(logo);
      tickerLoader.load(
        "/media/framer-home/ticker-logo-" + num + ".png",
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          logoMat.map = tex;
          logoMat.needsUpdate = true;
          tickerTextures.push(tex);
        },
        undefined,
        () => {},
      );
    }

    // ---- Entry glide: camera steps in through the door, door shuts behind ----
    const ENTRY_MS = reducedMotion ? 0 : 2600;
    const REST_Z = 3.35;
    const START_Z = 10.5;
    const DOOR_OPEN = -1.35;
    let entryT = ENTRY_MS === 0 ? 1 : 0;
    if (entryT >= 1) {
      camera.position.set(0, 1.62, REST_Z);
      doorPivot.rotation.y = 0;
    } else {
      camera.position.set(0, 1.62, START_Z);
      doorPivot.rotation.y = DOOR_OPEN;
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
    let hovered: RoomPropId | null = null;
    let staticTick = 0;
    const start = performance.now();
    const clock = new THREE.Clock();

    const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

    const redrawStatic = () => {
      const { staticCtx, staticCanvas } = textures;
      staticCtx.fillStyle = "#7f96ad";
      staticCtx.fillRect(0, 0, staticCanvas.width, staticCanvas.height);
      for (let i = 0; i < 420; i++) {
        const l = Math.floor(Math.random() * 255);
        staticCtx.fillStyle = `rgb(${l},${l},${l})`;
        staticCtx.fillRect(
          Math.random() * staticCanvas.width,
          Math.random() * staticCanvas.height,
          2,
          1,
        );
      }
      textures.staticTex.needsUpdate = true;
    };
    redrawStatic();

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    function pickProp(clientX: number, clientY: number): RoomPropId | null {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(propMeshes, false);
      return hits.length ? ((hits[0].object.userData.propId as RoomPropId) ?? null) : null;
    }

    function activateProp(id: RoomPropId) {
      const meta = ROOM_PROPS[id];
      if (meta.action === "mochi") {
        window.dispatchEvent(new CustomEvent("radarme:open-mochi"));
      }
      if (meta.action === "audio") {
        studioAudio.nextTrack(1);
      }
      if (meta.to) {
        void navigateRef.current({ to: meta.to });
      }
      if (meta.externalUrl) {
        window.location.assign(meta.externalUrl);
      }
    }

    const applyHover = (id: RoomPropId | null) => {
      if (id === hovered) return;
      if (hovered) propGroups[hovered]?.scale.setScalar(1);
      hovered = id;
      if (hovered) propGroups[hovered]?.scale.setScalar(1.04);
      renderer.domElement.style.cursor = hovered ? "pointer" : "";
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
        targetYaw = Math.max(-1.05, Math.min(1.05, targetYaw - dx * 0.0026));
        targetPitch = Math.max(-0.3, Math.min(0.45, targetPitch + dy * 0.002));
      } else if (entryDone) {
        applyHover(pickProp(e.clientX, e.clientY));
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      const stationary =
        Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY) < 8 && moved < 12;
      if (entryDone && stationary) {
        const id = pickProp(e.clientX, e.clientY);
        if (id) activateProp(id);
      }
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
    window.addEventListener("resize", onResize);
    domEl.addEventListener("webglcontextlost", onContextLost);

    const tick = () => {
      if (disposed) return;
      frameId = requestAnimationFrame(tick);
      const dt = Math.min(0.08, Math.max(0.001, clock.getDelta()));
      const now = performance.now();

      if (!entryDone) {
        entryT = Math.min(1, (now - start) / ENTRY_MS);
        const e = easeInOut(entryT);
        camera.position.z = lerp(START_Z, REST_Z, e);
        const closeT = clamp01((entryT - 0.42) / 0.58);
        doorPivot.rotation.y = DOOR_OPEN * (1 - closeT);
        if (entryT >= 1) entryDone = true;
      }

      const k = 1 - Math.exp(-7.5 * dt);
      yaw += (targetYaw - yaw) * k;
      pitch += (targetPitch - pitch) * k;
      camera.rotation.set(pitch, yaw, 0);

      staticTick++;
      if (!reducedMotion && staticTick % 3 === 0) redrawStatic();
      if (reducedMotion && staticTick % 60 === 0) redrawStatic();
      if (!reducedMotion) {
        const t = (now - start) / 1000;
        (lavaBody.material as THREE.MeshStandardMaterial).emissiveIntensity =
          1.25 + Math.sin(t * 1.7) * 0.25;
      }

      renderer.render(scene, camera);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      domEl.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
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
      textures.wallTex.dispose();
      textures.floorTex.dispose();
      textures.rugTex.dispose();
      textures.staticTex.dispose();
      textures.portraitTex.dispose();
      for (const t of tickerTextures) t.dispose();
      renderer.dispose();
      container.innerHTML = "";
    };
  }, []);

  return (
    <section
      aria-label="The RADARRoom"
      className="fixed inset-0 overflow-hidden bg-[#070503] select-none"
      data-testid="radarroom-gl-stage"
    >
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
        data-testid="radarroom-gl-canvas"
      />

      {/* Keyboard-accessible room elements — never visible on screen */}
      <nav className="sr-only" aria-label="RADARRoom elements">
        {PROP_IDS.map((id) => {
          const meta = ROOM_PROPS[id];
          return meta.to ? (
            <a key={id} href={meta.to}>
              {meta.label}
            </a>
          ) : (
            <button
              key={id}
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("radarme:open-mochi"))}
            >
              {meta.label}
            </button>
          );
        })}
      </nav>
    </section>
  );
}
