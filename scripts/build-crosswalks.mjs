#!/usr/bin/env node
/**
 * Build deterministic, equipment-guarded ID crosswalks mapping legacy exercise
 * IDs from yuhonas/free-exercise-db and ExerciseDB (hasaneyldrm/exercises-dataset)
 * to canonical MoveKit id and slug values.
 * Zero external dependencies (Node 20+).
 */

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = path.join(ROOT, "data");

export const YUHONAS_URL =
  process.env.MOVEKIT_YUHONAS_URL ??
  "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json";

export const EXERCISEDB_URL =
  process.env.MOVEKIT_EXERCISEDB_URL ??
  "https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/legacy/exercises.json";

export const EXERCISEDB_FALLBACK_URL =
  "https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/7455efae41b330c265e7cd4b78dfa848e7ce5ebd/data/exercises.json";

const STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "on",
  "with",
  "of",
  "to",
  "in",
  "at",
  "for",
  "and",
  "or",
  "by",
  "using",
  "version",
  "v2",
  "male",
  "female",
]);

const EQUIP_WORDS = new Set([
  "barbell",
  "dumbbell",
  "kettlebell",
  "cable",
  "band",
  "machine",
  "smith",
  "bodyweight",
  "suspension",
  "medicine",
  "stability",
  "sled",
  "landmine",
  "ez",
  "plate",
  "rope",
  "lever",
  "weighted",
  "assisted",
  "trap",
]);

const SPECIALTY_VARIANTS = new Set([
  "preacher",
  "spider",
  "concentration",
  "scott",
  "zercher",
  "jefferson",
  "pendlay",
  "arnold",
  "landmine",
  "goblet",
  "hack",
  "sissy",
  "pistol",
  "cossack",
  "bulgarian",
  "sumo",
  "romanian",
  "deficit",
  "snatch",
  "clean",
  "jerk",
  "guillotine",
  "jm",
  "bayesian",
  "pallof",
  "nordic",
  "copenhagen",
  "turkish",
  "floor",
  "stabilityball",
  "bosu",
  "kneeling",
  "halfkneeling",
  "incline",
  "decline",
  "onearm",
  "oneleg",
  "alternating",
  "reverse",
  "twisting",
  "inner",
  "wide",
  "close",
  "narrow",
  "behind",
  "overhead",
  "military",
  "seated",
  "prone",
  "weighted",
  "leaning",
]);

const POSTURE_OPPOSITIONS = [
  ["seated", "standing"],
  ["seated", "lying"],
  ["standing", "lying"],
  ["prone", "standing"],
  ["prone", "seated"],
];

// Manually audited ExerciseDB exclusions (posture, grip, implement count, attachment, or machine mismatches)
const EXERCISEDB_EXCLUSIONS = new Set([
  "0068", "0151", "0178", "0224", "0323", "0355", "0397", "0400", "0407",
  "0545", "0550", "0660", "0762", "0830", "0846", "0851", "1368", "1459",
  "1623", "1646", "1648", "1671", "1674", "1723", "2144", "3147", "3286",
  "3312", "3313", "3563", "3643", "3670",
]);

// Manually audited ExerciseDB overrides verified against English instructions
const EXERCISEDB_OVERRIDES = {
  "0009": ["assisted-dip-machine", "close"],
  "0017": ["machine-assisted-pull-up", "alias"],
  "0019": ["assisted-dip-machine", "close"],
  "0043": ["barbell-squat", "exact"],
  "0052": ["jm-press", "alias"],
  "0118": ["underhand-barbell-row", "alias"],
  "0198": ["lat-pulldown", "alias"],
  "0200": ["cable-rope-pushdown", "exact"],
  "0201": ["cable-bar-pushdown", "alias"],
  "0241": ["machine-cable-v-bar-push-downs", "alias"],
  "0248": ["lying-cambered-barbell-row", "exact"],
  "0308": ["dumbbell-chest-fly", "alias"],
  "0315": ["dumbbell-incline-curl", "exact"],
  "0378": ["dumbbell-rear-delt-fly", "alias"],
  "0401": ["dumbbell-wrist-curl", "alias"],
  "0416": ["dumbbell-curl", "exact"],
  "0474": ["hanging-straight-leg-raise", "alias"],
  "0576": ["machine-chest-press", "alias"],
  "0577": ["machine-chest-press", "alias"],
  "0585": ["machine-leg-extension", "exact"],
  "0592": ["machine-preacher-curl", "exact"],
  "0594": ["machine-seated-calf-raises", "exact"],
  "0597": ["machine-hip-abduction", "exact"],
  "0598": ["machine-hip-adduction", "exact"],
  "0739": ["machine-leg-press", "alias"],
  "0788": ["behind-the-neck-press", "exact"],
  "0860": ["cable-tricep-kickback", "exact"],
  "1261": ["cable-decline-bench-press", "alias"],
  "1299": ["incline-machine-chest-press", "alias"],
  "1300": ["decline-machine-chest-press", "alias"],
  "1391": ["leg-press-calf-raise", "alias"],
  "1412": ["barbell-wrist-curl", "alias"],
  "1425": ["machine-45-degree-single-leg-press", "exact"],
  "1438": ["kettlebell-seated-overhead-press", "alias"],
  "2462": ["straight-bar-dip", "alias"],
};

const CONFLICT_PAIRS = [
  ["incline", "decline"],
  ["incline", "flat"],
  ["decline", "flat"],
  ["front", "back"],
  ["front", "rear"],
  ["front", "lateral"],
  ["rear", "lateral"],
  ["internal", "external"],
  ["flexion", "extension"],
  ["adduction", "abduction"],
  ["pronated", "supinated"],
  ["sumo", "romanian"],
  ["wide", "close"],
  ["wide", "narrow"],
  ["left", "right"],
  ["seated", "standing"],
  ["seated", "lying"],
  ["standing", "lying"],
  ["prone", "standing"],
  ["prone", "seated"],
  ["overhead", "lying"],
  ["floor", "military"],
  ["floor", "overhead"],
  ["floor", "bench"],
  ["bench", "stabilityball"],
  ["bulgarian", "reverse"],
  ["forward", "reverse"],
  ["curl", "extension"],
  ["press", "fly"],
  ["press", "row"],
  ["push", "pull"],
];

const MAJOR_EQUIP = new Set([
  "barbell",
  "dumbbell",
  "kettlebell",
  "cable",
  "band",
  "machine",
  "bodyweight",
  "suspension",
  "medicine-ball",
  "foam-roller",
]);

const YUHONAS_TAXONOMY_MAPS = {
  primaryMuscles: {
    abdominals: "Core",
    abductors: "Glutes",
    adductors: "Adductors",
    biceps: "Biceps",
    calves: "Calves",
    chest: "Chest",
    forearms: "Forearms",
    glutes: "Glutes",
    hamstrings: "Hamstrings",
    lats: "Back",
    "lower back": "Lower Back",
    "middle back": "Back",
    neck: "Neck",
    quadriceps: "Quadriceps",
    shoulders: "Shoulders",
    traps: "Trapezius",
    triceps: "Triceps",
  },
  equipment: {
    bands: "Band",
    barbell: "Barbell",
    "body only": "Bodyweight",
    cable: "Cable Machine",
    dumbbell: "Dumbbell",
    "e-z curl bar": "Barbell",
    "exercise ball": "Stability Ball",
    "foam roll": "Foam Roller",
    kettlebells: "Kettlebell",
    machine: "Machine",
    "medicine ball": "Medicine Ball",
    other: "Bodyweight",
  },
  difficulty: {
    beginner: "beginner",
    intermediate: "intermediate",
    expert: "advanced",
  },
};

const EXERCISEDB_TAXONOMY_MAPS = {
  targetToPrimaryMuscle: {
    abductors: "Glutes",
    abs: "Core",
    adductors: "Adductors",
    biceps: "Biceps",
    calves: "Calves",
    "cardiovascular system": "Quadriceps",
    delts: "Shoulders",
    forearms: "Forearms",
    glutes: "Glutes",
    hamstrings: "Hamstrings",
    lats: "Back",
    "levator scapulae": "Trapezius",
    pectorals: "Chest",
    quads: "Quadriceps",
    "serratus anterior": "Core",
    spine: "Lower Back",
    traps: "Trapezius",
    triceps: "Triceps",
    "upper back": "Back",
  },
  movekitPrimaryMuscleToBodyPart: {
    Adductors: "upper legs",
    Back: "back",
    Biceps: "upper arms",
    Calves: "lower legs",
    Chest: "chest",
    Core: "waist",
    Forearms: "lower arms",
    Glutes: "upper legs",
    Hamstrings: "upper legs",
    "Lower Back": "back",
    Neck: "neck",
    Quadriceps: "upper legs",
    Shoulders: "shoulders",
    Tibialis: "lower legs",
    Trapezius: "back",
    Triceps: "upper arms",
  },
  equipment: {
    assisted: "Machine",
    band: "Band",
    barbell: "Barbell",
    "body weight": "Bodyweight",
    "bosu ball": "Bodyweight",
    cable: "Cable Machine",
    dumbbell: "Dumbbell",
    "elliptical machine": "Machine",
    "ez barbell": "Barbell",
    hammer: "Machine",
    kettlebell: "Kettlebell",
    "leverage machine": "Machine",
    "medicine ball": "Medicine Ball",
    "olympic barbell": "Barbell",
    "resistance band": "Band",
    roller: "Foam Roller",
    rope: "Battle Ropes",
    "skierg machine": "Machine",
    "sled machine": "Sled",
    "smith machine": "Machine",
    "stability ball": "Stability Ball",
    "stationary bike": "Bicycle",
    "stepmill machine": "Machine",
    tire: "Bodyweight",
    "trap bar": "Barbell",
    "upper body ergometer": "Machine",
    weighted: "Weight Plate",
    "wheel roller": "Bodyweight",
  },
};

function normalizeText(input) {
  return String(input || "")
    .toLowerCase()
    .replace(/\((?:male|female)\)/gi, " ")
    .replace(/\bpush[- ]?ups?\b/g, "pushup")
    .replace(/\bpull[- ]?ups?\b/g, "pullup")
    .replace(/\bchin[- ]?ups?\b/g, "chinup")
    .replace(/\bsit[- ]?ups?\b/g, "situp")
    .replace(/\bstep[- ]?ups?\b/g, "stepup")
    .replace(/\bpull[- ]?downs?\b/g, "pulldown")
    .replace(/\bpush[- ]?downs?\b/g, "pushdown")
    .replace(/\bface[- ]?pulls?\b/g, "facepull")
    .replace(/\bkick[- ]?backs?\b/g, "kickback")
    .replace(/\bdead[- ]?lifts?\b/g, "deadlift")
    .replace(/\bskull[- ]?crushers?\b/g, "skullcrusher")
    .replace(/\bflyes\b|\bflies\b/g, "fly")
    .replace(/\bpresses\b/g, "press")
    .replace(/\bcrunches\b/g, "crunch")
    .replace(/\blunges\b/g, "lunge")
    .replace(/\bsquats\b/g, "squat")
    .replace(/\bcurls\b/g, "curl")
    .replace(/\brows\b/g, "row")
    .replace(/\braises\b/g, "raise")
    .replace(/\bdips\b/g, "dip")
    .replace(/\bshrugs\b/g, "shrug")
    .replace(/\bextensions\b/g, "extension")
    .replace(/\btwists\b/g, "twist")
    .replace(/\bplanks\b/g, "plank")
    .replace(/\bbridges\b/g, "bridge")
    .replace(/\bthrusts\b/g, "thrust")
    .replace(/\bswings\b/g, "swing")
    .replace(/\bglutes\b/g, "glute")
    .replace(/\btriceps\b/g, "tricep")
    .replace(/\bbiceps\b/g, "bicep")
    .replace(/\bcalves\b/g, "calf")
    .replace(/\bshoulders\b/g, "shoulder")
    .replace(/\bhamstrings\b/g, "hamstring")
    .replace(/\bquadriceps\b|\bquads\b/g, "quad")
    .replace(/\babdominals\b|\babs\b/g, "ab")
    .replace(/\bdb\b/g, "dumbbell")
    .replace(/\bbb\b/g, "barbell")
    .replace(/\bkb\b/g, "kettlebell")
    .replace(/\be[- ]?z[- ]?bar\b|\bez barbell\b|\bez curl bar\b/g, "ez bar")
    .replace(/\bsingle[- ]arm\b|\bone[- ]arm\b|\b1[- ]arm\b/g, "onearm")
    .replace(/\bsingle[- ]leg\b|\bone[- ]leg\b|\b1[- ]leg\b/g, "oneleg")
    .replace(/\bswiss ball\b|\bexercise ball\b|\bphysio ball\b|\bstability ball\b/g, "stabilityball")
    .replace(/\bmedicine ball\b|\bmed ball\b/g, "medball")
    .replace(/\bsmith machine\b/g, "smith")
    .replace(/\bresistance band\b|\bbanded\b|\bbands\b/g, "band")
    .replace(/\bbody weight\b|\bbody only\b/g, "bodyweight")
    .replace(/\boverhead\b|\bohp\b/g, "overhead")
    .replace(/\brdl\b/g, "romanian deadlift")
    .replace(/\bsldl\b/g, "stiff leg deadlift")
    .replace(/\bstiff[- ]legged\b|\bstraight[- ]leg\b/g, "stiff leg")
    .replace(/\bclose[- ]grip\b/g, "close grip")
    .replace(/\bwide[- ]grip\b/g, "wide grip")
    .replace(/\bneutral[- ]grip\b/g, "neutral grip")
    .replace(/\bunderhand\b|\breverse[- ]grip\b/g, "reverse grip")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tokenize(input) {
  return normalizeText(input)
    .split(/\s+/)
    .filter((t) => t && !STOP_WORDS.has(t));
}

function mapEquipBuckets(rawList) {
  const buckets = new Set();
  for (const raw of rawList) {
    const s = String(raw || "").toLowerCase();
    if (!s || s === "none" || s === "other") continue;
    if (s.includes("barbell") || s.includes("e-z") || s.includes("ez") || s.includes("trap bar")) {
      buckets.add("barbell");
    } else if (s.includes("dumbbell")) {
      buckets.add("dumbbell");
    } else if (s.includes("kettlebell")) {
      buckets.add("kettlebell");
    } else if (s.includes("cable")) {
      buckets.add("cable");
    } else if (s.includes("band")) {
      buckets.add("band");
    } else if (
      s.includes("smith") ||
      s.includes("machine") ||
      s.includes("leverage") ||
      s.includes("assisted") ||
      s.includes("sled")
    ) {
      buckets.add("machine");
    } else if (
      s.includes("body") ||
      s === "pull-up bar" ||
      s === "dip bars" ||
      s === "wall" ||
      s === "chair"
    ) {
      buckets.add("bodyweight");
    } else if (s.includes("suspension")) {
      buckets.add("suspension");
    } else if (s.includes("medicine")) {
      buckets.add("medicine-ball");
    } else if (s.includes("ball")) {
      buckets.add("stability-ball");
    } else if (s.includes("foam") || s === "roller") {
      buckets.add("foam-roller");
    } else if (s.includes("plate") || s.includes("weighted")) {
      buckets.add("plate");
    } else if (s.includes("rope")) {
      buckets.add("rope");
    } else if (
      s.includes("bike") ||
      s.includes("bicycle") ||
      s.includes("ergometer") ||
      s.includes("elliptical") ||
      s.includes("skierg") ||
      s.includes("stepmill")
    ) {
      buckets.add("cardio");
    }
  }
  return buckets;
}

function equipCompatible(mkEquip, legEquip) {
  const a = new Set([...mkEquip].filter((x) => MAJOR_EQUIP.has(x)));
  const b = new Set([...legEquip].filter((x) => MAJOR_EQUIP.has(x)));
  if (a.size === 0 || b.size === 0) return true;
  for (const x of a) {
    if (b.has(x)) return true;
  }
  return false;
}

function mapMuscleFamily(list) {
  const out = new Set();
  for (const m of list) {
    const s = String(m || "").toLowerCase();
    if (["chest", "pectorals"].includes(s)) out.add("chest");
    else if (["back", "lats", "middle back", "upper back", "trapezius", "traps", "levator scapulae"].includes(s)) {
      out.add("back");
    } else if (["lower back", "spine"].includes(s)) {
      out.add("back");
      out.add("lower-back");
    } else if (["shoulders", "delts"].includes(s)) out.add("shoulders");
    else if (s === "biceps") out.add("biceps");
    else if (s === "triceps") out.add("triceps");
    else if (s === "forearms") out.add("forearms");
    else if (["core", "abdominals", "abs", "serratus anterior", "waist"].includes(s)) out.add("core");
    else if (["quadriceps", "quads", "upper legs", "hamstrings", "glutes", "abductors", "adductors"].includes(s)) {
      out.add("legs");
    } else if (["calves", "tibialis", "lower legs"].includes(s)) out.add("calves");
    else if (s === "neck") out.add("neck");
    else if (["cardiovascular system", "cardio"].includes(s)) out.add("cardio");
  }
  return out;
}

function hasPostureConflict(toksA, toksB) {
  const setA = new Set(toksA);
  const setB = new Set(toksB);
  for (const [x, y] of POSTURE_OPPOSITIONS) {
    if (
      (setA.has(x) && setB.has(y) && !setA.has(y) && !setB.has(x)) ||
      (setA.has(y) && setB.has(x) && !setA.has(x) && !setB.has(y))
    ) {
      return true;
    }
  }
  return false;
}

function hasCloseConflict(toksA, toksB) {
  const setA = new Set(toksA);
  const setB = new Set(toksB);

  for (const [x, y] of CONFLICT_PAIRS) {
    if (
      (setA.has(x) && setB.has(y) && !setA.has(y) && !setB.has(x)) ||
      (setA.has(y) && setB.has(x) && !setA.has(x) && !setB.has(y))
    ) {
      return true;
    }
  }

  for (const v of SPECIALTY_VARIANTS) {
    if (setA.has(v) !== setB.has(v)) {
      return true;
    }
  }

  const eqA = [...setA].filter((t) => EQUIP_WORDS.has(t));
  const eqB = [...setB].filter((t) => EQUIP_WORDS.has(t));
  if (eqA.length > 0 && eqB.length > 0 && !eqA.some((t) => setB.has(t))) {
    return true;
  }

  return false;
}

function jaccard(a, b) {
  const sa = new Set(a);
  const sb = new Set(b);
  let inter = 0;
  for (const x of sa) {
    if (sb.has(x)) inter += 1;
  }
  const union = sa.size + sb.size - inter;
  return union === 0 ? 0 : inter / union;
}

function matchDataset(movekitExercises, legacyList, extractFields, meta) {
  const mkBySlug = new Map();
  const mkIndex = movekitExercises.map((ex) => {
    mkBySlug.set(ex.slug, ex);
    const canonNorm = normalizeText(ex.name);
    const canonToks = tokenize(ex.name);
    const canonSetKey = [...new Set(canonToks)].sort().join(" ");
    const aliasForms = (ex.aliases ?? []).map((al) => {
      const norm = normalizeText(al);
      const toks = tokenize(al);
      return { norm, toks, setKey: [...new Set(toks)].sort().join(" ") };
    });
    const muscles = mapMuscleFamily([...(ex.primaryMuscles ?? []), ...(ex.secondaryMuscles ?? [])]);
    if ((ex.movementPattern ?? []).includes("Cardio")) muscles.add("cardio");
    return {
      ex,
      canonNorm,
      canonToks,
      canonSetKey,
      aliasForms,
      equip: mapEquipBuckets(ex.equipment ?? []),
      muscles,
    };
  });

  const sortedLegacy = [...legacyList].sort((a, b) =>
    String(extractFields(a).id).localeCompare(String(extractFields(b).id)),
  );

  const byLegacyId = {};
  const byMovekitSlug = {};
  const confidenceCounts = { exact: 0, alias: 0, close: 0 };
  const exclusions = meta.exclusions ?? new Set();
  const overrides = meta.overrides ?? {};

  for (const item of sortedLegacy) {
    const { id, name, equip, muscles } = extractFields(item);
    const legacyId = String(id);
    const displayName = String(name).replace(/в°/g, "°");

    if (exclusions.has(legacyId)) continue;

    if (Object.hasOwn(overrides, legacyId)) {
      const [targetSlug, conf] = overrides[legacyId];
      const targetEx = mkBySlug.get(targetSlug);
      if (targetEx) {
        confidenceCounts[conf] += 1;
        byLegacyId[legacyId] = {
          movekitId: targetEx.id,
          movekitSlug: targetEx.slug,
          movekitName: targetEx.name,
          legacyName: displayName,
          confidence: conf,
          matchReason: "curated-reviewed",
        };
        if (!byMovekitSlug[targetEx.slug]) byMovekitSlug[targetEx.slug] = [];
        byMovekitSlug[targetEx.slug].push({ legacyId, legacyName: displayName, confidence: conf });
      }
      continue;
    }

    const legNorm = normalizeText(name);
    const legToks = tokenize(name);
    const legSetKey = [...new Set(legToks)].sort().join(" ");
    const legEquip = mapEquipBuckets(equip);
    const legMuscles = mapMuscleFamily(muscles);

    let best = null;

    for (const m of mkIndex) {
      if (!equipCompatible(m.equip, legEquip)) continue;

      const muscleOverlap =
        legMuscles.size === 0 ||
        m.muscles.size === 0 ||
        [...legMuscles].some((x) => m.muscles.has(x));
      if (!muscleOverlap) continue;

      if (m.canonNorm === legNorm || (legToks.length >= 2 && m.canonSetKey === legSetKey)) {
        best = {
          m,
          confidence: "exact",
          score: 1.0,
          matchReason: m.canonNorm === legNorm ? "canonical-name" : "canonical-token-set",
        };
        break;
      }

      for (const al of m.aliasForms) {
        if (al.norm === legNorm || (legToks.length >= 2 && al.setKey === legSetKey)) {
          if (hasPostureConflict(legToks, m.canonToks)) continue;
          if (!best || best.score < 0.95) {
            best = {
              m,
              confidence: "alias",
              score: 0.95,
              matchReason: al.norm === legNorm ? "alias-name" : "alias-token-set",
            };
          }
        }
      }
      if (best && best.score >= 0.95) continue;

      const candidates = [m.canonToks, ...m.aliasForms.map((a) => a.toks)];
      for (const candToks of candidates) {
        if (hasCloseConflict(legToks, candToks) || hasCloseConflict(legToks, m.canonToks)) continue;
        const j = jaccard(legToks, candToks);
        const legCore = legToks.filter((t) => !EQUIP_WORDS.has(t));
        const candCore = candToks.filter((t) => !EQUIP_WORDS.has(t));
        const jCore = legCore.length >= 2 && candCore.length >= 2 ? jaccard(legCore, candCore) : 0;
        const score = Math.max(j, jCore >= 0.85 ? jCore * 0.9 : 0);
        if (score >= 0.78 && (!best || score > best.score)) {
          best = {
            m,
            confidence: "close",
            score,
            matchReason: j >= 0.78 ? "token-jaccard" : "core-name-equip-match",
          };
        }
      }
    }

    if (best) {
      confidenceCounts[best.confidence] += 1;
      byLegacyId[legacyId] = {
        movekitId: best.m.ex.id,
        movekitSlug: best.m.ex.slug,
        movekitName: best.m.ex.name,
        legacyName: displayName,
        confidence: best.confidence,
        matchReason: best.matchReason,
      };
      if (!byMovekitSlug[best.m.ex.slug]) {
        byMovekitSlug[best.m.ex.slug] = [];
      }
      byMovekitSlug[best.m.ex.slug].push({
        legacyId,
        legacyName: displayName,
        confidence: best.confidence,
      });
    }
  }

  const sortedByMovekitSlug = Object.fromEntries(
    Object.entries(byMovekitSlug).sort((a, b) => a[0].localeCompare(b[0])),
  );

  const matchedCount = Object.keys(byLegacyId).length;
  const coveragePercent = legacyList.length > 0 ? Math.round((matchedCount / legacyList.length) * 1000) / 10 : 0;

  return {
    schemaVersion: "1.0",
    sourceDataset: meta.sourceDataset,
    sourceUrl: meta.sourceUrl,
    license: "CC BY 4.0",
    attribution: "MoveKit, https://movekit.com",
    sourceCount: legacyList.length,
    movekitCount: movekitExercises.length,
    matchedLegacyIds: matchedCount,
    coveragePercent,
    uniqueMovekitMatched: Object.keys(sortedByMovekitSlug).length,
    confidenceCounts,
    taxonomyMaps: meta.taxonomyMaps,
    byLegacyId,
    byMovekitSlug: sortedByMovekitSlug,
  };
}

export function buildCrosswalkDocs({
  exercises,
  yuhonasData,
  exerciseDbData,
  yuhonasSourceUrl = YUHONAS_URL,
  exerciseDbSourceUrl = EXERCISEDB_URL,
}) {
  const freeExerciseDb = matchDataset(
    exercises,
    yuhonasData,
    (x) => ({
      id: x.id,
      name: x.name,
      equip: x.equipment ? [x.equipment] : [],
      muscles: [...(x.primaryMuscles ?? []), ...(x.secondaryMuscles ?? [])],
    }),
    {
      sourceDataset: "yuhonas/free-exercise-db",
      sourceUrl: yuhonasSourceUrl,
      taxonomyMaps: YUHONAS_TAXONOMY_MAPS,
    },
  );

  const exerciseDb = matchDataset(
    exercises,
    exerciseDbData,
    (x) => ({
      id: x.id,
      name: x.name,
      equip: x.equipment ? [x.equipment] : [],
      muscles: [x.target, x.body_part, ...(x.secondary_muscles ?? [])].filter(Boolean),
    }),
    {
      sourceDataset: "ExerciseDB (hasaneyldrm/exercises-dataset legacy text archive)",
      sourceUrl: exerciseDbSourceUrl,
      taxonomyMaps: EXERCISEDB_TAXONOMY_MAPS,
      exclusions: EXERCISEDB_EXCLUSIONS,
      overrides: EXERCISEDB_OVERRIDES,
    },
  );

  return { freeExerciseDb, exerciseDb };
}

async function loadJsonSource(localPath, urls) {
  const list = Array.isArray(urls) ? urls : [urls];
  if (localPath) {
    return {
      data: JSON.parse(await readFile(path.resolve(localPath), "utf8")),
      sourceUrl: list[0],
    };
  }
  let lastErr = null;
  for (const url of list) {
    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "movekit-exercise-database-crosswalk/1" },
    });
    if (response.ok) return { data: await response.json(), sourceUrl: url };
    lastErr = new Error(`Failed to fetch ${url}: HTTP ${response.status}`);
  }
  throw lastErr;
}

export async function refreshCrosswalks({ exercises, yuhonasPath = null, exerciseDbPath = null }) {
  const [yuhonasRes, exerciseDbRes] = await Promise.all([
    loadJsonSource(yuhonasPath, YUHONAS_URL),
    loadJsonSource(exerciseDbPath, [EXERCISEDB_URL, EXERCISEDB_FALLBACK_URL]),
  ]);

  const { freeExerciseDb, exerciseDb } = buildCrosswalkDocs({
    exercises,
    yuhonasData: yuhonasRes.data,
    exerciseDbData: exerciseDbRes.data,
    yuhonasSourceUrl: yuhonasRes.sourceUrl,
    exerciseDbSourceUrl: exerciseDbRes.sourceUrl,
  });

  await writeFile(
    path.join(DATA_DIR, "crosswalk-free-exercise-db.json"),
    `${JSON.stringify(freeExerciseDb, null, 2)}\n`,
  );
  await writeFile(
    path.join(DATA_DIR, "crosswalk-exercisedb.json"),
    `${JSON.stringify(exerciseDb, null, 2)}\n`,
  );

  return { freeExerciseDb, exerciseDb };
}

function parseArgs(argv) {
  let yuhonasPath = null;
  let exerciseDbPath = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--yuhonas" && argv[i + 1]) {
      yuhonasPath = argv[i + 1];
      i += 1;
    } else if (argv[i] === "--exercisedb" && argv[i + 1]) {
      exerciseDbPath = argv[i + 1];
      i += 1;
    }
  }
  return { yuhonasPath, exerciseDbPath };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { yuhonasPath, exerciseDbPath } = parseArgs(process.argv.slice(2));
  const db = JSON.parse(await readFile(path.join(DATA_DIR, "exercises.json"), "utf8"));
  const { freeExerciseDb, exerciseDb } = await refreshCrosswalks({
    exercises: db.exercises,
    yuhonasPath,
    exerciseDbPath,
  });
  console.log(
    `Built crosswalks: free-exercise-db (${freeExerciseDb.matchedLegacyIds} legacy -> ${freeExerciseDb.uniqueMovekitMatched} MoveKit: ${JSON.stringify(freeExerciseDb.confidenceCounts)}), ExerciseDB (${exerciseDb.matchedLegacyIds} legacy -> ${exerciseDb.uniqueMovekitMatched} MoveKit: ${JSON.stringify(exerciseDb.confidenceCounts)})`,
  );
}
