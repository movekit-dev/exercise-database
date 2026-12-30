// SPDX-License-Identifier: MIT
// Shared by the offline Node example and the optional browser tools.
const pathPattern = /^(?:exercises|integrations\/movekit\/recipes)\/([a-z0-9-]+)\.json$/;

function identities(rows, source) {
  const ids = new Map();
  const slugs = new Set();
  for (const row of rows) {
    if (typeof row.id !== "string" || !/^\d+$/.test(row.id) ||
        typeof row.slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug)) {
      throw new Error("Invalid " + source + " ID or slug");
    }
    if (ids.has(row.id)) throw new Error("Duplicate " + source + " ID " + row.id);
    if (slugs.has(row.slug)) throw new Error("Duplicate " + source + " slug " + row.slug);
    ids.set(row.id, row);
    slugs.add(row.slug);
  }
  return ids;
}

export function checkRecipe(row, recipe, doc) {
  const match = pathPattern.exec(recipe);
  if (!match || doc.id !== match[1] || doc.eml !== "1.1" ||
      !Array.isArray(doc.phases) || !doc.phases.length || !Array.isArray(doc.equipment)) {
    throw new Error("Wrong recipe for " + row.id);
  }
  const weights = doc.equipment.filter(({ kind }) => ["dumbbell", "kettlebell"].includes(kind));
  if (weights.length !== (row.implementsNeeded ?? 0) ||
      weights.some(({ kind }) => !row.equipment.some((name) => name.toLowerCase() === kind))) {
    throw new Error("Review weight type and count for " + row.id);
  }
}

// Never guess from similar names. Preserve the caller's order, even for a filtered slice.
export function matchExercises(exercises, links) {
  const rows = identities(exercises, "MoveKit");
  const byId = identities(links, "EML");
  const recipes = new Set();
  for (const { id, recipe } of links) {
    const key = typeof recipe === "string" && pathPattern.exec(recipe)?.[1];
    if (!key || recipes.has(key)) throw new Error("Invalid or duplicate recipe for " + id);
    recipes.add(key);
  }
  const entries = [], missing = [], changed = [];
  for (const { id, slug } of exercises) {
    const link = byId.get(id);
    if (!link) missing.push({ id, slug });
    else if (link.slug !== slug) changed.push({ id, slug, previous: link.slug });
    else entries.push({ exercise_id: id, recipe: link.recipe });
  }
  const retired = links.filter(link => !rows.has(link.id));
  return { map: { format: "eml-web-map-v1", entries }, missing, changed, retired };
}
