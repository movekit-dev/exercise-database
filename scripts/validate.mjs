#!/usr/bin/env node
/**
 * Validate the MoveKit metadata-only exercise database repository.
 * Checks JSON structure, derived metadata fields, CSV row parity, muscle/equipment slices,
 * crosswalk JSONs, 10-language i18n pack, HTML apps, zero raw media files,
 * license/attribution files, and zero em/en dashes across prose, HTML, scripts, and data.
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
  "met",
  "mechanic",
  "forceType",
  "isUnilateral",
  "packs",
  "url",
  "poster",
  "preview",
];
const VALID_MECHANICS = new Set(["compound", "isolation", null]);
const VALID_FORCE_TYPES = new Set(["push", "pull", "static", "hinge", "other"]);
const VALID_CONFIDENCE = new Set(["exact", "alias", "close"]);
const EXPECTED_LOCALES = ["pt-BR", "es", "de", "fr", "tr", "pl", "ko", "ja", "hi", "ar"];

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
    if (
      /\.(?:md|mjs|js|json|ya?ml|html|css)$/.test(entry.name) ||
      ["LICENSE-CODE", "NOTICE", ".gitattributes"].includes(entry.name)
    ) {
      const text = readFileSync(full, "utf8");
      if (/[\u2013\u2014]/.test(text)) {
        fail(`Em or en dash found in ${rel}`);
      }
    }
  }
}
walk(ROOT);

// 2. Verify required license, config, HTML, crosswalk, i18n & schema files
const requiredFiles = [
  "LICENSE",
  "LICENSE-CODE",
  "NOTICE",
  "ATTRIBUTION.md",
  "README.md",
  "context7.json",
  ".gitattributes",
  "index.html",
  "setup.html",
  "schema/exercise.schema.json",
  "data/exercises.json",
  "data/exercises.csv",
  "data/taxonomies.json",
  "data/crosswalk-free-exercise-db.json",
  "data/crosswalk-exercisedb.json",
  "data/i18n/index.json",
];
for (const req of requiredFiles) {
  if (!existsSync(path.join(ROOT, req))) fail(`Missing required file: ${req}`);
}

// Verify .gitattributes locks scripts/*.mjs as linguist-vendored
if (existsSync(path.join(ROOT, ".gitattributes"))) {
  const ga = readFileSync(path.join(ROOT, ".gitattributes"), "utf8");
  if (!ga.includes("scripts/*.mjs linguist-vendored")) {
    fail(".gitattributes missing scripts/*.mjs linguist-vendored rule");
  }
}

// Verify context7.json is valid JSON
if (existsSync(path.join(ROOT, "context7.json"))) {
  try {
    const c7 = JSON.parse(readFileSync(path.join(ROOT, "context7.json"), "utf8"));
    if (!c7.projectTitle) fail("context7.json missing projectTitle");
  } catch (err) {
    fail(`Invalid JSON in context7.json: ${err.message}`);
  }
}

// Verify index.html enforces lazy video guardrails
if (existsSync(path.join(ROOT, "index.html"))) {
  const indexHtml = readFileSync(path.join(ROOT, "index.html"), "utf8");
  if (!indexHtml.includes("IntersectionObserver")) {
    fail("index.html missing IntersectionObserver video egress guardrail");
  }
  if (!indexHtml.includes('loading="lazy"') && !indexHtml.includes('img.loading = "lazy"')) {
    fail("index.html missing lazy loading on poster images");
  }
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
  if (typeof ex.met !== "number" || Number.isNaN(ex.met) || ex.met < 1 || ex.met > 15) {
    fail(`Invalid met on ${ex.slug}: ${ex.met}`);
  }
  if (!VALID_MECHANICS.has(ex.mechanic)) {
    fail(`Invalid mechanic on ${ex.slug}: ${ex.mechanic}`);
  }
  if (!VALID_FORCE_TYPES.has(ex.forceType)) {
    fail(`Invalid forceType on ${ex.slug}: ${ex.forceType}`);
  }
  if (typeof ex.isUnilateral !== "boolean") {
    fail(`Invalid isUnilateral on ${ex.slug}: ${ex.isUnilateral}`);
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
const expectedMuscles = new Set(tax.muscles.map((m) => m.name));
const expectedEquipment = new Set(tax.equipment.map((e) => e.name));
const expectedPatterns = new Set(tax.patterns.map((p) => p.name));
const expectedDifficulties = new Set(tax.difficulties.map((d) => d.name));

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

// 6. Validate crosswalk JSONs
for (const cwRel of ["data/crosswalk-free-exercise-db.json", "data/crosswalk-exercisedb.json"]) {
  const full = path.join(ROOT, cwRel);
  if (!existsSync(full)) continue;
  const cw = JSON.parse(readFileSync(full, "utf8"));
  const entries = Object.entries(cw.byLegacyId ?? {});
  if (entries.length < 150) {
    fail(`${cwRel} has too few mapped entries: ${entries.length}`);
  }
  if (cw.matchedLegacyIds !== entries.length) {
    fail(`${cwRel} matchedLegacyIds (${cw.matchedLegacyIds}) !== byLegacyId length (${entries.length})`);
  }
  for (const [legacyId, rec] of entries) {
    if (!VALID_CONFIDENCE.has(rec.confidence)) {
      fail(`${cwRel} invalid confidence on ${legacyId}: ${rec.confidence}`);
    }
    if (!rec.movekitId || !rec.movekitSlug) {
      fail(`${cwRel} missing movekitId/movekitSlug on ${legacyId}`);
    }
    if (db.exercises.length >= 650 && !seenSlugs.has(rec.movekitSlug)) {
      fail(`${cwRel} references unknown movekitSlug ${rec.movekitSlug} for ${legacyId}`);
    }
  }
}

// 7. Validate 10-language i18n pack & index.json
const i18nIndexPath = path.join(ROOT, "data/i18n/index.json");
if (existsSync(i18nIndexPath)) {
  const manifest = JSON.parse(readFileSync(i18nIndexPath, "utf8"));
  if (!Array.isArray(manifest.locales) || manifest.locales.length !== EXPECTED_LOCALES.length) {
    fail(`data/i18n/index.json must list ${EXPECTED_LOCALES.length} locales, found ${manifest.locales?.length ?? 0}`);
  }
  for (const locale of EXPECTED_LOCALES) {
    const locFile = path.join(ROOT, "data/i18n", `${locale}.json`);
    if (!existsSync(locFile)) {
      fail(`Missing i18n locale file: data/i18n/${locale}.json`);
      continue;
    }
    const loc = JSON.parse(readFileSync(locFile, "utf8"));
    if (loc.locale !== locale) fail(`Locale mismatch in data/i18n/${locale}.json: ${loc.locale}`);
    if (locale === "ar" && loc.rtl !== true) fail("data/i18n/ar.json must have rtl: true");
    if (locale !== "ar" && loc.rtl !== false) fail(`data/i18n/${locale}.json must have rtl: false`);

    for (const m of expectedMuscles) {
      if (!loc.muscles?.[m]) fail(`data/i18n/${locale}.json missing muscle label "${m}"`);
    }
    for (const eq of expectedEquipment) {
      if (!loc.equipment?.[eq]) fail(`data/i18n/${locale}.json missing equipment label "${eq}"`);
    }
    for (const pat of expectedPatterns) {
      if (!loc.movementPatterns?.[pat]) fail(`data/i18n/${locale}.json missing movementPattern "${pat}"`);
    }
    for (const diff of expectedDifficulties) {
      if (!loc.difficulties?.[diff]) fail(`data/i18n/${locale}.json missing difficulty "${diff}"`);
    }

    const exMap = loc.exercises ?? {};
    let missingCount = 0;
    for (const slug of seenSlugs) {
      const item = exMap[slug];
      if (!item || typeof item.name !== "string" || !item.name.trim() || typeof item.description !== "string" || !item.description.trim()) {
        missingCount += 1;
      }
    }
    if (missingCount > 0) {
      fail(`data/i18n/${locale}.json missing or empty name/description for ${missingCount} exercises`);
    }
  }
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(
  `Validated movekit-dev/exercise-database: ${db.exercises.length} exercises, ${tax.muscles.length} muscles, ${tax.equipment.length} equipment slices, 2 crosswalks, ${EXPECTED_LOCALES.length} i18n locales, 0 media binaries, 0 em/en dashes.`,
);
