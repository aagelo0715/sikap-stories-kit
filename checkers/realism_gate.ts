// CHECKER · CINEMA REALISM GATE (Upgrade 6)
// Programmatically enforces all 4 non-negotiable Realism Gate rules before approving any Set Still:
//  1. FAIL if any visible tree, mountain, plant, or foreground prop is a flat-shaded ConeGeometry/BoxGeometry primitive.
//  2. FAIL if scene.environment IBL is missing or metallic/wood PBR materials have envMapIntensity <= 0.
//  3. FAIL if planted character feet lack grounded contact shadow meshes (`userData.footContactShadow`).
//  4. FAIL if dust particles use hard-edged polygon meshes (SphereGeometry/IcosahedronGeometry) OR
//     if Anime Mode speed lines enter the hero face dead-zone oval!
import * as THREE from "three";
import {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { buildEdgeFramedSpeedWedges } from "../kit/anime_mode";

export interface RealismGateCheckResult {
  id: string;
  status: "PASS" | "FAIL";
  detail: string;
}

export interface RealismGateReport {
  pass: boolean;
  checks: RealismGateCheckResult[];
  lines: string[];
}

// Match object labels, including camelCase, without interpreting "alpine" as a pine.
const STRICT_RE=/(?:^|[^a-z])(tree|pine|spruce|mountain|peak|plant|fern|(?:hero|foreground|held)[_ -]?prop)s?(?=[^a-z]|$)/i;
const FURNISHINGS=/(lantern|tool|rug|rock|boulder|crate|chest|chair|workbench)/i;

export function runRealismGate(opts: {
  scene: THREE.Scene;
  characterGroups?: THREE.Object3D[];
  animeSampleFrame?: number;
  requireEnvironment?: boolean;
}): RealismGateReport {
  const checks: RealismGateCheckResult[] = [];
  const { scene } = opts;

  // 1) Ban flat-shaded ConeGeometry / raw solid-color BoxGeometry primitives on organic & hero props
  const bannedHits: string[] = [];
  scene.traverse((obj) => {
    if (!obj.visible) return;
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    // Collect ancestry name path
    let cur: THREE.Object3D | null = obj;
    const names: string[] = [];
    while (cur) {
      if (cur.name) names.push(cur.name);
      cur = cur.parent;
    }
    const pathStr = names.reverse().join("/");
    const strict=STRICT_RE.test(pathStr.replace(/([a-z])([A-Z])/g,"$1_$2"))||mesh.userData.heroProp===true;
    if (!strict&&!FURNISHINGS.test(pathStr)) return;
    if (mesh.userData.allowPrimitive&&!strict) return;

    const geoType = mesh.geometry?.type ?? "";
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const hasFlatShading = mats.some((m) => Boolean((m as THREE.MeshStandardMaterial)?.flatShading));
    const hasNoTexSolidBox =
      geoType === "BoxGeometry" && !(mesh.geometry instanceof RoundedBoxGeometry) &&
      mats.every((m) => {
        const std = m as THREE.MeshStandardMaterial;
        return !std?.map && !std?.normalMap;
      });

    if (geoType === "ConeGeometry" && hasFlatShading) {
      bannedHits.push(`${pathStr} (flat-shaded ConeGeometry)`);
    } else if (geoType === "ConeGeometry" && strict) {
      bannedHits.push(`${pathStr} (raw ConeGeometry organic)`);
    } else if (hasNoTexSolidBox && (strict||/(rug|rock|boulder|tree|plant|lantern)/i.test(pathStr))) {
      bannedHits.push(`${pathStr} (untextured BoxGeometry primitive)`);
    }
  });
  checks.push({
    id: "1_no_lowpoly_primitives",
    status: bannedHits.length === 0 ? "PASS" : "FAIL",
    detail: bannedHits.length === 0 ? "0 banned flat cone/box primitives found on organic/hero props" : `Found banned primitives: ${bannedHits.slice(0, 4).join(", ")}`,
  });

  // 2) Require PMREM scene.environment IBL + positive envMapIntensity on metallic/wood PBR materials
  const hasEnv = Boolean(scene.environment);
  let pbrChecked = 0;
  let zeroEnvCount = 0;
  scene.traverse((obj) => {
    if (!obj.visible) return;
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial;
      if (!std || !("isMeshStandardMaterial" in std)) continue;
      if ((std.metalness ?? 0) > 0.25 || Boolean(std.normalMap)) {
        pbrChecked++;
        if ((std.envMapIntensity ?? 1) <= 0.05) zeroEnvCount++;
      }
    }
  });
  const iblOk = (opts.requireEnvironment === false || hasEnv) && zeroEnvCount === 0;
  checks.push({
    id: "2_ibl_reflections",
    status: iblOk ? "PASS" : "FAIL",
    detail: `scene.environment=${hasEnv ? "present" : "MISSING"}, pbrMaterials=${pbrChecked}, zeroEnvMapIntensity=${zeroEnvCount}`,
  });

  // 3) Planted character feet MUST have grounded contact shadows (`userData.footContactShadow`)
  const chars = opts.characterGroups ?? [];
  let footShadows = 0, missing=0;
  for (const ch of chars) {
    const previous=footShadows;
    ch.traverse((o) => {
      if (o.visible&&o.userData?.footContactShadow) footShadows++;
    });
    missing+=Math.max(0,(ch.userData.plantedFootCount??1)-(footShadows-previous));
  }
  const footOk = missing===0;
  checks.push({
    id: "3_foot_contact_shadows",
    status: footOk ? "PASS" : "FAIL",
    detail: chars.length === 0 ? "No character groups supplied (skip)" : `characterGroups=${chars.length}, groundedFootShadows=${footShadows}`,
  });

  // 4A) Soft radial-gradient dust sprites (NO hard-edged SphereGeometry/IcosahedronGeometry dust meshes!)
  const hardDustHits: string[] = [];
  let softDustCount = 0;
  scene.traverse((obj) => {
    if (!obj.visible) return;
    if (obj.userData?.softDustSprites) softDustCount++;
    const isDustNamed = /dust|mote|pollen/i.test(obj.name);
    const mesh = obj as THREE.Mesh;
    if (isDustNamed && mesh.isMesh && /SphereGeometry|IcosahedronGeometry|DodecahedronGeometry/i.test(mesh.geometry?.type ?? "")) {
      hardDustHits.push(`${obj.name} (${mesh.geometry.type})`);
    }
  });
  checks.push({
    id: "4a_soft_dust_sprites",
    status: hardDustHits.length === 0 ? "PASS" : "FAIL",
    detail: hardDustHits.length === 0 ? `softDustSpriteClouds=${softDustCount}, hardPolygonDust=0` : `Polygon dust detected: ${hardDustHits.join(", ")}`,
  });

  // 4B) Anime Mode speed wedges strictly outside hero face dead-zone oval (innerNormDist >= 1.0)
  const wedges = buildEdgeFramedSpeedWedges(opts.animeSampleFrame ?? 1142, 1.0, "#FFE066");
  const minDist = wedges.reduce((acc, w) => Math.min(acc, w.innerNormDist), Infinity);
  checks.push({
    id: "4b_anime_face_clear_zone",
    status: minDist >= 1.0 ? "PASS" : "FAIL",
    detail: `minWedgeOvalDist=${minDist.toFixed(3)} (>= 1.000 keeps hero eyes 100% unobstructed)`,
  });

  // 5) Architectural Integrity Gate (Upgrade 3): ZERO unsealed window/door voids, 4-sided casings + glass/shutter backing!
  const archFails: string[] = [];
  let openingsChecked = 0;
  scene.traverse((obj) => {
    if (!obj.visible) return;
    const meta = obj.userData?.architecturalOpening as
      | { kind?: string; lintelSealed?: boolean; openingTopY?: number; lintelBottomY?: number; casingSides?: number; hasBacking?: boolean }
      | undefined;
    if (!meta) return;
    openingsChecked++;
    if (!meta.lintelSealed || (meta.lintelBottomY ?? 99) > (meta.openingTopY ?? 0) + 0.01) {
      archFails.push(`${obj.name || "opening"} (unsealed lintel gap above opening)`);
    }
    if ((meta.casingSides ?? 0) < 4) {
      archFails.push(`${obj.name || "opening"} (casingSides=${meta.casingSides ?? 0} < 4)`);
    }
    if (!meta.hasBacking) {
      archFails.push(`${obj.name || "opening"} (missing glass/shutter backing)`);
    }
  });
  checks.push({
    id: "5_architectural_integrity",
    status: archFails.length === 0 ? "PASS" : "FAIL",
    detail:
      archFails.length === 0
        ? `openingsChecked=${openingsChecked}, unsealedVoids=0 (4-sided casing + lintel + glass/shutter verified)`
        : `Architectural integrity violation: ${archFails.join(", ")}`,
  });

  const pass = checks.every((c) => c.status === "PASS");
  const lines = checks.map((c) => `[${c.status}] ${c.id}: ${c.detail}`);
  return { pass, checks, lines };
}
