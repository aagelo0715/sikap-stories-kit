// PHASE 1 · REUSABLE REMOTION + THREE.JS FILM STAGE RENDERER
// Renders ANY validated FilmSpec using one shared real-time Three.js + Remotion engine.
// Handles environment mounting, cinematic lighting, character rigs (2D-card/3D-skeleton + dynamic face shade),
// held props attached to solved IK hands, optional VFX, GPU adapter verification, and captions.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { buildCharacter, disposeCharacter, type Env } from "../kit/character/build";
import { applySiteLight } from "../kit/character/paint";
import { addSkeletonOverlay, skeletonDebugDefault } from "../kit/character/debug";
import type { FilmSpec, ShotSpec } from "./schema";
import { evaluateFilmFrame } from "./film_engine";
import { buildFilipinoClassroom, type ClassroomRig } from "./environment/filipino_classroom";
import { buildInteractivePropMesh, type PropMeshHandle } from "./interaction/prop_runtime";
import { LIGHTING_PRESETS, mountCinematicLighting, type CinematicLightRig } from "./lighting/presets";
import { defaultCharacterRegistry } from "./characters/registry";
import { BrandedTitleCard, createVfx3dSystem, VfxOverlay2D, type Vfx3dSystem } from "./vfx/effects";
import { GPU_PROFILES, inspectWebGlAdapter } from "./gpu/profile";
import { CenteredCaptions } from "../kit/Captions";
import { LightweightBokehOverlay } from "../kit/dof_bokeh";
import type { V3 } from "../kit/character/skeleton";

export type FilmStageProps = {
  film: FilmSpec;
  captions?: boolean;
  skeleton?: boolean;
  /** If true, throws if ANGLE silently fell back to software rendering (SwiftShader). */
  requireHardwareGpu?: boolean;
};

interface MountedShotRig {
  classroom: ClassroomRig | null;
  lighting: CinematicLightRig;
  charsGroup: THREE.Group;
  propsGroup: THREE.Group;
  propMeshes: Map<string, PropMeshHandle>;
  vfx3d: Vfx3dSystem;
  dispose: () => void;
}

const ShotCanvasInner: React.FC<{
  film: FilmSpec;
  shot: ShotSpec;
  globalFrame: number;
  skeleton: boolean;
  requireHardwareGpu: boolean;
}> = ({ film, shot, globalFrame, skeleton, requireHardwareGpu }) => {
  const { camera, scene, gl, advance, invalidate } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const profile = GPU_PROFILES[shot.qualityProfile ?? film.qualityProfile];
  const evalFrame = useMemo(() => evaluateFilmFrame(film, globalFrame), [film, globalFrame]);

  // Build shot rig SYNCHRONOUSLY inside useMemo (matching PirateShip.tsx) so camera, props,
  // environment, lighting, and characters are ready BEFORE the very first advance() frame!
  const rig = useMemo<MountedShotRig>(() => {
    const adapter = inspectWebGlAdapter(gl);
    if (typeof window !== "undefined") {
      (window as unknown as { __FILM_ENGINE_GPU__?: unknown }).__FILM_ENGINE_GPU__ = adapter;
    }
    if (requireHardwareGpu && adapter.isSoftwareFallback) {
      throw new Error(`GPU hardware verification failed: detected software renderer (${adapter.unmaskedRenderer})`);
    }

    const classroom =
      shot.environment === "filipino_classroom" || shot.environment === "filipino_courtyard"
        ? buildFilipinoClassroom({ textureSize: profile.maxTextureSize, ink: true })
        : null;
    if (classroom) scene.add(classroom.root);

    const lighting = mountCinematicLighting(scene, gl, shot.lighting, { shadowMapSize: profile.shadowMapSize });

    const charsGroup = new THREE.Group();
    charsGroup.name = "film_characters";
    charsGroup.scale.setScalar(film.dScale || 0.5);
    scene.add(charsGroup);

    const propsGroup = new THREE.Group();
    propsGroup.name = "film_props";
    const propMeshes = new Map<string, PropMeshHandle>();
    for (const p of shot.props) {
      const handle = buildInteractivePropMesh(p);
      propsGroup.add(handle.group);
      propMeshes.set(p.id, handle);
    }
    scene.add(propsGroup);

    const vfx3d = createVfx3dSystem(profile.maxVfxParticles);
    scene.add(vfx3d.group);

    return {
      classroom,
      lighting,
      charsGroup,
      propsGroup,
      propMeshes,
      vfx3d,
      dispose: () => {
        if (classroom) {
          scene.remove(classroom.root);
          classroom.dispose();
        }
        lighting.dispose();
        scene.remove(charsGroup, propsGroup, vfx3d.group);
        for (const pm of propMeshes.values()) pm.dispose();
        vfx3d.dispose();
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, gl, shot.shotId, shot.environment, shot.lighting, profile.id]);

  // Hold render until HDRI environment map has loaded, then advance WebGL frame
  const [readyHandle] = useState(() => delayRender(`film-engine:${shot.shotId}`));
  const clearedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await rig.lighting.loadHdri(staticFile);
      } catch {
        // Offline / missing HDRI fallback already active
      }
      if (!cancelled) {
        advance(performance.now());
        requestAnimationFrame(() => {
          advance(performance.now());
          if (!clearedRef.current) {
            clearedRef.current = true;
            continueRender(readyHandle);
          }
        });
      }
    })();
    return () => {
      cancelled = true;
      rig.dispose();
    };
  }, [rig, readyHandle, advance]);

  // Apply deterministic per-frame camera, environment, lighting, and prop transforms synchronously
  if (evalFrame.camera) {
    rig.classroom?.update(evalFrame.localFrame, film.fps);

    const c = evalFrame.camera;
    const cp = new THREE.Vector3(...c.pos);
    const tp = new THREE.Vector3(...c.target);
    const fwd = tp.clone().sub(cp).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyAxisAngle(fwd, THREE.MathUtils.degToRad(c.roll));
    cam.position.copy(cp);
    cam.up.copy(up);
    cam.lookAt(tp);
    cam.fov = c.fov;
    cam.near = 0.05;
    cam.far = 250;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();

    rig.lighting.update(cam, evalFrame.localFrame, shot.lightingOverrides);

    for (const [propId, pState] of evalFrame.props) {
      const handle = rig.propMeshes.get(propId);
      if (!handle) continue;
      handle.group.position.set(...pState.pos);
      handle.group.rotation.set(...pState.rot);
      handle.group.scale.setScalar(pState.scale);
      handle.setOpenAmount(pState.openAmount);
    }
  }

  // Rebuild 2D-card/3D-skeleton characters & VFX cleanly each frame with explicit GPU disposal
  useLayoutEffect(() => {
    if (!evalFrame.camera) return;
    const preset = LIGHTING_PRESETS[shot.lighting];
    const camD = rig.charsGroup.worldToLocal(cam.position.clone());
    const keyDir = rig.lighting.kitLight.sunDir;
    const env: Env = {
      cam: [camD.x, camD.y, camD.z],
      light: [keyDir.x, keyDir.y, keyDir.z],
      ground: 0,
      shadow: preset.characterSite.shadowColor,
      shadowStrength: preset.characterSite.shadowStrength,
      shadowLength: preset.characterSite.shadowLength,
      site: { color: preset.characterSite.color, ambient: preset.characterSite.ambient },
    };

    const built: THREE.Group[] = [];
    const charHeads = new Map<string, V3>();
    for (const [charId, cf] of evalFrame.characters) {
      const style = defaultCharacterRegistry.resolveStyle(charId, cf.wardrobeId);
      const g = buildCharacter(cf.pose, style, env);
      if (skeleton) addSkeletonOverlay(g);
      applySiteLight(g, { color: preset.characterSite.color, ambient: preset.characterSite.ambient });
      rig.charsGroup.add(g);
      built.push(g);
      charHeads.set(charId, cf.worldHead);
    }

    rig.vfx3d.update(evalFrame.localFrame, shot.vfx ?? [], charHeads);
    invalidate();
    return () => {
      for (const g of built) {
        rig.charsGroup.remove(g);
        disposeCharacter(g);
      }
    };
  });

  return null;
};

const WordCaptions: React.FC<{ localFrame: number; words: { t: string; f0: number; f1: number }[] }> = ({ localFrame, words }) => {
  if (!words.length) return null;
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 490, pointerEvents: "none" }}>
      <div
        style={{
          maxWidth: 920,
          textAlign: "center",
          fontFamily: "Arial Black, Arial, sans-serif",
          fontSize: 70,
          lineHeight: 1.15,
          fontWeight: 900,
          textTransform: "uppercase",
        }}
      >
        {words.map((w, i) => {
          const active = localFrame >= w.f0 && localFrame < w.f1 + 2;
          const shown = localFrame >= w.f0;
          return (
            <span
              key={i}
              style={{
                color: active ? "#FFD23A" : "#FFFFFF",
                opacity: shown ? 1 : 0,
                WebkitTextStroke: "9px #1A1212",
                paintOrder: "stroke",
                marginRight: 20,
                display: "inline-block",
                transform: `scale(${active ? 1.07 : 1})`,
              }}
            >
              {w.t}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const FilmStage: React.FC<FilmStageProps> = ({ film, captions, skeleton, requireHardwareGpu = false }) => {
  const globalFrame = useCurrentFrame();
  const evalFrame = useMemo(() => evaluateFilmFrame(film, globalFrame), [film, globalFrame]);

  if (evalFrame.segment === "intro" && film.intro?.enabled) {
    return <BrandedTitleCard spec={film.intro} localFrame={evalFrame.localFrame} />;
  }
  if (evalFrame.segment === "outro" && film.outro?.enabled) {
    return <BrandedTitleCard spec={film.outro} localFrame={evalFrame.localFrame} />;
  }
  if (!evalFrame.shot) {
    return <AbsoluteFill style={{ backgroundColor: "#141820" }} />;
  }

  const shot = evalFrame.shot;
  const lightPreset = LIGHTING_PRESETS[shot.lighting];
  const showCaptions = captions ?? film.captions ?? false;

  return (
    <AbsoluteFill style={{ backgroundColor: lightPreset.bgColor }}>
      <ThreeCanvas
        key={shot.shotId}
        width={film.width}
        height={film.height}
        shadows
        gl={{ antialias: true, stencil: false, powerPreference: "high-performance" }}
        camera={{ fov: 50, near: 0.05, far: 250 }}
      >
        <ShotCanvasInner
          film={film}
          shot={shot}
          globalFrame={globalFrame}
          skeleton={skeleton ?? skeletonDebugDefault()}
          requireHardwareGpu={requireHardwareGpu}
        />
      </ThreeCanvas>
      <LightweightBokehOverlay frame={evalFrame.localFrame} strength={0.28} vignette={0.20} />
      <VfxOverlay2D frame={evalFrame.localFrame} cues={shot.vfx ?? []} />
      {showCaptions && <CenteredCaptions frame={evalFrame.localFrame} lines={[evalFrame.activeDialogueWords]} yFrac={0.70} fontSize={74} />}
    </AbsoluteFill>
  );
};
