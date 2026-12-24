// SPDX-License-Identifier: MIT
// Offline review of proposed metadata. Do not assign catalog IDs or edit generated data.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const data = (path) => read("../data/" + path);
const proposals = read("exercises.json");
const catalog = data("exercises.json").exercises;
const byId = new Map(catalog.map((row) => [row.id, row]));
const tax = data("taxonomies.json");
const names = new Map();
const close = new Map();
const locales = data("i18n/index.json").locales;

// Match punctuation, spacing, accents and common equipment/side abbreviations.
// Generic names and fuzzy matches still need comparison of the actual movements.
function key(value) {
  return value.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim()
    .replace(/\bdb\b/g, "dumbbell").replace(/\bkb\b/g, "kettlebell")
    .replace(/\b(one|single) (arm|leg)\b/g, "single $2")
    .replace(/\brdl\b/g, "romanian deadlift").replaceAll(" ", "");
}

function index(row, label) {
  for (const text of [row.name, ...row.aliases]) names.set(key(text), label);
}

for (const row of catalog) {
  index(row, row.id);
  names.set(key(row.slug), row.id);
}
for (const { locale } of locales) {
  for (const [slug, row] of Object.entries(data("i18n/" + locale + ".json").exercises)) {
    index(row, locale + "/" + slug);
  }
}
for (const file of readdirSync(new URL("../data/", import.meta.url))) {
  if (!/^crosswalk-.*\.json$/.test(file)) continue;
  for (const row of Object.values(data(file).byLegacyId)) {
    if (row.confidence === "close") {
      const term = key(row.legacyName);
      if (!close.has(term)) close.set(term, new Set());
      close.get(term).add(row.movekitId);
    } else {
      names.set(key(row.legacyName), row.movekitId);
    }
  }
}

const allowed = (items, extra = []) => new Set([...items.map((x) => x.name), ...extra]);
const fields = {
  equipment: allowed(tax.equipment, ["Ab Wheel"]),
  primaryMuscles: allowed(tax.muscles, ["Hip Flexors"]),
  secondaryMuscles: allowed(tax.muscles),
  movementPattern: allowed(tax.patterns),
};

const recipes = new Set();
for (const row of proposals) {
  const { slug, name, aliases, recipe, compareWith } = row;
  assert.match(slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.equal(key(slug), key(name), slug);
  assert(Array.isArray(aliases) && aliases.length, slug);
  for (const term of [name, ...aliases]) {
    const k = key(term);
    assert(k && !names.has(k), term + " overlaps " + names.get(k));
    names.set(k, slug);
    for (const id of close.get(k) ?? []) {
      assert(compareWith.includes(id), term + " needs comparison with " + id);
    }
  }
  assert(compareWith.length && compareWith.every((id) => byId.has(id)), slug);
  assert(row.distinction.trim(), slug);
  for (const [field, choices] of Object.entries(fields)) {
    const values = row[field];
    assert(Array.isArray(values) && (values.length || field === "secondaryMuscles"), slug);
    assert(values.every((v) => choices.has(v)), slug + " has unknown " + field);
  }
  assert(allowed(tax.difficulties).has(row.difficulty), slug);
  const handheld = row.equipment.some((item) => ["Kettlebell", "Dumbbell"].includes(item));
  assert.equal(row.implementsNeeded, handheld ? 1 : null, slug);
  assert.match(recipe, /^(exercises|integrations\/studio\/recipes)\/[a-z0-9-]+\.json$/);
  assert(!recipes.has(recipe), recipe);
  recipes.add(recipe);
  const id = recipe.split("/").pop().slice(0, -5);
  assert.equal(row.eml, "https://agrim.github.io/exercise-markup-language/?id=" + id);
  assert.equal(row.model, "https://agrim.github.io/3d-human-exercise-model/?id=" + id);
}

console.error("Checked %d proposals against %d exercises and %d translation packs.",
  proposals.length, catalog.length, locales.length);
if (process.argv.includes("--map")) {
  const entries = proposals.map(({ slug, recipe }) => ({ exercise_id: "proposal:" + slug, recipe }));
  console.log(JSON.stringify({ format: "eml-web-map-v1", entries }, null, 2));
}
