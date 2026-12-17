// SPDX-License-Identifier: MIT
// Local example only. No catalog sync changes, downloads or media fields.
import { readFileSync, realpathSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { checkRecipe, matchExercises } from "./bridge.js";

const read = (file) => JSON.parse(readFileSync(file, "utf8"));

export function audit(exercises, links, readRecipe) {
  const { map, missing, changed, retired } = matchExercises(exercises, links);
  const byId = new Map(exercises.map(row => [row.id, row]));
  const invalid = [];
  for (const { exercise_id: id, recipe } of map.entries) {
    try {
      checkRecipe(byId.get(id), recipe, readRecipe(recipe));
    } catch (error) {
      invalid.push({ id, recipe, reason: error.message });
    }
  }
  return { map, report: { total: exercises.length, verified: map.entries.length - invalid.length,
    missing, changed, retired, invalid } };
}

export function buildMap(exercises, links, readRecipe) {
  const { map, report } = audit(exercises, links, readRecipe);
  if (report.retired.length || report.changed.length) throw new Error("Missing or reassigned ID. Run --audit.");
  if (report.invalid.length) throw new Error(report.invalid[0].reason);
  return map;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , root, mode] = process.argv;
  if (!root || (mode && mode !== "--audit")) throw new Error("Usage: node examples/eml/export.mjs PATH_TO_EML [--audit]");
  const base = realpathSync(root);
  const local = (file) => {
    const path = realpathSync(join(base, file));
    if (!path.startsWith(base + sep)) throw new Error("Expected a file inside the EML checkout");
    return read(path);
  };
  const db = read(new URL("../../data/exercises.json", import.meta.url));
  if (db.count !== db.exercises.length || db.license.name !== "CC BY 4.0") throw new Error("Review catalog metadata");
  const links = local("integrations/movekit/crosswalk.json");
  if (mode) {
    const { report } = audit(db.exercises, links.entries, local);
    console.log(JSON.stringify(report, null, 2));
    if (report.verified !== report.total || report.retired.length) process.exitCode = 1;
  } else {
    const result = buildMap(db.exercises, links.entries, local);
    console.error(`${result.entries.length} of ${db.exercises.length} IDs mapped`);
    console.log(JSON.stringify(result, null, 2));
  }
}
