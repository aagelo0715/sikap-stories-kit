// sikap-v2-showcase · THE WORLD: Dual-Location Stage (Place A Sunlit Meadow + Place B Sunlit 3D Timber Workshop)
// + Real Hand-to-Prop Grip Attachment (kit/grip.ts) + ACES Filmic Lighting + Split-able "OLD KIT v1.0" Sign!
import * as THREE from "three";
import { staticFile } from "remotion";
import { texBase, texturesReady } from "../../kit/materials";
import { applySiteLight, type SiteLight } from "../../kit/character/paint";
import { attachPropToHand, attachPropTwoHands } from "../../kit/grip";
import { evaluateAnimeMode, type AnimeModeState } from "../../kit/anime_mode";
import { ramp } from "../../kit/character/motion";
import type { Joints } from "../../kit/character/skeleton";
import { buildSunlitMeadow } from "./meadow";
import { buildTimberWorkshop } from "./workshop";
import { buildBrassLantern, buildCraftsmanAxe, buildSplitOldKitSign } from "./props";
import { mountShowcaseLights } from "./lights";
import { ANIME_CLIMAX_CUE, ANIME_MINI_CUE, BEATS, D_SCALE, WORKSHOP_DIM } from "./layout";

export type ShowcaseWorld = ReturnType<typeof mountShowcaseWorld>;

export function isLanternHeld(F: number): boolean {
  return (F >= BEATS.lanternGrip && F < BEATS.sitCheck) || (F >= BEATS.montageGrip && F < BEATS.montageRoom);
}

export function isAxeHeld(F: number): boolean {
  return (
    (F >= BEATS.reachAxe && F < BEATS.montageStart) ||
    (F >= BEATS.montageAnime && F < BEATS.montageLock) ||
    F >= BEATS.taglineStart
  );
}

export function activeAnimeState(F: number): AnimeModeState {
  const c1 = evaluateAnimeMode(F, ANIME_CLIMAX_CUE);
  if (c1.active) return c1;
  return evaluateAnimeMode(F, ANIME_MINI_CUE);
}

export function mountShowcaseWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  texBase(staticFile("tex/"));
  gl.localClippingEnabled = true;

  const root = new THREE.Group();
  const lights = mountShowcaseLights(scene, gl);
  const meadow = buildSunlitMeadow();
  const workshop = buildTimberWorkshop(true);
  const lantern = buildBrassLantern();
  const axe = buildCraftsmanAxe(true);
  const splitSign = buildSplitOldKitSign();
  splitSign.group.position.set(...WORKSHOP_DIM.oldSignPos);

  root.add(meadow.group, workshop.group, lantern.group, axe, splitSign.group);

  // Characters group in D units (1 D = D_SCALE = 0.5 m)
  const chars = new THREE.Group();
  chars.scale.setScalar(D_SCALE);
  root.add(chars);

  scene.add(root);

  const load = async () => {
    await lights.load(staticFile);
    await texturesReady();
  };

  const update = (
    F: number,
    cam: THREE.PerspectiveCamera,
    joints: Joints,
    forceMode?: "meadow" | "workshop"
  ) => {
    const mode: "meadow" | "workshop" = forceMode ?? (F < BEATS.cabinSnap ? "meadow" : "workshop");
    const anime = activeAnimeState(F);

    meadow.group.visible = mode === "meadow";
    workshop.group.visible = mode === "workshop";

    if (mode === "meadow") {
      meadow.update(F);
    } else {
      const chestOpen01 = ramp(F, BEATS.chestOpen, BEATS.chestOpen + 16) * (1 - ramp(F, BEATS.sitCheck - 10, BEATS.sitCheck));
      const lockEngaged = F >= BEATS.montageLock + 18;
      const mugHop01 = F >= BEATS.swingImpact && F <= BEATS.swingImpact + 14 ? (F - BEATS.swingImpact) / 14 : 0;
      const snapGust = F >= BEATS.cabinSnap && F <= BEATS.cabinSnap + 20 ? 1 - (F - BEATS.cabinSnap) / 20 : 0;
      const swingGust = F >= BEATS.swingImpact && F <= BEATS.swingImpact + 22 ? 1 - (F - BEATS.swingImpact) / 22 : 0;
      workshop.update(F, {
        chestOpen01: F >= BEATS.montageStart && F < BEATS.montageSun ? 0.72 : chestOpen01,
        lockEngaged,
        mugHop01,
        windGust01: Math.max(snapGust, swingGust),
      });
    }

    // 1. Brass Lantern: inside chest before grip, then locked cleanly to right hand socket via kit/grip.ts!
    const showLantern =
      mode === "workshop" &&
      ((F >= BEATS.chestOpen && F < BEATS.sitCheck) || (F >= BEATS.montageGrip && F < BEATS.montageRoom));
    lantern.group.visible = showLantern;
    if (showLantern) {
      const held = isLanternHeld(F);
      lantern.update(F, true);
      if (held) {
        const sock = attachPropToHand(lantern.group, joints, "R", { dScale: D_SCALE, offset: [0, 0, 0] });
        // Keep bail handle locked 0.0 mm to hand socket while lantern body hangs naturally under gravity with subtle sway!
        lantern.group.position.copy(sock.handCenter);
        lantern.group.rotation.set(0.06 * Math.sin(F * 0.18), 0.25, 0.08 * Math.cos(F * 0.15));
      } else {
        const lift = ramp(F, BEATS.lanternGrip - 10, BEATS.lanternGrip);
        const handW = joints.handR.clone().multiplyScalar(D_SCALE);
        lantern.group.position.set(
          THREE.MathUtils.lerp(WORKSHOP_DIM.chestPos[0], handW.x, lift),
          THREE.MathUtils.lerp(0.42, handW.y, lift),
          THREE.MathUtils.lerp(WORKSHOP_DIM.chestPos[2], handW.z, lift)
        );
        lantern.group.rotation.set(0, 0.25, 0);
      }
    }

    // 2. Two-Handed Craftsman Axe: locked strictly through BOTH hands via attachPropTwoHands (zero drift!)
    const showAxe = mode === "workshop" && isAxeHeld(F);
    axe.visible = showAxe;
    if (showAxe) {
      attachPropTwoHands(axe, joints, {
        baseHand: "L",
        alongShaftOffset: -0.05,
        bladeTwist: 0,
        dScale: D_SCALE,
      });
    }

    // 3. Split-able "OLD KIT v1.0" Wooden Sign (visible during Beat 4 climax + freshly split on swingImpact!)
    const showSign = mode === "workshop" && F >= BEATS.reachAxe && F < BEATS.montageStart;
    splitSign.group.visible = showSign;
    if (showSign) {
      splitSign.update(F, BEATS.swingImpact);
    }

    const lightInfo = lights.update(cam, mode, anime);
    scene.userData.camera = cam;
    return { lightInfo, anime, mode };
  };

  const siteLight = (group: THREE.Object3D, site: SiteLight) => {
    applySiteLight(group, site);
  };

  return { root, lights, meadow, workshop, lantern, axe, splitSign, chars, load, update, siteLight };
}
