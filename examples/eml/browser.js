// SPDX-License-Identifier: MIT
// Only loaded on a recipe or map request. The catalog and the user's filters stay local.
import { checkRecipe, matchExercises } from "./bridge.js";

const revision = "ac5110f51af963dca3824702d80838e3c824646b";
const project = "agrim/exercise-markup-language";
let pending;

async function read(path, signal) {
  const url = `https://raw.githubusercontent.com/${project}/${revision}/${path}`;
  const response = await fetch(url, {
    credentials: "omit", referrerPolicy: "no-referrer", redirect: "error",
    signal: signal || AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error("Could not load EML");
  return response.json();
}

export async function mapFor(rows) {
  // A failed or malformed response must not poison the next attempt.
  pending ??= read("integrations/movekit/crosswalk.json");
  try {
    const { entries } = await pending;
    return matchExercises(rows, entries).map;
  } catch (error) {
    pending = null;
    throw error;
  }
}

export async function recipeFor(row, signal) {
  const { entries } = await mapFor([row]);
  if (!entries.length) return null;
  const { recipe } = entries[0];
  const doc = await read(recipe, AbortSignal.any([signal, AbortSignal.timeout(15000)]));
  checkRecipe(row, recipe, doc);
  return { doc, source: `https://github.com/${project}/blob/${revision}/${recipe}` };
}
