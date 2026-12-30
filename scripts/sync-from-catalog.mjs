#!/usr/bin/env node
/**
 * Sync the metadata-only exercise database from https://movekit.com/catalog.json
 * (or a local --input <path> JSON file for testing) into data/exercises.json,
 * data/exercises.csv, data/taxonomies.json, data/muscles/<slug>.json,
 * data/equipment/<slug>.json, data/i18n/index.json, and marked count/badge/table
 * blocks in README.md.
 * Deterministically derives met, mechanic, forceType, and isUnilateral per exercise.
 * Zero external dependencies (Node 20+).
 */

import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { refreshCrosswalks } from "./build-crosswalks.mjs";

const CATALOG_URL = process.env.MOVEKIT_CATALOG_URL ?? "https://movekit.com/catalog.json";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = path.join(ROOT, "data");

const UNILATERAL_RE =
  /\b(single[- ]arm|single[- ]leg|single[- ]side|single[- ]hand|one[- ]arm|one[- ]leg|one[- ]hand|single[- ]legged|one[- ]legged|unilateral|alternating|alternate\b|split squat|bulgarian|lunge|lunges|step[- ]up|step[- ]down|pistol|skater|cossack|b[- ]stance|staggered|kickstand|side plank|side bend|copenhagen|suitcase|concentration curl|contralateral|ipsilateral|bird[- ]dog|dead bug|turkish get[- ]up|windmill|curtsy|archer|clamshell|fire hydrants?|donkey kick|glute kickback|cable kickback|cable tricep kickback|straight[- ]leg kickback|2-to-1|around the world|cross body|cross-body|half[- ]kneeling.*(?:press|row|chop|lift|curl|raise)|single\s+dumbbell\s+row|single\s+kettlebell|gorilla row|renegade rows?|hand-to-hand|standing cable hip abduction|bodyweight hip abduction|bayesian curl|cable external rotation|cable pallof press|wood ?chopper|standing cable chop|side[- ]lying|open book|quadruped.*hip extension|thread the needle|leg swings?|plank reach|plank shoulder tap|star plank|gluteus medius plank|eccentric calf lowers|box step[- ]over|bounds|a-skips|bicycle crunches|flutter kicks?|heel digs|commando pull[- ]up|walking knee hugs|loaded wrist-(?:extensor|flexor) eccentric|controlled forearm pronation|rotational medicine ball throw|banded ankle inversion|ankle eversion|band d2 flexion|rotator cuff endurance test|adductor slide|straight leg raise \(slr\)|suspension resisted rotation|suspension mountain climber|slider mountain climber|standing oblique crunch|hanging oblique side crunch|mini-band standing hip flexor march|marching|march in place|modified side plank)\b/i;

const ISOLATION_NAME_RE =
  /\b(curl|curls|extension|extensions|fly|flye|flyes|flies|raise|raises|shrug|shrugs|kickback|kickbacks|pullover|pullovers|skullcrusher|skull crusher|pushdown|pushdowns|calf|soleus|tibialis|wrist|forearm|adduction|abduction|pec deck|crossover|clamshell|fire hydrant|external rotation|internal rotation|face pull|reverse fly|rear delt|nordic|leg curl|leg extension|glute kickback|pronation|supination)\b/i;

const STATIC_NAME_RE =
  /\b(hold|holds|plank|planks|wall sit|isometric|dead hang|active hang|flexed[- ]arm hang|towel hang|bar hang|l-sit(?!\s+pull[- ]up)|hollow body hold|bridge hold|prying hold|stretch|stretches|pose|wall angel)\b/i;

const COMPOUND_PATTERNS = new Set(["Push", "Pull", "Squat", "Hinge", "Lunge", "Carry", "Plyometric"]);

export function deriveExerciseMetadata(ex) {
  const name = ex.name ?? "";
  const aliasesStr = (ex.aliases ?? []).join(" ");
  const pats = new Set(ex.movementPattern ?? []);
  const prims = new Set(ex.primaryMuscles ?? []);
  const eqs = new Set(ex.equipment ?? []);
  const diff = ex.difficulty ?? "intermediate";

  const isUnilateral =
    UNILATERAL_RE.test(name) ||
    /\b(single[- ]arm|single[- ]leg|one[- ]arm|one[- ]leg|unilateral)\b/i.test(aliasesStr);

  let mechanic = null;
  const isStretchOrMobilityOnly =
    (pats.has("Stretch") || pats.has("Mobility")) &&
    ![...pats].some((p) => COMPOUND_PATTERNS.has(p) || p === "Isolation" || p === "Core");
  const isPureCardio = pats.has("Cardio") && pats.size === 1;

  if (isStretchOrMobilityOnly) {
    mechanic = null;
  } else if (isPureCardio) {
    mechanic = /\b(burpee|bear crawl|mountain climber|thruster|jump|sled|battle rope|box jump)\b/i.test(
      name,
    )
      ? "compound"
      : null;
  } else if (pats.has("Isolation") && ![...pats].some((p) => COMPOUND_PATTERNS.has(p))) {
    mechanic = "isolation";
  } else if (pats.has("Hip Abduction") && ![...pats].some((p) => COMPOUND_PATTERNS.has(p))) {
    mechanic = "isolation";
  } else if (
    ISOLATION_NAME_RE.test(name) &&
    !/\b(squat|deadlift|lunge|bench press|overhead press|shoulder press|row|pull-up|pull up|chin-up|dip|thruster|clean|snatch|push-up|push up|hip thrust|glute bridge)\b/i.test(
      name,
    )
  ) {
    mechanic = "isolation";
  } else if ([...pats].some((p) => COMPOUND_PATTERNS.has(p))) {
    mechanic = "compound";
  } else if (pats.has("Core") || pats.has("Rotation")) {
    mechanic =
      /\b(plank|bear crawl|dead bug|bird dog|pallof|rollout|ab wheel|hanging|dragon flag|turkish|woodchop|chop|lift|body saw|walkout)\b/i.test(
        name,
      )
        ? "compound"
        : "isolation";
  } else {
    mechanic = (ex.secondaryMuscles ?? []).length >= 2 ? "compound" : "isolation";
  }

  let forceType = "other";
  if (STATIC_NAME_RE.test(name) || (pats.has("Stretch") && !pats.has("Hinge") && !pats.has("Lunge"))) {
    forceType = "static";
  } else if (pats.has("Hinge")) {
    forceType = "hinge";
  } else if (pats.has("Push") && !pats.has("Pull")) {
    forceType = "push";
  } else if (pats.has("Pull") && !pats.has("Push")) {
    forceType = "pull";
  } else if (pats.has("Squat") || pats.has("Lunge")) {
    forceType = "push";
  } else if (pats.has("Carry")) {
    forceType = "static";
  } else if (pats.has("Plyometric")) {
    forceType = "push";
  } else if (pats.has("Isolation") || pats.has("Hip Abduction")) {
    if (
      /\b(curl|row|pull|shrug|face pull|rear delt|reverse fly|abduction|clamshell|external rotation|nordic|leg curl|hip thrust|glute bridge|upright row|band pull)\b/i.test(
        name,
      )
    ) {
      forceType = "pull";
    } else if (
      /\b(press|pushdown|extension|fly|flye|raise|calf|soleus|tibialis|dip|kickback|adduction|chest)\b/i.test(
        name,
      )
    ) {
      forceType = "push";
    } else if (
      prims.has("Biceps") ||
      prims.has("Back") ||
      prims.has("Hamstrings") ||
      prims.has("Trapezius") ||
      prims.has("Forearms")
    ) {
      forceType = "pull";
    } else if (
      prims.has("Chest") ||
      prims.has("Triceps") ||
      prims.has("Quadriceps") ||
      prims.has("Calves") ||
      prims.has("Shoulders")
    ) {
      forceType = "push";
    } else {
      forceType = "other";
    }
  } else if (pats.has("Core")) {
    if (/\b(crunch|sit-up|situp|leg raise|knee raise|v-up|rollout|tuck|pike|toe touch|jackknife|pull)\b/i.test(name)) {
      forceType = "pull";
    } else if (/\b(pallof|press)\b/i.test(name)) {
      forceType = "push";
    } else {
      forceType = "other";
    }
  } else if (pats.has("Cardio") || pats.has("Mobility") || pats.has("Rotation")) {
    forceType = "other";
  }

  let met = 4.0;
  if (pats.has("Stretch")) {
    met = 2.3;
  } else if (pats.has("Mobility") && mechanic === null) {
    met = 2.5;
  } else if (pats.has("Cardio")) {
    if (/\b(walk|warmup|cooldown)\b/i.test(name)) met = 4.5;
    else if (
      /\b(sprint|burpee|battle rope|assault bike|jump rope|high-knees|hill climb|mountain climber|stair)\b/i.test(
        name,
      )
    ) {
      met = 8.0;
    } else if (/\b(swim|row|run|jog|elliptical|cycling|bike|arc trainer)\b/i.test(name)) {
      met = 7.0;
    } else {
      met = 6.5;
    }
  } else if (pats.has("Plyometric")) {
    met = diff === "advanced" ? 8.0 : diff === "intermediate" ? 7.5 : 6.8;
  } else if (pats.has("Carry")) {
    met = 6.0;
  } else if (forceType === "static") {
    met = pats.has("Core") ? 3.8 : 3.0;
  } else if (mechanic === "isolation") {
    met = diff === "advanced" ? 4.0 : diff === "intermediate" ? 3.5 : 3.0;
    if (prims.has("Neck") || prims.has("Forearms") || prims.has("Tibialis") || prims.has("Calves")) {
      met -= 0.4;
    }
    if (eqs.has("Barbell") || eqs.has("Kettlebell")) met += 0.3;
  } else if (mechanic === "compound") {
    const isLower =
      pats.has("Squat") ||
      pats.has("Hinge") ||
      pats.has("Lunge") ||
      prims.has("Quadriceps") ||
      prims.has("Glutes") ||
      prims.has("Hamstrings");
    if (isLower) {
      met = diff === "advanced" ? 6.5 : diff === "intermediate" ? 5.8 : 5.0;
    } else {
      met = diff === "advanced" ? 5.8 : diff === "intermediate" ? 5.0 : 4.2;
    }
    if (eqs.has("Barbell") || eqs.has("Kettlebell") || eqs.has("Sled")) met += 0.5;
    else if (eqs.has("Machine")) met -= 0.3;
  } else {
    met = 3.5;
  }
  met = Math.round(Math.max(2.0, Math.min(9.0, met)) * 10) / 10;

  return { met, mechanic, forceType, isUnilateral };
}

function parseArgs(argv) {
  let inputPath = null;
  let refreshCrosswalksFlag = false;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--input" && argv[i + 1]) {
      inputPath = argv[i + 1];
      i += 1;
    } else if (argv[i].startsWith("--input=")) {
      inputPath = argv[i].slice("--input=".length);
    } else if (argv[i] === "--refresh-crosswalks") {
      refreshCrosswalksFlag = true;
    }
  }
  return { inputPath, refreshCrosswalksFlag };
}

function slugify(label) {
  return String(label)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function csvEscape(value) {
  let str = value === null || value === undefined ? "" : String(value);
  // OWASP CSV formula-injection guard: prefix cells starting with =, +, -, @, tab, or CR.
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function replaceInlineMarker(text, key, value) {
  const re = new RegExp(`(<!-- movekit:${key} -->)[\\s\\S]*?(<!-- /movekit:${key} -->)`, "g");
  let count = 0;
  const updated = text.replace(re, (_m, open, close) => {
    count += 1;
    return `${open}${value}${close}`;
  });
  if (count === 0) {
    throw new Error(`README.md is missing inline sync marker <!-- movekit:${key} -->`);
  }
  return updated;
}

function replaceBlockMarker(text, key, body) {
  const re = new RegExp(`(<!-- movekit:${key}:start -->)[\\s\\S]*?(<!-- movekit:${key}:end -->)`);
  if (!re.test(text)) {
    throw new Error(`README.md is missing block sync marker <!-- movekit:${key}:start -->`);
  }
  const trimmed = body.replace(/^\n+|\n+$/g, "");
  return text.replace(re, (_m, open, close) => `${open}\n\n${trimmed}\n\n${close}`);
}

function replaceExercisesBadge(text, count) {
  const re = /(https:\/\/img\.shields\.io\/badge\/)\d+(-Exercises-[^"]*"\s+alt=")\d+( Exercises")/g;
  let hits = 0;
  const updated = text.replace(re, (_m, pre, mid, post) => {
    hits += 1;
    return `${pre}${count}${mid}${count}${post}`;
  });
  if (hits === 0) {
    throw new Error("README.md is missing auto-synced Exercises shields.io badge");
  }
  return updated;
}

async function syncI18nManifest({ exercises, muscleEntries, equipmentEntries, patternCounts, difficultyCounts }) {
  const indexPath = path.join(DATA_DIR, "i18n", "index.json");
  if (!existsSync(indexPath)) return null;

  const manifest = JSON.parse(await readFile(indexPath, "utf8"));
  const activeSlugs = new Set(exercises.map((ex) => ex.slug));
  const activeMuscles = muscleEntries.map((m) => m.name);
  const activeEquipment = equipmentEntries.map((e) => e.name);
  const activePatterns = [...patternCounts.keys()];
  const activeDifficulties = [...difficultyCounts.keys()];
  const totalExercises = exercises.length;

  for (const locMeta of manifest.locales ?? []) {
    const locPath = path.join(ROOT, locMeta.path);
    if (!existsSync(locPath)) continue;

    const locDoc = JSON.parse(await readFile(locPath, "utf8"));
    const exMap = locDoc.exercises ?? {};
    let locDirty = false;

    // Preserve all existing active translations; prune only slugs removed from a full catalog
    if (activeSlugs.size >= 500) {
      for (const existingSlug of Object.keys(exMap)) {
        if (!activeSlugs.has(existingSlug)) {
          delete exMap[existingSlug];
          locDirty = true;
        }
      }
    }

    let translatedExercises = 0;
    for (const slug of activeSlugs) {
      const item = exMap[slug];
      if (
        item &&
        typeof item.name === "string" &&
        item.name.trim().length > 0 &&
        typeof item.description === "string" &&
        item.description.trim().length > 0
      ) {
        translatedExercises += 1;
      }
    }

    const untranslatedCount = totalExercises - translatedExercises;
    const coverage = {
      exercises: translatedExercises,
      translatedExercises,
      totalExercises,
      untranslatedCount,
      muscles: activeMuscles.filter((m) => Boolean(locDoc.muscles?.[m])).length,
      equipment: activeEquipment.filter((e) => Boolean(locDoc.equipment?.[e])).length,
      movementPatterns: activePatterns.filter((p) => Boolean(locDoc.movementPatterns?.[p])).length,
      difficulties: activeDifficulties.filter((d) => Boolean(locDoc.difficulties?.[d])).length,
    };

    if (locDirty) {
      locDoc.coverage = {
        exercises: translatedExercises,
        muscles: coverage.muscles,
        equipment: coverage.equipment,
        movementPatterns: coverage.movementPatterns,
        difficulties: coverage.difficulties,
      };
      await writeFile(locPath, `${JSON.stringify(locDoc, null, 2)}\n`);
    }

    locMeta.coverage = coverage;
  }

  manifest.totalLanguages = (manifest.locales ?? []).length + 1;
  manifest.totalExercises = totalExercises;
  await writeFile(indexPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

async function loadCatalog(inputPath) {
  if (inputPath) {
    return JSON.parse(await readFile(path.resolve(inputPath), "utf8"));
  }
  const response = await fetch(CATALOG_URL, {
    headers: { Accept: "application/json", "User-Agent": "movekit-exercise-database-sync/1" },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${CATALOG_URL}: HTTP ${response.status}`);
  }
  return response.json();
}

async function main() {
  const { inputPath, refreshCrosswalksFlag } = parseArgs(process.argv.slice(2));
  const catalog = await loadCatalog(inputPath);
  if (!Array.isArray(catalog.exercises) || catalog.exercises.length === 0) {
    throw new Error("Catalog returned no exercises");
  }

  const exercises = [...catalog.exercises]
    .sort((a, b) => a.slug.localeCompare(b.slug))
    .map((ex) => ({
      ...ex,
      ...deriveExerciseMetadata(ex),
    }));

  const license = {
    name: catalog.license?.name ?? "CC BY 4.0",
    url: catalog.license?.url ?? "https://creativecommons.org/licenses/by/4.0/",
    attribution: catalog.license?.attribution ?? "MoveKit, https://movekit.com",
    note:
      catalog.license?.note ??
      "Structured exercise metadata only (CC BY 4.0). Watermarked previews on previews.movekit.com are for development, staging, and evaluation only (not production apps, redistribution, watermark removal, or AI training). Clean commercial clips, posters, and coaching cues require a MoveKit license: https://movekit.com/license",
  };

  const musclesMap = new Map();
  const equipmentMap = new Map();
  const difficultyCounts = new Map();
  const patternCounts = new Map();

  for (const ex of exercises) {
    for (const m of ex.primaryMuscles ?? []) {
      const list = musclesMap.get(m) ?? [];
      list.push(ex);
      musclesMap.set(m, list);
    }
    for (const eq of ex.equipment ?? []) {
      const list = equipmentMap.get(eq) ?? [];
      list.push(ex);
      equipmentMap.set(eq, list);
    }
    if (ex.difficulty) {
      difficultyCounts.set(ex.difficulty, (difficultyCounts.get(ex.difficulty) ?? 0) + 1);
    }
    for (const p of ex.movementPattern ?? []) {
      patternCounts.set(p, (patternCounts.get(p) ?? 0) + 1);
    }
  }

  const musclesDir = path.join(DATA_DIR, "muscles");
  const equipmentDir = path.join(DATA_DIR, "equipment");
  await rm(musclesDir, { recursive: true, force: true });
  await rm(equipmentDir, { recursive: true, force: true });
  await mkdir(musclesDir, { recursive: true });
  await mkdir(equipmentDir, { recursive: true });

  const muscleEntries = [...musclesMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, list]) => {
      const slug = slugify(name);
      return { name, slug, count: list.length, path: `data/muscles/${slug}.json`, list };
    });

  const equipmentEntries = [...equipmentMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, list]) => {
      const slug = slugify(name);
      return { name, slug, count: list.length, path: `data/equipment/${slug}.json`, list };
    });

  for (const entry of muscleEntries) {
    const doc = {
      muscle: entry.name,
      slug: entry.slug,
      count: entry.count,
      source: CATALOG_URL,
      license,
      exercises: entry.list,
    };
    await writeFile(path.join(musclesDir, `${entry.slug}.json`), `${JSON.stringify(doc, null, 2)}\n`);
  }

  for (const entry of equipmentEntries) {
    const doc = {
      equipment: entry.name,
      slug: entry.slug,
      count: entry.count,
      source: CATALOG_URL,
      license,
      exercises: entry.list,
    };
    await writeFile(path.join(equipmentDir, `${entry.slug}.json`), `${JSON.stringify(doc, null, 2)}\n`);
  }

  const exercisesDoc = {
    count: exercises.length,
    source: CATALOG_URL,
    license,
    about:
      catalog.about ??
      "MoveKit is a library of 3D exercise animations. This catalogue contains public data and watermarked preview links.",
    exercises,
  };
  await writeFile(path.join(DATA_DIR, "exercises.json"), `${JSON.stringify(exercisesDoc, null, 2)}\n`);

  const difficulties = [...difficultyCounts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, count]) => ({ name, count }));
  const patterns = [...patternCounts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, count]) => ({ name, count }));

  const taxonomiesDoc = {
    count: exercises.length,
    source: CATALOG_URL,
    license,
    muscles: muscleEntries.map(({ name, slug, count, path: filePath }) => ({ name, slug, count, path: filePath })),
    equipment: equipmentEntries.map(({ name, slug, count, path: filePath }) => ({ name, slug, count, path: filePath })),
    difficulties,
    patterns,
  };
  await writeFile(path.join(DATA_DIR, "taxonomies.json"), `${JSON.stringify(taxonomiesDoc, null, 2)}\n`);

  const csvColumns = [
    "id",
    "slug",
    "name",
    "aliases",
    "primaryMuscles",
    "secondaryMuscles",
    "equipment",
    "implementsNeeded",
    "movementPattern",
    "difficulty",
    "durationSeconds",
    "met",
    "mechanic",
    "forceType",
    "isUnilateral",
    "packs",
    "url",
    "poster",
    "preview",
  ];
  const csvLines = [csvColumns.join(",")];
  for (const ex of exercises) {
    const row = [
      ex.id,
      ex.slug,
      ex.name,
      (ex.aliases ?? []).join("; "),
      (ex.primaryMuscles ?? []).join("; "),
      (ex.secondaryMuscles ?? []).join("; "),
      (ex.equipment ?? []).join("; "),
      ex.implementsNeeded === null || ex.implementsNeeded === undefined ? "" : String(ex.implementsNeeded),
      (ex.movementPattern ?? []).join("; "),
      ex.difficulty,
      ex.durationSeconds,
      ex.met,
      ex.mechanic ?? "",
      ex.forceType,
      String(ex.isUnilateral),
      (ex.packs ?? []).join("; "),
      ex.url,
      ex.poster,
      ex.preview,
    ];
    csvLines.push(row.map(csvEscape).join(","));
  }
  await writeFile(path.join(DATA_DIR, "exercises.csv"), `${csvLines.join("\n")}\n`);

  // Refresh crosswalks when requested or missing on live sync (never fail offline --input tests)
  const hasCrosswalks =
    existsSync(path.join(DATA_DIR, "crosswalk-free-exercise-db.json")) &&
    existsSync(path.join(DATA_DIR, "crosswalk-exercisedb.json"));
  if (!inputPath && (refreshCrosswalksFlag || !hasCrosswalks)) {
    try {
      await refreshCrosswalks({ exercises });
    } catch (err) {
      if (!hasCrosswalks) throw err;
      console.warn(`Warning: kept existing crosswalks after upstream fetch failed (${err.message})`);
    }
  }

  // Keep data/i18n/index.json coverage counts synced with catalog growth
  const i18nManifest = await syncI18nManifest({
    exercises,
    muscleEntries,
    equipmentEntries,
    patternCounts,
    difficultyCounts,
  });

  // Update dynamic counts, shields badge, and taxonomy/i18n tables inside README.md without touching prose
  const readmePath = path.join(ROOT, "README.md");
  let readme = await readFile(readmePath, "utf8");
  readme = replaceExercisesBadge(readme, String(exercises.length));
  readme = replaceInlineMarker(readme, "count", String(exercises.length));
  readme = replaceInlineMarker(readme, "muscles", String(muscleEntries.length));
  readme = replaceInlineMarker(readme, "equipment", String(equipmentEntries.length));
  readme = replaceInlineMarker(readme, "difficulties", String(difficulties.length));
  readme = replaceInlineMarker(readme, "patterns", String(patterns.length));

  const diffOrder = ["beginner", "intermediate", "advanced"];
  const diffParts = diffOrder
    .filter((d) => difficultyCounts.has(d))
    .map((d) => `${d} (${difficultyCounts.get(d)})`);
  const diffInline =
    diffParts.length > 1
      ? `${diffParts.slice(0, -1).join(", ")}, or ${diffParts[diffParts.length - 1]}`
      : diffParts.join(", ");
  readme = replaceInlineMarker(readme, "difficulties-inline", diffInline);

  if (i18nManifest && Array.isArray(i18nManifest.locales)) {
    const i18nRows = [
      "| Locale | Native Name | Direction | Exercises | Static JSON |",
      "| --- | --- | --- | ---: | --- |",
      ...i18nManifest.locales.map((loc) => {
        const dir = loc.rtl ? "RTL" : "LTR";
        const cov = loc.coverage ?? {};
        const translated = cov.translatedExercises ?? cov.exercises ?? 0;
        const total = cov.totalExercises ?? exercises.length;
        return `| \`${loc.locale}\` | ${loc.nativeName} | ${dir} | ${translated} / ${total} | [\`${loc.path}\`](./${loc.path}) |`;
      }),
    ].join("\n");
    readme = replaceBlockMarker(readme, "i18n-table", i18nRows);
  }

  const musclesSorted = [...muscleEntries].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const muscleRows = [
    "| Muscle | Exercises | Static JSON |",
    "| --- | ---: | --- |",
    ...musclesSorted.map((m) => `| ${m.name} | ${m.count} | [\`${m.path}\`](./${m.path}) |`),
  ].join("\n");
  readme = replaceBlockMarker(readme, "muscles-table", muscleRows);

  const topEquipment = [...equipmentEntries]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 9);
  const equipmentRows = topEquipment
    .map((e) => `- ${e.name} (${e.count}): [\`${e.path}\`](./${e.path})`)
    .join("\n");
  readme = replaceBlockMarker(readme, "equipment-list", equipmentRows);

  await writeFile(readmePath, readme);

  console.log(
    `Synced ${exercises.length} exercises (${muscleEntries.length} muscles, ${equipmentEntries.length} equipment types) from ${inputPath ?? CATALOG_URL}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
