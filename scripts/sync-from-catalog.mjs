#!/usr/bin/env node
/**
 * Sync the metadata-only exercise database from https://movekit.com/catalog.json
 * into data/exercises.json, data/exercises.csv, data/taxonomies.json,
 * data/muscles/<slug>.json, and data/equipment/<slug>.json.
 * Zero external dependencies (Node 20+).
 */

import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CATALOG_URL = process.env.MOVEKIT_CATALOG_URL ?? "https://movekit.com/catalog.json";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = path.join(ROOT, "data");

function slugify(label) {
  return String(label)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function csvEscape(value) {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function main() {
  const response = await fetch(CATALOG_URL, {
    headers: { Accept: "application/json", "User-Agent": "movekit-exercise-database-sync/1" },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${CATALOG_URL}: HTTP ${response.status}`);
  }
  const catalog = await response.json();
  if (!Array.isArray(catalog.exercises) || catalog.exercises.length === 0) {
    throw new Error("Catalog returned no exercises");
  }

  const exercises = [...catalog.exercises].sort((a, b) => a.slug.localeCompare(b.slug));
  const license = {
    name: catalog.license?.name ?? "CC BY 4.0",
    url: catalog.license?.url ?? "https://creativecommons.org/licenses/by/4.0/",
    attribution: catalog.license?.attribution ?? "MoveKit, https://movekit.com",
    note: "Data only. This licence grants no rights to MoveKit media or posters. Licensed videos and posters: https://movekit.com/license",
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

  const taxonomiesDoc = {
    count: exercises.length,
    source: CATALOG_URL,
    license,
    muscles: muscleEntries.map(({ name, slug, count, path: filePath }) => ({ name, slug, count, path: filePath })),
    equipment: equipmentEntries.map(({ name, slug, count, path: filePath }) => ({ name, slug, count, path: filePath })),
    difficulties: [...difficultyCounts.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, count]) => ({ name, count })),
    patterns: [...patternCounts.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, count]) => ({ name, count })),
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

  console.log(
    `Synced ${exercises.length} exercises (${muscleEntries.length} muscles, ${equipmentEntries.length} equipment types) from ${CATALOG_URL}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
