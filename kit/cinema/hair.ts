import {isSikapHair,makeSikapHair,type SikapHair} from "../character/sikap_hair";
export {SIKAP_HAIR,SIKAP_LOOKS,type SikapHair} from "../character/sikap_hair";
// All generated hair uses the same tapered blades, contour and matte PBR finish.
import * as THREE from "three";
import {animeHair,type AnimeHair} from "../character/anime_hair";
export {ANIME_HAIR} from "../character/anime_hair";
export {loadHairGlb,driveHairBones,type HairGlb} from "../character/hair_deck";
import type {Hair} from "../character/hats";
import type { V3 } from "../character/skeleton";

export type HairPreset = SikapHair | AnimeHair | "short_textured" | "spiky_layered" | "side_part_neat" | "braided_pigtails";

export interface SculptedHairSpec {
  preset: HairPreset;
  /** Sikap collection only. Set to zero for still poses. */
  swayAmp?:number;
  color: string;
  /** Optional hair-tie / ribbon accent color (for braided_pigtails, default "#D94A4A") */
  tieColor?: string;
  /** Optional classic crown loft in D, clamped to .020 on short cuts. */
  volume?: number;
  /** Legacy tint accepted for compatibility. Sheen follows the base colour. */
  tint?: string;
}

export type AnyHair = Hair | SculptedHairSpec;

export function isSculptedHair(h: AnyHair | undefined): h is SculptedHairSpec {
  return Boolean(h && "preset" in h && typeof h.preset === "string");
}

// Classic styles retain their own fringe, part, volume and tie colours.
const hairCache=new Map<string,THREE.Object3D>();
export function makeSculptedHair(spec:SculptedHairSpec,_light:V3,frame=0):THREE.Object3D{
  if(isSikapHair(spec.preset))return makeSikapHair({...spec,preset:spec.preset},{frame});
  if(spec.preset.startsWith("anime3d_"))return animeHair(spec.preset as AnimeHair,spec.color,frame,spec.tint);
  const key=JSON.stringify(spec);
  let cut=hairCache.get(key);
  if(!cut){
    cut=animeHair(spec.preset,spec.color,0,spec.tint,spec.volume,spec.tieColor);
    hairCache.set(key,cut);
  }
  return cut.clone();
}

/** Upgrades any legacy Hair object smoothly onto snug sculpted geometry (zero floating gap, zero ConeGeometry!). */
export function makeAnyHair(h: AnyHair, light: V3,frame=0): THREE.Object3D {
  if (isSculptedHair(h)) return makeSculptedHair(h, light,frame);
  const preset: HairPreset = (h.tufts ?? 0) >= 3 || (h.spikes ?? 0) >= 6 ? "spiky_layered" : "short_textured";
  return makeSculptedHair({ preset, color: h.color, volume: Math.min(0.024, (h.vol ?? 0.02) * 0.35) }, light);
}
