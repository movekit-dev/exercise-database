#!/usr/bin/env node
/**
 * Sync the metadata-only exercise database from https://movekit.com/catalog.json
 * (or a local --input <path> JSON file for testing) into data/exercises.json,
 * data/exercises.csv, data/taxonomies.json, data/muscles/<slug>.json,
 * data/equipment/<slug>.json, and marked count/table blocks in README.md.
 * Zero external dependencies (Node 20+).
 */

import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CATALOG_URL = process.env.MOVEKIT_CATALOG_URL ?? "https://movekit.com/catalog.json";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = path.join(ROOT, "data");

function parseArgs(argv) {
  let inputPath = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--input" && argv[i + 1]) {
      inputPath = argv[i + 1];
      i += 1;
    } else if (argv[i].startsWith("--input=")) {
      inputPath = argv[i].slice("--input=".length);
    }
  }
  return { inputPath };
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
  const re = new RegExp(`(<!-- movekit:${key}:start -->\\n)[\\s\\S]*?(\\n<!-- movekit:${key}:end -->)`);
  if (!re.test(text)) {
    throw new Error(`README.md is missing block sync marker <!-- movekit:${key}:start -->`);
  }
  return text.replace(re, `$1${body}$2`);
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
  const { inputPath } = parseArgs(process.argv.slice(2));
  const catalog = await loadCatalog(inputPath);
  if (!Array.isArray(catalog.exercises) || catalog.exercises.length === 0) {
    throw new Error("Catalog returned no exercises");
  }

  const exercises = [...catalog.exercises].sort((a, b) => a.slug.localeCompare(b.slug));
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
    about: catalog.about ?? "MoveKit is a library of 3D exercise animations. This catalogue contains public data and watermarked preview links.",
    exercises,
  };
  await writeFile(path.join(DATA_DIR, "exercises.json"), `${JSON.stringify(exercisesDoc, null, 2)}\n`);

  const difficulties = [...difficultyCounts.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, count]) => ({ name, count }));
  const patterns = [...patternCounts.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, count]) => ({ name, count }));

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
      (ex.packs ?? []).join("; "),
      ex.url,
      ex.poster,
      ex.preview,
    ];
    csvLines.push(row.map(csvEscape).join(","));
  }
  await writeFile(path.join(DATA_DIR, "exercises.csv"), `${csvLines.join("\n")}\n`);

  // Update dynamic counts and taxonomy tables inside README.md without touching prose
  const readmePath = path.join(ROOT, "README.md");
  let readme = await readFile(readmePath, "utf8");
  readme = replaceInlineMarker(readme, "count", String(exercises.length));
  readme = replaceInlineMarker(readme, "muscles", String(muscleEntries.length));
  readme = replaceInlineMarker(readme, "equipment", String(equipmentEntries.length));
  readme = replaceInlineMarker(readme, "difficulties", String(difficulties.length));
  readme = replaceInlineMarker(readme, "patterns", String(patterns.length));

  const diffOrder = ["beginner", "intermediate", "advanced"];
  const diffParts = diffOrder
    .filter((d) => difficultyCounts.has(d))
    .map((d) => `${d} (${difficultyCounts.get(d)})`);
  const diffInline = diffParts.length > 1
    ? `${diffParts.slice(0, -1).join(", ")}, or ${diffParts[diffParts.length - 1]}`
    : diffParts.join(", ");
  readme = replaceInlineMarker(readme, "difficulties-inline", diffInline);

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
