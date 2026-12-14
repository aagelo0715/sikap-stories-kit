// sikap-v2-showcase · THE CAST: Original craftsman lumberjack hero "Kael"
// Showcases Upgrade 4: matte hair (roughness >= 0.85, zero glare), warm dark-brown #2B1B12 ink,
// clean 3/4 turns (no dark capsule backing), crisp flannel plaid, folded collar, suspenders, leather belt & "V2" badge.
import type { Style3 } from "../../kit/character/build";
import type { Face } from "../../kit/character/skeleton";

export const KAEL_STYLE: Style3 = {
  stripeA: "#C6412E",
  stripeB: "#F5ECE0",
  bandana: "#B83B2A",
  dots: "#FFF2DC",
  skin: "#F8DEC6",
  skinShade: [0.87, 0.80, 0.86],
  width: 1.06,
  size: 1.04,
  seed: 707,
  hat: null,
  hair: { preset: "spiky_layered", color: "#4A2E1E" },
  sleeves: { lengthFrac: 0.66, shoulderRadius: 0.132, cuffRadius: 0.106, cuffColor: "#EFE2CC", cuffFrac: 0.24, inkWidth: 0.018 },
  clothes: [
    { t: "plaid", base: "#C6412E", stripe: "#4D1E18", accent: "#F2C77E" },
    { t: "collar", color: "#EFE2CC", trim: "#7A4728", s: 1.06 },
    { t: "band", s0: 0.0, s1: 0.36, color: "#344A68" },
    { t: "suspenders", color: "#5C3A22", buckle: "#E5B44A" },
    { t: "belt", s: 0.37, h: 0.09, color: "#3E2616", buckle: "#E5B44A" },
    { t: "pocket", ang: 0.38, s: 0.72, w: 0.15, h: 0.16, color: "#A83222" },
    { t: "badge", ang: -0.36, s: 0.76, w: 0.22, h: 0.11, bg: "#FAF0DC", border: "#2B1B12", text: "V2", textColor: "#2B1B12" },
    { t: "buttons", ang: 0.0, s0: 0.46, s1: 0.90, n: 3, r: 0.025, color: "#EFE2CC" },
  ],
};

export const FACES: Record<string, Face> = {
  warm: { eyes: "O", mouth: "smile", brows: { ang: 0.05, height: 0.025 }, eyesY: 0.02 },
  proud: { eyes: "arc", mouth: "smirk", mouthTilt: 0.08, brows: { ang: 0.08, height: 0.04 }, eyesY: 0.02 },
  smirk: { eyes: "moon", lid: 0.34, mouth: "smirk", mouthTilt: 0.10, brows: { ang: 0.04, height: 0.02 }, eyesY: 0.02 },
  grin: { eyes: "arc", mouth: "laugh", mouthOpen: 0.75, brows: { ang: 0.14, height: 0.05 }, eyesY: 0.015 },
  focused: { eyes: "moon", lid: 0.38, mouth: "line", brows: { ang: -0.10, height: -0.01 }, eyesY: 0.025 },
  surprised: { eyes: "O", mouth: "o", mouthOpen: 0.85, brows: { ang: 0.18, height: 0.08 }, eyesY: 0.01 },
  fierce: { eyes: "moon", lid: 0.46, mouth: "teeth", mouthTilt: -0.10, brows: { ang: -0.22, height: -0.02 }, eyesY: 0.025 },
};
