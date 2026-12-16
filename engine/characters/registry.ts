// PHASE 3 · PERSISTENT CHARACTER & WARDROBE REGISTRY
// Preserves the exact Rick-style 2D-card/3D-skeleton visual identity (Style3 + Face + plain-ball hands),
// while introducing persistent character identities, reusable wardrobes, voice assignments, and expression presets.
import type { Style3 } from "../../kit/character/build";
import type { Style3 as CinemaStyle } from "../../kit/cinema/build";
import type { Face } from "../../kit/character/skeleton";
import type { ExpressionPresetId } from "../schema";

export interface WardrobePreset<S = Style3> {
  id: string;
  label: string;
  styleOverrides: Partial<S>;
}

// Keep each wardrobe in the same renderer as its base style.
export type CharacterIdentity = CharacterInfo & (
  | { renderer?: "classic"; baseStyle: Style3; wardrobes: Record<string, WardrobePreset> }
  | { renderer: "cinema"; baseStyle: CinemaStyle; wardrobes: Record<string, WardrobePreset<CinemaStyle>> }
);
interface CharacterInfo {
  id: string;
  displayName: string;
  role: string;
  /** Default calm resting face */
  restingFace: Face;
  /** Default wardrobe ID */
  defaultWardrobeId: string;
  /** Assigned local/recorded voice profile identifier */
  voiceAssignment: {
    voiceId: string;
    language: "en" | "fil" | "taglish";
    pitchHint: "low" | "mid" | "high";
    speakingRateWps: number;
  };
  /** Animation personality config (calm natural posture by default, avoiding excessive bounce) */
  animationConfig: {
    /** Default standing hip height in D (standard = 1.21) */
    hipHeightD: number;
    /** Subtle breathing amplitude in D (calm: 0.008..0.015) */
    breathAmpD: number;
    /** Breathing cycle length in frames (90..120 = calm) */
    breathPeriodFrames: number;
    /** Head talk bobbing scale (capped low to eliminate excessive head bouncing!) */
    talkHeadBobD: number;
    /** Default blink cadence in frames */
    blinkIntervalFrames: number;
    /** Natural stride length in D */
    defaultStrideD: number;
  };
}

/** Shared reusable expression library compatible with kit/character/paint.ts Face canvas. */
export const EXPRESSION_PRESETS: Record<ExpressionPresetId, Partial<Face>> = {
  neutral: { eyes: "O", mouth: "smile", brows: { ang: 0, height: 0.02 }, eyesY: 0.02 },
  warm_smile: { eyes: "O", mouth: "smile", mouthTilt: 0.04, brows: { ang: 0.06, height: 0.03 }, eyesY: 0.02 },
  grin: { eyes: "arc", mouth: "laugh", mouthOpen: 0.72, brows: { ang: 0.14, height: 0.05 }, eyesY: 0.015 },
  focused: { eyes: "moon", lid: 0.36, mouth: "line", mouthTilt: -0.04, brows: { ang: -0.10, height: -0.01 }, eyesY: 0.025 },
  surprised: { eyes: "O", mouth: "o", mouthOpen: 0.85, brows: { ang: 0.18, height: 0.08 }, eyesY: 0.01 },
  worried: { eyes: "moon", lid: 0.25, mouth: "wavy", brows: { ang: 0.20, height: 0.04 }, eyesY: 0.03 },
  determined: { eyes: "moon", lid: 0.45, mouth: "teeth", mouthTilt: -0.08, brows: { ang: -0.20, height: -0.02 }, eyesY: 0.025 },
  proud: { eyes: "arc", mouth: "smirk", mouthTilt: 0.08, brows: { ang: 0.08, height: 0.04 }, eyesY: 0.02 },
  amused: { eyes: "moon", lid: 0.32, mouth: "smirk", mouthTilt: 0.10, brows: { ang: 0.06, height: 0.02 }, eyesY: 0.02 },
  tired: { eyes: "moon", lid: 0.58, mouth: "line", mouthTilt: -0.06, brows: { ang: 0.10, height: -0.02 }, eyesY: 0.04 },
};

const WARM_SKIN = "#F7DEC6";
const WARM_SHADE: [number, number, number] = [0.85, 0.78, 0.86];
const FAIR_SKIN = "#FFF3E3";
const FAIR_SHADE: [number, number, number] = [0.84, 0.80, 0.92];

export const BUILTIN_CHARACTERS: CharacterIdentity[] = [
  {
    id: "kael_craftsman",
    displayName: "Kael (Craftsman Lumberjack Hero)",
    role: "Original sikap-storiesv2 craftsman hero for the v2 showcase short",
    baseStyle: {
      stripeA: "#C43B2B",
      stripeB: "#F5ECE0",
      bandana: "#B83B2A",
      dots: "#FFF2DC",
      skin: WARM_SKIN,
      skinShade: WARM_SHADE,
      width: 1.06,
      size: 1.04,
      seed: 707,
      hat: null,
      hair: { color: "#3A261A", theta: 0.88, amp: 0.11, spikes: 8, tufts: 4, vol: 0.08 },
      clothes: [
        { t: "plaid", base: "#C6412E", stripe: "#4D1E18", accent: "#F2C77E" },
        { t: "collar", color: "#E6C79C", trim: "#7A4728", s: 1.06 },
        { t: "band", s0: 0.0, s1: 0.36, color: "#344A68" },
        { t: "suspenders", color: "#5C3A22", buckle: "#E5B44A" },
        { t: "belt", s: 0.37, h: 0.09, color: "#3E2616", buckle: "#E5B44A" },
        { t: "pocket", ang: 0.38, s: 0.72, w: 0.15, h: 0.16, color: "#A83222" },
        { t: "badge", ang: -0.36, s: 0.76, w: 0.22, h: 0.11, bg: "#FAF0DC", border: "#2B1B12", text: "V2", textColor: "#2B1B12" },
        { t: "buttons", ang: 0.0, s0: 0.46, s1: 0.90, n: 3, r: 0.025, color: "#EFE2CC" },
      ],
    },
    restingFace: { eyes: "O", mouth: "smile", brows: { ang: 0.05, height: 0.025 }, eyesY: 0.02 },
    defaultWardrobeId: "flannel_craftsman",
    wardrobes: {
      flannel_craftsman: { id: "flannel_craftsman", label: "Crimson Plaid Flannel & Leather Suspenders", styleOverrides: {} },
    },
    voiceAssignment: { voiceId: "en_narrator_showcase", language: "en", pitchHint: "mid", speakingRateWps: 3.6 },
    animationConfig: {
      hipHeightD: 1.21,
      breathAmpD: 0.009,
      breathPeriodFrames: 100,
      talkHeadBobD: 0.005,
      blinkIntervalFrames: 98,
      defaultStrideD: 0.92,
    },
  },
  {
    id: "mateo",
    displayName: "Mateo",
    role: "Filipino public-school student (curious, observant protagonist)",
    baseStyle: {
      stripeA: "#2D5BA6",
      stripeB: "#F5F2EA",
      bandana: "#2D5BA6",
      dots: "#FFFFFF",
      skin: WARM_SKIN,
      skinShade: WARM_SHADE,
      width: 0.96,
      size: 0.96,
      seed: 101,
      hat: null,
      hair: { color: "#1F1B1D", theta: 0.92, amp: 0.09, spikes: 7, vol: 0.06 },
      clothes: [
        { t: "plain", color: "#F7F4EC" },
        { t: "open", s0: 0.72, s1: 1.24, a0: 0.06, a1: 0.22, inner: "#FFFFFF" },
        { t: "band", s0: 0.0, s1: 0.38, color: "#284B8C" },
        { t: "buttons", ang: 0.0, s0: 0.48, s1: 0.92, n: 3, r: 0.028, color: "#D2D7E2" },
      ],
    },
    restingFace: { eyes: "O", mouth: "smile", brows: { ang: 0.04, height: 0.025 }, eyesY: 0.02 },
    defaultWardrobeId: "school_uniform_polo",
    wardrobes: {
      school_uniform_polo: {
        id: "school_uniform_polo",
        label: "White DepEd School Polo & Blue Shorts",
        styleOverrides: {},
      },
      barrio_tshirt: {
        id: "barrio_tshirt",
        label: "Casual Striped Mustard T-Shirt",
        styleOverrides: {
          clothes: [
            { t: "plain", color: "#E09A34" },
            { t: "band", s0: 0.0, s1: 0.36, color: "#4A3A32" },
          ],
        },
      },
    },
    voiceAssignment: { voiceId: "ph_boy_mateo", language: "taglish", pitchHint: "high", speakingRateWps: 3.6 },
    animationConfig: {
      hipHeightD: 1.18,
      breathAmpD: 0.010,
      breathPeriodFrames: 96,
      talkHeadBobD: 0.006,
      blinkIntervalFrames: 95,
      defaultStrideD: 0.88,
    },
  },
  {
    id: "teacher_elena",
    displayName: "Ma'am Elena",
    role: "Filipino classroom teacher (warm, composed mentor)",
    baseStyle: {
      stripeA: "#2E6F78",
      stripeB: "#F7EFE4",
      bandana: "#2E6F78",
      dots: "#FFFFFF",
      skin: "#F4D6BC",
      skinShade: WARM_SHADE,
      width: 1.0,
      size: 1.07,
      seed: 202,
      hat: null,
      hair: { color: "#241C1B", theta: 1.02, amp: 0.04, spikes: 5, vol: 0.08 },
      ponytail: { color: "#241C1B", band: "#C84B3E", az: -2.45, length: 0.42 },
      clothes: [
        { t: "plain", color: "#367A82" },
        { t: "open", s0: 0.68, s1: 1.24, a0: 0.08, a1: 0.24, inner: "#FAF4E8" },
        { t: "band", s0: 0.0, s1: 0.34, color: "#1E3F4A" },
        { t: "buttons", ang: 0.0, s0: 0.45, s1: 0.85, n: 3, r: 0.026, color: "#F2C76E" },
      ],
    },
    restingFace: { eyes: "moon", lid: 0.28, mouth: "smile", brows: { ang: 0.06, height: 0.03 }, eyesY: 0.02 },
    defaultWardrobeId: "teacher_blouse_teal",
    wardrobes: {
      teacher_blouse_teal: {
        id: "teacher_blouse_teal",
        label: "Teal DepEd Teacher Blouse",
        styleOverrides: {},
      },
      filipiniana_day: {
        id: "filipiniana_day",
        label: "Cream & Maroon Filipiniana Blouse",
        styleOverrides: {
          clothes: [
            { t: "plain", color: "#F7EFE0" },
            { t: "band", s0: 0.0, s1: 0.36, color: "#8B2D36" },
            { t: "band", s0: 0.36, s1: 0.46, color: "#D4A446" },
          ],
        },
      },
    },
    voiceAssignment: { voiceId: "ph_teacher_elena", language: "taglish", pitchHint: "mid", speakingRateWps: 3.4 },
    animationConfig: {
      hipHeightD: 1.21,
      breathAmpD: 0.008,
      breathPeriodFrames: 110,
      talkHeadBobD: 0.005,
      blinkIntervalFrames: 108,
      defaultStrideD: 0.92,
    },
  },
  {
    id: "kuya_danilo",
    displayName: "Kuya Danilo",
    role: "Filipino rice delivery helper / community worker",
    baseStyle: {
      stripeA: "#C44732",
      stripeB: "#F7EFE4",
      bandana: "#C44732",
      dots: "#FFEED6",
      skin: "#EABFA0",
      skinShade: [0.80, 0.72, 0.82],
      width: 1.12,
      size: 1.05,
      seed: 303,
      hat: { t: "straw", color: "#DFBA6A", band: "#8E3426" },
      hair: { color: "#1E1918", theta: 0.78 },
      mark: { t: "mustache" },
      clothes: [
        { t: "plain", color: "#B84A32" },
        { t: "band", s0: 0.0, s1: 0.40, color: "#364A66" },
        { t: "band", s0: 0.92, s1: 1.08, color: "#F3E8D4" },
      ],
    },
    restingFace: { eyes: "moon", lid: 0.35, mouth: "smirk", brows: { ang: -0.06, height: 0.01 }, eyesY: 0.025 },
    defaultWardrobeId: "work_shirt_brick",
    wardrobes: {
      work_shirt_brick: {
        id: "work_shirt_brick",
        label: "Brick Red Work Shirt & Salakot/Straw Hat",
        styleOverrides: {},
      },
      towel_shoulder: {
        id: "towel_shoulder",
        label: "Blue Work Shirt & Good Morning Towel",
        styleOverrides: {
          clothes: [
            { t: "plain", color: "#37679A" },
            { t: "band", s0: 0.0, s1: 0.38, color: "#3D3A38" },
            { t: "band", s0: 0.90, s1: 1.12, color: "#F7F3EB" },
          ],
        },
      },
    },
    voiceAssignment: { voiceId: "ph_man_danilo", language: "taglish", pitchHint: "low", speakingRateWps: 3.3 },
    animationConfig: {
      hipHeightD: 1.21,
      breathAmpD: 0.011,
      breathPeriodFrames: 100,
      talkHeadBobD: 0.005,
      blinkIntervalFrames: 112,
      defaultStrideD: 0.96,
    },
  },
  {
    id: "captain",
    displayName: "Captain (Legacy Pirate Cast)",
    role: "Pirate captain from v3.0 pirate_ship example",
    baseStyle: {
      stripeA: "#E54826",
      stripeB: "#F9F0E7",
      bandana: "#E13525",
      dots: "#FBEDE6",
      skin: FAIR_SKIN,
      skinShade: FAIR_SHADE,
      width: 1.14,
      seed: 404,
      clothes: [
        { t: "plain", color: "#27409A" },
        { t: "open", s0: 0.46, s1: 1.28, a0: 0.1, a1: 0.3, inner: "#F8EEDF" },
        { t: "buttons", ang: 0.5, s0: 0.62, s1: 0.94, n: 3, r: 0.04, color: "#F2B92E" },
        { t: "buttons", ang: -0.5, s0: 0.62, s1: 0.94, n: 3, r: 0.04, color: "#F2B92E" },
        { t: "band", s0: 0.28, s1: 0.46, color: "#E3352B" },
      ],
      hat: { t: "tricorn", color: "#22306B", trim: "#F2B92E" },
      hair: { color: "#3B2A26", theta: 0.75 },
      mark: { t: "mustache" },
    },
    restingFace: { eyes: "moon", lid: 0.42, mouth: "teeth", mouthTilt: -0.12, mouthScale: 1.05, brows: { ang: -0.14, height: 0 }, eyesY: 0.035 },
    defaultWardrobeId: "captain_navy",
    wardrobes: {
      captain_navy: { id: "captain_navy", label: "Navy Captain Coat", styleOverrides: {} },
    },
    voiceAssignment: { voiceId: "en_captain", language: "en", pitchHint: "low", speakingRateWps: 3.6 },
    animationConfig: { hipHeightD: 1.21, breathAmpD: 0.009, breathPeriodFrames: 100, talkHeadBobD: 0.006, blinkIntervalFrames: 98, defaultStrideD: 0.95 },
  },
  {
    id: "deckhand",
    displayName: "Deckhand (Legacy Pirate Cast)",
    role: "Pirate deckhand from v3.0 pirate_ship example",
    baseStyle: {
      stripeA: "#2F62C9",
      stripeB: "#F7F0E8",
      bandana: "#F5B72A",
      dots: "#FFF6E2",
      skin: FAIR_SKIN,
      skinShade: FAIR_SHADE,
      seed: 505,
    },
    restingFace: { eyes: "O", mouth: "smile", eyesY: 0.02 },
    defaultWardrobeId: "deckhand_stripes",
    wardrobes: {
      deckhand_stripes: { id: "deckhand_stripes", label: "Blue Striped Sailor Shirt", styleOverrides: {} },
    },
    voiceAssignment: { voiceId: "en_deckhand", language: "en", pitchHint: "mid", speakingRateWps: 3.7 },
    animationConfig: { hipHeightD: 1.21, breathAmpD: 0.010, breathPeriodFrames: 92, talkHeadBobD: 0.006, blinkIntervalFrames: 102, defaultStrideD: 0.95 },
  },
];

export class CharacterRegistry {
  private readonly chars = new Map<string, CharacterIdentity>();

  constructor(initial: CharacterIdentity[] = BUILTIN_CHARACTERS) {
    for (const c of initial) this.register(c);
  }

  register(character: CharacterIdentity): void {
    this.chars.set(character.id, character);
  }

  get(id: string): CharacterIdentity | undefined {
    return this.chars.get(id);
  }

  require(id: string): CharacterIdentity {
    const c = this.chars.get(id);
    if (!c) throw new Error(`CharacterRegistry: unknown character '${id}'`);
    return c;
  }

  resolveStyle(characterId: string, wardrobeId?: string) {
    const c = this.require(characterId);
    const wid = wardrobeId ?? c.defaultWardrobeId;
    const w = c.wardrobes[wid];
    if (!w) {
      throw new Error(`CharacterRegistry: unknown wardrobe '${wid}' for character '${characterId}'`);
    }
    if (c.renderer === "cinema") {
      return { ...c.baseStyle, ...c.wardrobes[wid].styleOverrides, renderer: "cinema" as const };
    }
    return { ...c.baseStyle, ...c.wardrobes[wid].styleOverrides, renderer: "classic" as const };
  }

  resolveFace(characterId: string, preset?: ExpressionPresetId, override?: Partial<Face>): Face {
    const c = this.require(characterId);
    const p = preset ? EXPRESSION_PRESETS[preset] : {};
    return { ...c.restingFace, ...p, ...(override ?? {}) };
  }

  list(): CharacterIdentity[] {
    return [...this.chars.values()];
  }
}

export const defaultCharacterRegistry = new CharacterRegistry();
