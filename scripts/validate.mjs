#!/usr/bin/env node
/**
 * Validate the MoveKit metadata-only exercise database repository.
 * Checks JSON structure, CSV row parity, muscle/equipment slices, zero raw media files,
 * license notice presence, and zero em/en dashes in prose/code.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FORBIDDEN_MEDIA_EXT = /\.(?:mp4|mov|webm|gif|webp|png|jpe?g|avif)$/i;
const REQUIRED_FIELDS = [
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

const problems = [];
const fail = (msg) => problems.push(msg);

// 1. Ensure no raw media files are committed and no em/en dashes exist in repo files
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    const rel = path.relative(ROOT, full);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (FORBIDDEN_MEDIA_EXT.test(entry.name)) {
      fail(`Forbidden binary media file committed: ${rel}`);
    }
    if (/\.(?:md|mjs|js|json|ya?ml)$/.test(entry.name) || ["LICENSE", "LICENSE-CODE", "NOTICE"].includes(entry.name)) {
      const text = readFileSync(full, "utf8");
      if (/[\u2013\u2014]/.test(text) && !rel.startsWith("data/")) {
        fail(`Em or en dash found in ${rel}`);
      }
    }
  }
}
walk(ROOT);

// 2. Verify required license & schema files
for (const req of ["LICENSE", "LICENSE-CODE", "NOTICE", "README.md", "schema/exercise.schema.json", "data/exercises.json", "data/exercises.csv", "data/taxonomies.json"]) {
  if (!existsSync(path.join(ROOT, req))) fail(`Missing required file: ${req}`);
}

// 3. Validate exercises.json
const db = JSON.parse(readFileSync(path.join(ROOT, "data/exercises.json"), "utf8"));
if (!Array.isArray(db.exercises) || db.exercises.length < 500) {
  fail(`Expected at least 500 exercises, found ${db.exercises?.length ?? 0}`);
}
if (db.count !== db.exercises.length) {
  fail(`count (${db.count}) !== exercises.length (${db.exercises.length})`);
}
const seenSlugs = new Set();
const seenIds = new Set();
for (const ex of db.exercises) {
  for (const field of REQUIRED_FIELDS) {
    if (!(field in ex)) fail(`Exercise ${ex.slug ?? ex.id} missing field "${field}"`);
  }
  if (seenSlugs.has(ex.slug)) fail(`Duplicate slug: ${ex.slug}`);
  if (seenIds.has(ex.id)) fail(`Duplicate id: ${ex.id}`);
  seenSlugs.add(ex.slug);
  seenIds.add(ex.id);
}

// 4. Validate CSV line count matches exercises + header
const csvLines = readFileSync(path.join(ROOT, "data/exercises.csv"), "utf8").trimEnd().split("\n");
if (csvLines.length !== db.exercises.length + 1) {
  fail(`CSV row mismatch: expected ${db.exercises.length + 1} lines, got ${csvLines.length}`);
}

// 5. Validate taxonomies & slice files
const tax = JSON.parse(readFileSync(path.join(ROOT, "data/taxonomies.json"), "utf8"));
if (tax.count !== db.exercises.length) fail("taxonomies.json count mismatch");
for (const group of [tax.muscles, tax.equipment]) {
  for (const entry of group) {
    const filePath = path.join(ROOT, entry.path);
    if (!existsSync(filePath)) {
      fail(`Missing taxonomy slice file: ${entry.path}`);
      continue;
    }
    const slice = JSON.parse(readFileSync(filePath, "utf8"));
    if (slice.count !== entry.count || slice.exercises.length !== entry.count) {
      fail(`Slice count mismatch in ${entry.path}`);
    }
  }
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`Validated movekit-dev/exercise-database: ${db.exercises.length} exercises, ${tax.muscles.length} muscles, ${tax.equipment.length} equipment slices, 0 media binaries.`);
