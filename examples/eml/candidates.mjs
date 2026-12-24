// SPDX-License-Identifier: MIT
// List unlinked movements for editorial review. This never writes catalog data.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2];
if (!root) throw new Error("Usage: node examples/eml/candidates.mjs PATH_TO_EML");
const read = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));
const covered = new Set(read("integrations/movekit/crosswalk.json").entries.map((row) => row.recipe));
const candidates = [];
for (const dir of ["exercises", "integrations/studio/recipes"]) {
  for (const file of readdirSync(join(root, dir)).sort()) {
    const path = dir + "/" + file;
    if (!file.endsWith(".json") || covered.has(path)) continue;
    const { id, title, equipment } = read(path);
    const query = "?id=" + encodeURIComponent(id);
    candidates.push({
      title, equipment: [...new Set(equipment.map((item) => item.kind))],
      recipe: "https://agrim.github.io/exercise-markup-language/" + query,
      model: "https://agrim.github.io/3d-human-exercise-model/" + query,
    });
  }
}
console.log(JSON.stringify(candidates, null, 2));
