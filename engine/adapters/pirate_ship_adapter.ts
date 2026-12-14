// PHASE 1 · BACKWARD-COMPATIBLE ADAPTER FOR v3.0 PIRATE SHIP PRODUCTION
// Exposes the validated v3.0 examples/pirate_ship/ short as a schema-compliant v4.0 FilmSpec
// without modifying or overwriting any approved v3.0 scene or checker files.
import { CAPTAIN_AT, CAPTAIN_WORDS, DECKHAND_FROM, DECKHAND_TO, DECKHAND_WORDS, D_SCALE, FPS, FRAMES, HEIGHT, WIDTH, BEATS, BARREL } from "../../examples/pirate_ship/layout";
import type { FilmSpec } from "../schema";
import { SCHEMA_VERSION } from "../version";

export function createPirateShipFilmSpec(opts: { captions?: boolean } = {}): FilmSpec {
  return {
    schemaVersion: SCHEMA_VERSION,
    filmId: "pirate_ship_legacy_v3",
    title: "Pirate Sloop Deck (v3.0 Legacy Adapter)",
    fps: FPS,
    width: WIDTH,
    height: HEIGHT,
    dScale: D_SCALE,
    qualityProfile: "rtx2050_4gb",
    captions: opts.captions ?? true,
    shots: [
      {
        shotId: "shot_01_deck_order",
        title: "Captain gives order to deckhand",
        durationFrames: FRAMES,
        environment: "pirate_sloop_legacy",
        lighting: "nautical_afternoon",
        qualityProfile: "rtx2050_4gb",
        seed: 3001,
        characters: [
          { characterId: "captain", wardrobeId: "captain_navy", startPos: [CAPTAIN_AT[0], 0, CAPTAIN_AT[1]], startTurn: 0.45 },
          { characterId: "deckhand", wardrobeId: "deckhand_stripes", startPos: [DECKHAND_FROM[0], 0, DECKHAND_FROM[1]], startTurn: 1.9 },
        ],
        wardrobe: { captain: "captain_navy", deckhand: "deckhand_stripes" },
        props: [
          { id: "deck_barrel", assetId: "oak_deck_barrel", pos: [BARREL.at[0], 0, BARREL.at[1]] },
        ],
        actions: [
          { id: "dh_walk", characterId: "deckhand", type: "walk", fromFrame: BEATS.walkStart, toFrame: 82, targetPos: [DECKHAND_TO[0], 0, DECKHAND_TO[1]] },
          { id: "cap_point", characterId: "captain", type: "point", fromFrame: BEATS.point[0], toFrame: BEATS.point[1], hand: "R" },
          { id: "dh_salute", characterId: "deckhand", type: "salute", fromFrame: BEATS.salute[0], toFrame: BEATS.salute[1], hand: "R" },
        ],
        expressions: [
          { characterId: "deckhand", fromFrame: BEATS.deckhandGrins, preset: "grin", transitionFrames: 10 },
        ],
        dialogue: [
          { characterId: "captain", words: CAPTAIN_WORDS, voiceId: "en_captain" },
          { characterId: "deckhand", words: DECKHAND_WORDS, voiceId: "en_deckhand" },
        ],
        camera: {
          preset: "dolly",
          subjectId: "captain",
          fromPos: [5.7, 2.05, 1.45],
          toPos: [3.9, 1.7, 1.25],
          fromTarget: [0.9, 0.75, -1.0],
          toTarget: [1.35, 0.85, -0.6],
          fov: 50,
          fovEnd: 44,
          roll: 0,
          rollEnd: 1.2,
          avoidCollisions: false,
          captionSafe: true,
        },
        vfx: [],
        audioMarkers: [
          { frame: 0, event: "ship_creak_ambience", sfxQuery: "wood creak", db: -14, source: "manual" },
          { frame: BEATS.salute[0], event: "cloth_salute", sfxQuery: "whoosh cloth", db: -12, source: "manual" },
        ],
        dependencies: {
          assets: ["oak_deck_barrel", "polyhaven_kloppenheim_06", "polyhaven_rough_linen"],
          materials: ["painted_oak_staves", "pbr_linen"],
          animations: ["walk", "point", "salute"],
          characters: ["captain", "deckhand"],
        },
      },
    ],
  };
}
