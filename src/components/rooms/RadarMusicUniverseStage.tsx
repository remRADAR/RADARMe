import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { ArrowUpRight } from "lucide-react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ROOMS } from "@/config/environment";
import { actionState } from "@/lib/roomActions";
import { useAuth } from "@/lib/auth";
import {
  CELESTIAL_WAYPOINTS,
  generateStarCatalog,
  ndcToSafeScreen,
  sphericalWaypointToCartesian,
  type CelestialWaypoint,
} from "@/lib/universeMath";
import { createLunarUniverseTexturesAsync, createQuickUniverseTextures } from "./universeTextures";

const radarmusicRoom = ROOMS.radarmusic;
void radarmusicRoom;

/**
 * The stars ARE this room's destinations.
 *
 * Each waypoint id is the id of a destination the registry already declares
 * for Room 02, so the star's target and its availability come from the
 * registry rather than from a second hardcoded list. A star whose destination
 * is `pending` (or needs a sign-in) is not a live link — the same rule the
 * Room Shell's action bar applies, applied here because this room renders its
 * own furniture.
 */
function resolveStarDestination(waypointId: string) {
  return radarmusicRoom.destinations.find((d) => d.id === waypointId) ?? null;
}

const _projVec = new THREE.Vector3();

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

function baseCameraZ(width: number, height: number): number {
  const aspect = width / Math.max(1, height);
  return aspect < 0.78 ? 14.6 : 10.6;
}

/**
 * The star itself — a pinpoint locked onto the 3D coordinate.
 *
 * Extracted so the live and unavailable branches render the identical mark:
 * the universe's look must not change with a destination's status.
 */
function StarCore({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={`rounded-full transition-all ${
        isActive
          ? "h-2 w-2 bg-white opacity-100 shadow-[0_0_14px_4px_rgba(191,219,254,0.85)]"
          : "h-1.5 w-1.5 bg-white/90 opacity-70 shadow-[0_0_8px_2px_rgba(255,255,255,0.4)] group-hover:opacity-100"
      }`}
    />
  );
}

/** The title, as a coordinate label on the star — the universe's only text. */
function StarLabel({ isActive, children }: { isActive: boolean; children: React.ReactNode }) {
  return (
    <span
      className={`whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.22em] transition-colors ${
        isActive ? "text-white" : "text-white/60 group-hover:text-white/90"
      }`}
    >
      {children}
    </span>
  );
}

export function RadarMusicUniverseStage() {
  return (
    <ErrorBoundary
      fallback={
        <section
          aria-label="RADARMusic Parallel Universe"
          className="radar-visual-stage radarmusic-galaxy-stage fixed inset-0 grid place-items-center bg-[#02040a] p-6 text-white"
          data-testid="radarmusic-universe-stage"
        >
          <div className="max-w-md rounded-2xl border border-white/15 bg-[#070b14] p-6 text-center">
            <h1 className="font-display text-xl font-semibold">RADARMusic Parallel Universe</h1>
            <p className="mt-2 text-sm text-white/75">
              Unable to initialize the 3D celestial renderer on this device. Select a destination
              below to explore RADARMusic directly.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {CELESTIAL_WAYPOINTS.map((wp) => (
                <a
                  key={wp.id}
                  href={wp.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/20"
                >
                  {wp.label}
                  <ArrowUpRight size={12} aria-hidden />
                </a>
              ))}
            </div>
          </div>
        </section>
      }
    >
      <RadarMusicUniverseCanvas />
    </ErrorBoundary>
  );
}

function RadarMusicUniverseCanvas() {
  const { session } = useAuth();
  const signedIn = !!session;
  const mountRef = useRef<HTMLDivElement | null>(null);
  const waypointElRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [activeStarId, setActiveStarId] = useState<string>(CELESTIAL_WAYPOINTS[0].id);
  const activeStarIdRef = useRef<string>(CELESTIAL_WAYPOINTS[0].id);
  const requestRenderRef = useRef<(() => void) | null>(null);

  const activeStar: CelestialWaypoint =
    CELESTIAL_WAYPOINTS.find((s) => s.id === activeStarId) ?? CELESTIAL_WAYPOINTS[0];

  const handleSelectStar = (id: string) => {
    activeStarIdRef.current = id;
    setActiveStarId(id);
    requestRenderRef.current?.();
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const initCamZ = baseCameraZ(width, height);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x02040a);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 260);
    camera.position.set(0, 0.12, initCamZ);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: "high-performance",
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
    // Paint with the cheap texture set first so the canvas is on screen in
    // milliseconds; the real lunar geology is swapped in below, off the
    // critical path. Generating it synchronously here was a single ~7s long
    // task on a mid-range phone, which is what made the room look dead.
    const textures = createQuickUniverseTextures(maxAnisotropy);

    // 0. Subtle Deep-Space Milky Way Celestial Sky Dome
    const skyGeo = new THREE.SphereGeometry(120, 32, 24);
    const skyMat = new THREE.MeshBasicMaterial({
      map: textures.skyDome,
      side: THREE.BackSide,
      depthWrite: false,
    });
    const skyDomeMesh = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDomeMesh);

    // 1. Photorealistic 3D Geological Lunar Sphere (sharp limb against space, zero aura ring)
    const moonGeo = new THREE.SphereGeometry(1.98, 72, 48);
    const moonMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.albedo,
      bumpMap: textures.bump,
      bumpScale: 0.068,
      roughnessMap: textures.roughness,
      roughness: 0.94,
      metalness: 0.0,
    });
    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
    moonMesh.rotation.y = -Math.PI * 0.5;
    moonMesh.rotation.z = 0.05;
    scene.add(moonMesh);

    // Solar terminator directional light + subtle cool Earthshine fill
    const solarLight = new THREE.DirectionalLight(0xf8f9ff, 3.3);
    solarLight.position.set(11, 3.8, 7.2);
    scene.add(solarLight);

    const earthshineFill = new THREE.HemisphereLight(0x5e7da4, 0x02040a, 0.24);
    scene.add(earthshineFill);

    const rimLight = new THREE.DirectionalLight(0x7494be, 0.18);
    rimLight.position.set(-9, -2.5, -6);
    scene.add(rimLight);

    // 2. Real Astronomical Multi-Magnitude Starfield (3 apparent magnitude bands)
    const faintCatalog = generateStarCatalog(2100, 19690720);
    const faintGeo = new THREE.BufferGeometry();
    faintGeo.setAttribute("position", new THREE.BufferAttribute(faintCatalog.positions, 3));
    faintGeo.setAttribute("color", new THREE.BufferAttribute(faintCatalog.colors, 3));
    const faintMat = new THREE.PointsMaterial({
      size: 0.48,
      sizeAttenuation: true,
      map: textures.starSprite,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    scene.add(new THREE.Points(faintGeo, faintMat));

    const midCatalog = generateStarCatalog(420, 448812);
    const midGeo = new THREE.BufferGeometry();
    midGeo.setAttribute("position", new THREE.BufferAttribute(midCatalog.positions, 3));
    midGeo.setAttribute("color", new THREE.BufferAttribute(midCatalog.colors, 3));
    const midMat = new THREE.PointsMaterial({
      size: 0.82,
      sizeAttenuation: true,
      map: textures.starSprite,
      vertexColors: true,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    scene.add(new THREE.Points(midGeo, midMat));

    const brightCatalog = generateStarCatalog(85, 774411);
    const brightGeo = new THREE.BufferGeometry();
    brightGeo.setAttribute("position", new THREE.BufferAttribute(brightCatalog.positions, 3));
    brightGeo.setAttribute("color", new THREE.BufferAttribute(brightCatalog.colors, 3));
    const brightMat = new THREE.PointsMaterial({
      size: 1.25,
      sizeAttenuation: true,
      map: textures.starSprite,
      vertexColors: true,
      transparent: true,
      opacity: 1.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    scene.add(new THREE.Points(brightGeo, brightMat));

    // 3. Five Real Celestial Beacon Stars + Subtle Astrometric Sightlines
    const waypointWorld = new Map<string, THREE.Vector3>();
    const beaconSprites: Record<string, THREE.Sprite> = {};
    const sightLines: Record<string, THREE.Line> = {};

    const beaconGeo = new THREE.SphereGeometry(0.048, 16, 12);
    const disposables: { dispose: () => void }[] = [
      skyGeo,
      skyMat,
      moonGeo,
      moonMat,
      faintGeo,
      faintMat,
      midGeo,
      midMat,
      brightGeo,
      brightMat,
      beaconGeo,
    ];

    for (const wp of CELESTIAL_WAYPOINTS) {
      const pos = sphericalWaypointToCartesian(wp.azimuthDeg, wp.elevationDeg, wp.radius);
      const vec = new THREE.Vector3(pos.x, pos.y, pos.z);
      waypointWorld.set(wp.id, vec);

      const coreMat = new THREE.MeshBasicMaterial({ color: wp.spectralHex });
      const core = new THREE.Mesh(beaconGeo, coreMat);
      core.position.copy(vec);
      scene.add(core);
      disposables.push(coreMat);

      const haloMat = new THREE.SpriteMaterial({
        map: textures.starSprite,
        color: wp.spectralHex,
        transparent: true,
        opacity: wp.id === activeStarIdRef.current ? 0.98 : 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Sprite(haloMat);
      halo.position.copy(vec);
      const scale = wp.id === activeStarIdRef.current ? 0.92 : 0.56;
      halo.scale.set(scale, scale, 1);
      scene.add(halo);
      beaconSprites[wp.id] = halo;
      disposables.push(haloMat);

      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        vec.clone().normalize().multiplyScalar(2.14),
        vec.clone().multiplyScalar(0.96),
      ]);
      const lineMat = new THREE.LineBasicMaterial({
        color: wp.spectralHex,
        transparent: true,
        opacity: wp.id === activeStarIdRef.current ? 0.34 : 0.06,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      scene.add(line);
      sightLines[wp.id] = line;
      disposables.push(lineGeo, lineMat);
    }

    let targetYaw = 0;
    let targetPitch = 0;
    let currentYaw = 0;
    let currentPitch = 0;
    let targetCamZ = initCamZ;
    let currentCamZ = initCamZ;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastClock = performance.now();

    const syncWaypointOverlayPositions = () => {
      const vw = container.clientWidth || window.innerWidth;
      const vh = container.clientHeight || window.innerHeight;
      camera.updateMatrixWorld();
      for (const wp of CELESTIAL_WAYPOINTS) {
        const el = waypointElRefs.current[wp.id];
        const worldPos = waypointWorld.get(wp.id);
        if (!el || !worldPos) continue;
        _projVec.copy(worldPos).project(camera);
        const screen = ndcToSafeScreen(_projVec.x, _projVec.y, _projVec.z, vw, vh);
        // Anchor the star core (not the label) on the projected coordinate.
        el.style.transform = `translate3d(${screen.xPx.toFixed(1)}px, ${screen.yPx.toFixed(1)}px, 0) translate(-50%, -6px)`;
        el.style.opacity = screen.visible ? "1" : "0";
        el.style.pointerEvents = screen.visible ? "auto" : "none";

        const isSel = activeStarIdRef.current === wp.id;
        const halo = beaconSprites[wp.id];
        const line = sightLines[wp.id];
        if (halo) {
          const s = isSel ? 0.92 : 0.56;
          halo.scale.set(s, s, 1);
          halo.material.opacity = isSel ? 0.98 : 0.8;
        }
        if (line) {
          (line.material as THREE.LineBasicMaterial).opacity = isSel ? 0.34 : 0.06;
        }
      }
    };

    function afterDraw(cb: () => void) {
      if (disposed) return;
      try {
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
            frameId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 8);
      } catch {
        frameId = window.setTimeout(cb, 80);
      }
    }

    const applyCameraAndRender = (dt: number) => {
      const k = 1 - Math.exp(-7.5 * dt);
      currentYaw += (targetYaw - currentYaw) * k;
      currentPitch += (targetPitch - currentPitch) * k;
      currentCamZ += (targetCamZ - currentCamZ) * k;

      const cosP = Math.cos(currentPitch);
      camera.position.set(
        currentCamZ * cosP * Math.sin(currentYaw),
        0.12 + currentCamZ * Math.sin(currentPitch),
        currentCamZ * cosP * Math.cos(currentYaw),
      );
      camera.lookAt(0, 0, 0);

      if (!reducedMotion && !isSoftwareGl) {
        moonMesh.rotation.y += dt * 0.022;
      }

      syncWaypointOverlayPositions();
      renderer.render(scene, camera);

      const unsettled =
        Math.abs(targetYaw - currentYaw) > 0.0005 ||
        Math.abs(targetPitch - currentPitch) > 0.0005 ||
        Math.abs(targetCamZ - currentCamZ) > 0.002;
      return unsettled;
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.08, Math.max(0.001, (now - lastClock) / 1000));
        lastClock = now;

        const unsettled = applyCameraAndRender(dt);
        const done = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || unsettled || (!isSoftwareGl && !reducedMotion))) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    requestRenderRef.current = requestRender;

    applyCameraAndRender(0.016);
    if (!isSoftwareGl && !reducedMotion) {
      requestRender();
    }

    /**
     * Upgrade the placeholder moon to the real geological texture.
     *
     * Runs after the first frame is already on screen, in yielding slices, so
     * it never blocks input or the render loop. The old textures are disposed
     * only once the new ones are live, and the swap is skipped entirely if the
     * stage unmounted while the work was in flight.
     */
    const upgradeSignal = { aborted: false };
    void createLunarUniverseTexturesAsync(maxAnisotropy, upgradeSignal)
      .then((full) => {
        if (disposed) {
          full.dispose();
          return;
        }
        moonMat.map = full.albedo;
        moonMat.bumpMap = full.bump;
        moonMat.roughnessMap = full.roughness;
        moonMat.needsUpdate = true;
        skyMat.map = full.skyDome;
        skyMat.needsUpdate = true;
        // The star sprite is shared by three PointsMaterials and five sprites.
        for (const mat of [faintMat, midMat, brightMat]) {
          mat.map = full.starSprite;
          mat.needsUpdate = true;
        }
        for (const halo of Object.values(beaconSprites)) {
          halo.material.map = full.starSprite;
          halo.material.needsUpdate = true;
        }
        textures.dispose();
        requestRender();
      })
      .catch(() => {
        // Aborted on unmount, or generation failed: the placeholder moon is a
        // perfectly good fallback, so there is nothing to recover from.
      });

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetYaw = Math.max(-0.55, Math.min(0.55, targetYaw - dx * 0.0028));
      targetPitch = Math.max(-0.34, Math.min(0.34, targetPitch + dy * 0.0024));
      requestRender();
    };

    const onPointerUp = () => {
      dragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      targetCamZ = Math.max(7.2, Math.min(16.5, targetCamZ + e.deltaY * 0.003));
      requestRender();
    };

    const onResize = () => {
      if (disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      targetCamZ = baseCameraZ(w, h);
      requestRender();
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    };

    const domEl = renderer.domElement;
    domEl.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    domEl.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("resize", onResize);
    domEl.addEventListener("webglcontextlost", onContextLost);

    return () => {
      disposed = true;
      upgradeSignal.aborted = true;
      requestRenderRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      domEl.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      domEl.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", onResize);
      domEl.removeEventListener("webglcontextlost", onContextLost);
      for (const d of disposables) d.dispose();
      textures.dispose();
      renderer.dispose();
      container.innerHTML = "";
    };
  }, []);

  return (
    <section
      aria-label="RADARMusic Parallel Universe"
      className="radar-visual-stage radarmusic-galaxy-stage fixed inset-0 overflow-hidden bg-[#02040a] text-white select-none"
      data-testid="radarmusic-universe-stage"
    >
      {/* Dedicated empty Three.js WebGL mount */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
        data-testid="radarmusic-galaxy-canvas"
      />

      {/*
        NO WRITE-UPS.
        The universe carries no title block, no room label, no description.
        The only text on the page is the four destination titles, and they sit
        ON their stars as coordinates — not in a header, not in a console.
      */}

      {/* Four Real Celestial Star Waypoints projected directly onto WebGL star coordinates */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {CELESTIAL_WAYPOINTS.map((star) => {
          const isActive = activeStar.id === star.id;
          const dest = resolveStarDestination(star.id);
          const state = dest ? actionState(dest, signedIn) : "pending";
          const href = dest?.externalUrl ?? dest?.to ?? star.href;
          const isLive = state === "live" || state === "foundation";
          return (
            <div
              key={star.id}
              ref={(el) => {
                waypointElRefs.current[star.id] = el;
              }}
              className="pointer-events-auto absolute left-0 top-0"
              style={{
                transform: "translate3d(-9999px, -9999px, 0)",
                opacity: 0,
              }}
            >
              {isLive ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onMouseEnter={() => handleSelectStar(star.id)}
                  onFocus={() => handleSelectStar(star.id)}
                  aria-label={
                    dest?.description ? `${star.label} — ${dest.description}` : star.label
                  }
                  data-testid={`galaxy-star-${star.id}`}
                  data-star-state={state}
                  className="group flex flex-col items-center gap-1.5 transition-transform duration-200 hover:scale-105 focus-visible:scale-105"
                >
                  <StarCore isActive={isActive} />
                  <StarLabel isActive={isActive}>{star.label}</StarLabel>
                </a>
              ) : (
                /*
                 * A star whose destination is not available is not a link.
                 * It keeps its coordinate and its title — the universe's only
                 * text — but it cannot be clicked, and the reason is its
                 * accessible name.
                 */
                <span
                  onMouseEnter={() => handleSelectStar(star.id)}
                  aria-label={`${star.label} — not available${dest?.note ? `: ${dest.note}` : ""}`}
                  aria-disabled="true"
                  data-testid={`galaxy-star-${star.id}`}
                  data-star-state={state}
                  className="flex cursor-not-allowed flex-col items-center gap-1.5 opacity-45"
                >
                  <StarCore isActive={false} />
                  <StarLabel isActive={false}>{star.label}</StarLabel>
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Tiny photo navigation emblem — the only control left on the universe, kept small */}
      <a
        href={activeStar.href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open ${activeStar.label}`}
        data-testid="radarmusic-universe-emblem"
        className="pointer-events-auto fixed bottom-[148px] left-3 z-10 sm:bottom-5 sm:left-5"
      >
        <img
          src="/media/radarmusic/radar-moon-ticker.png"
          alt=""
          className="h-7 w-7 rounded-full border border-white/15 object-cover opacity-80 transition hover:opacity-100 sm:h-8 sm:w-8"
          decoding="sync"
          loading="eager"
        />
      </a>
    </section>
  );
}
