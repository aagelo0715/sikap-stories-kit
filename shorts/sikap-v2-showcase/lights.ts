// sikap-v2-showcase · CINEMA FILMIC LIGHTING RIG (Upgrades 2 & 3)
// Real PMREM-filtered Poly Haven HDRI wired to BOTH scene.environment (IBL 0.78–0.85) AND crisp scene.background sky dome!
// Warm golden-hour directional sunlight (#FFE2B0, 2048 PCFSoftShadowMap, 1 shadow caster) + warm bounce + cool sky fill.
import * as THREE from "three";
import { mountLight, palette, setSky, type Light } from "../../kit/light";
import { applyAnimeRimShift, type AnimeModeState } from "../../kit/anime_mode";
import type { SiteLight } from "../../kit/character/paint";

export interface ShowcaseLights {
  kitLight: Light;
  bounceLight: THREE.PointLight;
  fillLight: THREE.PointLight;
  load: (resolveStaticFile: (p: string) => string) => Promise<void>;
  update: (cam: THREE.PerspectiveCamera, mode: "meadow" | "workshop", anime: AnimeModeState) => {
    keyDir: [number, number, number];
    site: SiteLight;
    shadowColor: string;
    shadowStrength: number;
    shadowLength: number;
  };
}

export function mountShowcaseLights(scene: THREE.Scene, gl: THREE.WebGLRenderer): ShowcaseLights {
  const pal = palette("#FAF2E4", "#556882", "#C6412E");
  const kitLight = mountLight(scene, gl, pal, {
    sun: [-0.72, 0.56, 0.42],
    warm: "#FFE2B0",
    strength: 3.15,
    fill: 0.78,
    map: 2048,
    soft: 1.8,
    skyCol: "#CFE4FF",
    groundCol: "#E8C396",
    exposure: 1.02,
    toneMapping: THREE.ACESFilmicToneMapping,
  });

  // Strategically placed non-shadow-casting warm timber bounce & cool sky fill (1 shadow caster total!)
  const bounceLight = new THREE.PointLight("#F4C488", 0.85, 9.0, 1.6);
  bounceLight.position.set(0.25, 0.55, 0.25);
  bounceLight.castShadow = false;
  scene.add(bounceLight);

  const fillLight = new THREE.PointLight("#B8D6FA", 0.45, 10.0, 1.6);
  fillLight.position.set(2.4, 2.35, 1.5);
  fillLight.castShadow = false;
  scene.add(fillLight);

  scene.fog = new THREE.Fog("#D4E7F5", 14, 44);
  let hdriSkyTex: THREE.Texture | null = null;

  const load = async (resolveStaticFile: (p: string) => string) => {
    try {
      const res = await setSky(scene, gl, resolveStaticFile("sky/kloppenheim_06_puresky_2k.hdr"), kitLight.sunDir, {
        env: 0.82,     // Real PBR reflections on brass, steel axe head, glass & varnished wood!
        bg: 1.02,      // Crisp real Poly Haven photo sky dome in meadow & outside workshop windows!
        blur: 0.0,
        envCap: 3.2,
      });
      hdriSkyTex = res.tex;
    } catch {
      scene.background = new THREE.Color("#BFDDF6");
    }
  };

  const update = (cam: THREE.PerspectiveCamera, mode: "meadow" | "workshop", anime: AnimeModeState) => {
    const isMeadow = mode === "meadow";
    const baseSun = isMeadow
      ? new THREE.Vector3(-0.52, 0.64, 0.56).normalize()
      : new THREE.Vector3(-0.76, 0.54, 0.36).normalize();
    kitLight.move(baseSun);
    kitLight.fit(cam, isMeadow ? 18 : 11, isMeadow ? 8 : 4.2);

    const baseIntensity = isMeadow ? 3.25 : 3.15;
    applyAnimeRimShift(kitLight.sun, "#FFE2B0", baseIntensity, anime);

    kitLight.sky.intensity = anime.active ? 0.50 : isMeadow ? 0.92 : 0.76;
    bounceLight.visible = !isMeadow;
    fillLight.visible = !isMeadow;

    // Keep real Poly Haven HDRI sky dome & PMREM IBL active in BOTH places!
    if (hdriSkyTex) {
      scene.background = hdriSkyTex;
      scene.backgroundIntensity = isMeadow ? 1.02 : 1.18; // bright sunlit sky outside workshop windows!
      scene.backgroundBlurriness = 0.0;
    }
    scene.environmentIntensity = anime.active ? 0.48 : isMeadow ? 0.84 : 0.78;

    // Sky-tinted exponential atmospheric haze in Meadow (melts distant foothills & alpine tree-line naturally!)
    if (isMeadow) {
      if (!(scene.fog instanceof THREE.FogExp2)) {
        scene.fog = new THREE.FogExp2("#CDE2F4", 0.024);
      } else {
        scene.fog.color.set("#CDE2F4");
        scene.fog.density = 0.024;
      }
    } else {
      if (!(scene.fog instanceof THREE.Fog)) {
        scene.fog = new THREE.Fog(anime.active ? "#482628" : "#E8DDD0", 9, 28);
      } else {
        scene.fog.color.set(anime.active ? "#482628" : "#E8DDD0");
        scene.fog.near = 9;
        scene.fog.far = 28;
      }
    }

    const site: SiteLight = anime.active
      ? { color: "#FFE8C4", ambient: "#B48692", linearOutput: true }
      : isMeadow
        ? { color: "#FFF6E6", ambient: "#D4DCF0", linearOutput: true }
        : { color: "#FFF4E2", ambient: "#DFD2C8", linearOutput: true };

    return {
      keyDir: [baseSun.x, baseSun.y, baseSun.z] as [number, number, number],
      site,
      shadowColor: isMeadow ? "#26364E" : "#342219",
      shadowStrength: isMeadow ? 0.46 : 0.48,
      shadowLength: isMeadow ? 1.35 : 1.45,
    };
  };

  return { kitLight, bounceLight, fillLight, load, update };
}
