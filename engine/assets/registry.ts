// PHASE 2 · ASSET INTELLIGENCE REGISTRY
// Real-world dimensions (metres), collision proxies, interaction anchors, material presets,
// semantic tags, source provenance, licensing (CC0 preferred), and optional GLB/KTX2 asset specs.
import type { V3 } from "../../kit/character/skeleton";

export type LicenseType = "CC0-1.0" | "MIT" | "CC-BY-4.0" | "Original-Procedural";

export interface CollisionProxySpec {
  kind: "aabb" | "cylinder" | "capsule";
  /** Local offset from asset origin (metres) */
  offset: V3;
  /** For aabb: [widthX, heightY, depthZ]; for cylinder/capsule: [radius, height, radius] */
  size: V3;
}

export interface AssetAnchorSpec {
  id: string;
  kind: "seat" | "surface" | "grip_primary" | "grip_secondary" | "grip_left" | "grip_right" | "look_target" | "door_hinge" | "foot_rest";
  /** Local position relative to asset origin (metres) */
  localPos: V3;
  /** Local surface normal or grip direction */
  normal: V3;
  /** Preferred character facing heading offset (radians) */
  headingOffset?: number;
  /** Contact radius allowance (metres) */
  radius?: number;
}

export interface AssetRecord {
  id: string;
  name: string;
  category: "furniture" | "prop" | "architecture" | "environment" | "texture" | "hdri" | "audio";
  /** Real-world bounding dimensions [widthX, heightY, depthZ] in metres */
  dimensions: V3;
  /** Weight in kg (0 for static architecture) */
  massKg: number;
  collisionProxies: CollisionProxySpec[];
  anchors: AssetAnchorSpec[];
  materialPreset: string;
  semanticTags: string[];
  /** Optional external GLB/glTF or texture path relative to public/ */
  sourcePath?: string;
  /** Optional KTX2 compressed texture companion path when supported */
  ktx2Path?: string;
  sourceInfo: {
    origin: string;
    author: string;
    url?: string;
    license: LicenseType;
    attributionRequired: boolean;
    attributionText?: string;
  };
}

export const BUILTIN_ASSETS: AssetRecord[] = [
  {
    id: "ph_narra_student_desk",
    name: "Filipino Wooden Student Desk (Narra/Plywood)",
    category: "furniture",
    dimensions: [1.10, 0.74, 0.56],
    massKg: 14,
    collisionProxies: [
      { kind: "aabb", offset: [0, 0.37, 0], size: [1.10, 0.74, 0.56] },
    ],
    anchors: [
      { id: "top_center", kind: "surface", localPos: [0, 0.74, 0], normal: [0, 1, 0], radius: 0.25 },
      { id: "top_left", kind: "surface", localPos: [-0.28, 0.74, 0.04], normal: [0, 1, 0], radius: 0.14 },
      { id: "top_right", kind: "surface", localPos: [0.28, 0.74, 0.04], normal: [0, 1, 0], radius: 0.14 },
      { id: "edge_grip", kind: "grip_primary", localPos: [0, 0.73, 0.28], normal: [0, 1, 0], radius: 0.04 },
    ],
    materialPreset: "weathered_narra_wood",
    semanticTags: ["filipino", "classroom", "desk", "wood", "narra", "school"],
    sourceInfo: {
      origin: "Procedural Three.js PBR Builder",
      author: "rick-style-short v4.0",
      license: "Original-Procedural",
      attributionRequired: false,
    },
  },
  {
    id: "ph_classroom_chair",
    name: "Filipino Wooden School Chair",
    category: "furniture",
    dimensions: [0.44, 0.82, 0.46],
    massKg: 4.5,
    collisionProxies: [
      { kind: "aabb", offset: [0, 0.22, 0], size: [0.44, 0.44, 0.46] },
      { kind: "aabb", offset: [0, 0.63, -0.20], size: [0.44, 0.38, 0.05] },
    ],
    anchors: [
      { id: "seat", kind: "seat", localPos: [0, 0.44, 0.03], normal: [0, 1, 0], headingOffset: 0 },
      { id: "backrest_grip", kind: "grip_primary", localPos: [0, 0.80, -0.20], normal: [0, 1, 0], radius: 0.04 },
    ],
    materialPreset: "varnished_school_wood",
    semanticTags: ["filipino", "classroom", "chair", "seat", "school"],
    sourceInfo: {
      origin: "Procedural Three.js PBR Builder",
      author: "rick-style-short v4.0",
      license: "Original-Procedural",
      attributionRequired: false,
    },
  },
  {
    id: "ph_teacher_desk",
    name: "Filipino Classroom Teacher Table",
    category: "furniture",
    dimensions: [1.35, 0.76, 0.68],
    massKg: 24,
    collisionProxies: [
      { kind: "aabb", offset: [0, 0.38, 0], size: [1.35, 0.76, 0.68] },
    ],
    anchors: [
      { id: "top_center", kind: "surface", localPos: [0, 0.76, 0], normal: [0, 1, 0], radius: 0.3 },
    ],
    materialPreset: "dark_narra_varnish",
    semanticTags: ["filipino", "classroom", "teacher", "table", "wood"],
    sourceInfo: {
      origin: "Procedural Three.js PBR Builder",
      author: "rick-style-short v4.0",
      license: "Original-Procedural",
      attributionRequired: false,
    },
  },
  {
    id: "composition_notebook",
    name: "Filipino School Composition Notebook",
    category: "prop",
    dimensions: [0.22, 0.024, 0.28],
    massKg: 0.28,
    collisionProxies: [
      { kind: "aabb", offset: [0, 0.012, 0], size: [0.22, 0.024, 0.28] },
    ],
    anchors: [
      { id: "grip_right", kind: "grip_primary", localPos: [0.09, 0.014, 0.02], normal: [1, 0, 0], radius: 0.04 },
      { id: "grip_left", kind: "grip_secondary", localPos: [-0.09, 0.014, 0.02], normal: [-1, 0, 0], radius: 0.04 },
      { id: "cover_lift", kind: "grip_right", localPos: [0.08, 0.024, 0.0], normal: [0, 1, 0], radius: 0.04 },
    ],
    materialPreset: "notebook_paper_card",
    semanticTags: ["school", "notebook", "book", "prop", "interactive", "openable"],
    sourceInfo: {
      origin: "Procedural Three.js PBR Builder",
      author: "rick-style-short v4.0",
      license: "Original-Procedural",
      attributionRequired: false,
    },
  },
  {
    id: "rice_sack_25kg",
    name: "Woven Burlap/Sako Rice Sack (25 kg)",
    category: "prop",
    dimensions: [0.46, 0.56, 0.32],
    massKg: 25,
    collisionProxies: [
      { kind: "cylinder", offset: [0, 0.28, 0], size: [0.22, 0.56, 0.22] },
    ],
    anchors: [
      { id: "grip_right", kind: "grip_right", localPos: [0.20, 0.34, 0.04], normal: [1, 0, 0], radius: 0.05 },
      { id: "grip_left", kind: "grip_left", localPos: [-0.20, 0.34, 0.04], normal: [-1, 0, 0], radius: 0.05 },
      { id: "top_tie", kind: "grip_primary", localPos: [0, 0.52, 0], normal: [0, 1, 0], radius: 0.05 },
    ],
    materialPreset: "woven_burlap_sako",
    semanticTags: ["filipino", "rice", "sack", "sako", "heavy", "two_handed", "prop"],
    sourceInfo: {
      origin: "Procedural Three.js PBR Builder",
      author: "rick-style-short v4.0",
      license: "Original-Procedural",
      attributionRequired: false,
    },
  },
  {
    id: "chalkboard_green",
    name: "Filipino Classroom Green Chalkboard",
    category: "architecture",
    dimensions: [3.2, 1.25, 0.08],
    massKg: 0,
    collisionProxies: [{ kind: "aabb", offset: [0, 0, 0], size: [3.2, 1.25, 0.08] }],
    anchors: [{ id: "look", kind: "look_target", localPos: [0, 0, 0.05], normal: [0, 0, 1] }],
    materialPreset: "slate_chalkboard",
    semanticTags: ["filipino", "classroom", "chalkboard", "blackboard"],
    sourceInfo: {
      origin: "Procedural Three.js PBR Builder",
      author: "rick-style-short v4.0",
      license: "Original-Procedural",
      attributionRequired: false,
    },
  },
  {
    id: "walis_tambo",
    name: "Walis Tambo (Soft Broom)",
    category: "prop",
    dimensions: [0.34, 1.12, 0.08],
    massKg: 0.55,
    collisionProxies: [{ kind: "cylinder", offset: [0, 0.56, 0], size: [0.05, 1.12, 0.05] }],
    anchors: [
      { id: "grip_right", kind: "grip_primary", localPos: [0, 0.85, 0], normal: [0, 0, 1], radius: 0.04 },
      { id: "grip_left", kind: "grip_secondary", localPos: [0, 0.62, 0], normal: [0, 0, 1], radius: 0.04 },
    ],
    materialPreset: "bamboo_tigergrass",
    semanticTags: ["filipino", "broom", "walis", "household", "classroom", "prop"],
    sourceInfo: {
      origin: "Procedural Three.js PBR Builder",
      author: "rick-style-short v4.0",
      license: "Original-Procedural",
      attributionRequired: false,
    },
  },
  {
    id: "oak_deck_barrel",
    name: "Painted Oak Ship Barrel (Legacy Adapter)",
    category: "prop",
    dimensions: [0.61, 0.90, 0.61],
    massKg: 35,
    collisionProxies: [{ kind: "cylinder", offset: [0, 0.45, 0], size: [0.306, 0.90, 0.306] }],
    anchors: [{ id: "lid", kind: "surface", localPos: [0, 0.885, 0], normal: [0, 1, 0], radius: 0.22 }],
    materialPreset: "painted_oak_staves",
    semanticTags: ["nautical", "pirate", "barrel", "legacy"],
    sourceInfo: {
      origin: "rick-style-short v3.0 kit",
      author: "cartoon-shorts-kit (MIT)",
      license: "MIT",
      attributionRequired: true,
      attributionText: "Based on cartoon-shorts-kit (MIT).",
    },
  },
  {
    id: "polyhaven_kloppenheim_06",
    name: "Kloppenheim 06 Pure Sky 2k HDRI",
    category: "hdri",
    dimensions: [0, 0, 0],
    massKg: 0,
    collisionProxies: [],
    anchors: [],
    materialPreset: "hdri_sky",
    semanticTags: ["sky", "afternoon", "daylight", "polyhaven", "cc0"],
    sourcePath: "sky/kloppenheim_06_puresky_2k.hdr",
    sourceInfo: {
      origin: "Poly Haven",
      author: "Greg Zaal / Poly Haven",
      url: "https://polyhaven.com/a/kloppenheim_06_puresky",
      license: "CC0-1.0",
      attributionRequired: false,
    },
  },
  {
    id: "polyhaven_spruit_sunrise",
    name: "Spruit Sunrise 2k HDRI",
    category: "hdri",
    dimensions: [0, 0, 0],
    massKg: 0,
    collisionProxies: [],
    anchors: [],
    materialPreset: "hdri_sky",
    semanticTags: ["sky", "morning", "dawn", "golden", "polyhaven", "cc0"],
    sourcePath: "sky/spruit_sunrise_2k.hdr",
    sourceInfo: {
      origin: "Poly Haven",
      author: "Greg Zaal / Poly Haven",
      url: "https://polyhaven.com/a/spruit_sunrise",
      license: "CC0-1.0",
      attributionRequired: false,
    },
  },
  {
    id: "polyhaven_rough_linen",
    name: "Rough Linen 1k PBR Texture Set",
    category: "texture",
    dimensions: [1, 1, 0],
    massKg: 0,
    collisionProxies: [],
    anchors: [],
    materialPreset: "pbr_linen",
    semanticTags: ["fabric", "linen", "cloth", "burlap", "polyhaven", "cc0"],
    sourcePath: "tex/rough_linen_col_1k.jpg",
    sourceInfo: {
      origin: "Poly Haven",
      author: "Poly Haven",
      url: "https://polyhaven.com/a/rough_linen",
      license: "CC0-1.0",
      attributionRequired: false,
    },
  },
];

export class AssetRegistry {
  private readonly records = new Map<string, AssetRecord>();

  constructor(initial: AssetRecord[] = BUILTIN_ASSETS) {
    for (const a of initial) this.register(a);
  }

  register(asset: AssetRecord): void {
    this.records.set(asset.id, asset);
  }

  get(id: string): AssetRecord | undefined {
    return this.records.get(id);
  }

  require(id: string): AssetRecord {
    const a = this.records.get(id);
    if (!a) throw new Error(`AssetRegistry: unknown asset '${id}'`);
    return a;
  }

  findByTag(tag: string): AssetRecord[] {
    const t = tag.toLowerCase();
    return [...this.records.values()].filter((a) => a.semanticTags.some((s) => s.toLowerCase() === t));
  }

  list(): AssetRecord[] {
    return [...this.records.values()];
  }

  /** Generates a licensing & attribution report for all assets used by a film. */
  generateAttributionReport(assetIds: string[]): {
    total: number;
    cc0Count: number;
    attributionLines: string[];
    missing: string[];
  } {
    const uniq = [...new Set(assetIds)];
    const missing: string[] = [];
    const attributionLines: string[] = [];
    let cc0Count = 0;
    for (const id of uniq) {
      const a = this.records.get(id);
      if (!a) {
        missing.push(id);
        continue;
      }
      if (a.sourceInfo.license === "CC0-1.0" || a.sourceInfo.license === "Original-Procedural") cc0Count++;
      if (a.sourceInfo.attributionRequired && a.sourceInfo.attributionText) {
        attributionLines.push(`- ${a.name} (${a.sourceInfo.license}): ${a.sourceInfo.attributionText}`);
      }
    }
    return { total: uniq.length, cc0Count, attributionLines, missing };
  }
}

export const defaultAssetRegistry = new AssetRegistry();
