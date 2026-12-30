import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { audit, buildMap } from "./export.mjs";
import { matchExercises } from "./bridge.js";
import { mapFor, recipeFor } from "./browser.js";

const row = { id: "01", slug: "kb-squat", implementsNeeded: 1, equipment: ["Kettlebell"] };
const link = { id: row.id, slug: row.slug, recipe: "exercises/goblet-squat.json" };
const recipe = () => ({ eml: "1.1", id: "goblet-squat", equipment: [{ kind: "kettlebell" }], phases: [{ id: "lower" }] });
const other = { ...row, id: "1", slug: "other" };
const second = { id: "1", slug: "other", recipe: "integrations/movekit/recipes/other.json" };

test("preserves string IDs, omits unmatched rows and emits only exporter fields", () => {
  assert.deepEqual(buildMap([row, other], [link], recipe), {
    format: "eml-web-map-v1", entries: [{ exercise_id: "01", recipe: link.recipe }],
  });
});

test("rejects ambiguous identities, stale mappings and differing weights", () => {
  assert.throws(() => buildMap([row, row], [link], recipe), /Duplicate/);
  assert.throws(() => buildMap([row], [link, link], recipe), /Duplicate/);
  assert.throws(() => buildMap([row], [link, { ...second, slug: row.slug }], recipe), /slug/);
  assert.throws(() => buildMap([row], [link, { ...second, recipe: link.recipe }], recipe), /recipe/);
  for (const patch of [{ id: 1 }, { slug: "other" }, { recipe: "../file.json" },
                       { recipe: "https://example.org/x.json" }, { recipe: "exercises/other.json" }]) {
    assert.throws(() => buildMap([row], [{ ...link, ...patch }], recipe));
  }
  for (const patch of [{ implementsNeeded: 2 }, { equipment: ["Dumbbell"] }]) {
    assert.throws(() => buildMap([{ ...row, ...patch }], [link], recipe), /weight/);
  }
});

test("rejects malformed recipe bodies without guessing a movement", () => {
  for (const patch of [{ eml: "2" }, { id: "other" }, { phases: "invalid" }, { phases: [] }, { equipment: null }]) {
    assert.throws(() => buildMap([row], [link], () => ({ ...recipe(), ...patch })), /Wrong recipe/);
  }
});

test("audit separates new, reassigned, retired and invalid records", () => {
  const added = { ...row, id: "7", slug: "new" };
  const retired = { ...link, id: "5", slug: "old", recipe: "exercises/old.json" };
  const { report } = audit([row, { ...other, slug: "changed" }, added], [link, second, retired],
    () => { throw new Error("missing file"); });
  assert.equal(report.verified, 0);
  assert.deepEqual(report.missing, [{ id: "7", slug: "new" }]);
  assert.deepEqual(report.changed, [{ id: "1", slug: "changed", previous: "other" }]);
  assert.deepEqual(report.retired, [retired]);
  assert.deepEqual(report.invalid, [{ id: "01", recipe: link.recipe, reason: "missing file" }]);
});

test("filter export is independent of page size, order, translations and media", () => {
  const { exercises } = JSON.parse(readFileSync(new URL("../../data/exercises.json", import.meta.url)));
  const links = exercises.map(({ id, slug }) => ({ id, slug, recipe: "exercises/ex-" + id + ".json" }));
  const filtered = exercises.slice(1, 101).reverse().map(ex => ({ ...ex, name: "別名" }));
  const { map } = matchExercises(filtered, links);
  assert.deepEqual(map.entries.map(r => r.exercise_id), filtered.map(r => r.id));
  assert.doesNotMatch(JSON.stringify(map), /別名|preview|poster|https:/);
  assert.deepEqual(matchExercises([other], [link]).map.entries, []);
});

test("browser uses a pinned, credential-free source, retries failure and checks the recipe", async t => {
  let fail = true;
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push(url);
    assert.match(url, /^https:\/\/raw\.githubusercontent\.com\/agrim\/exercise-markup-language\/[0-9a-f]{40}\//);
    assert.equal(options.referrerPolicy, "no-referrer");
    assert.equal(options.credentials, "omit");
    if (fail) return new Response("", { status: 503 });
    return Response.json(url.endsWith("crosswalk.json") ? { entries: [link] } : recipe());
  });
  await assert.rejects(mapFor([row]), /load EML/);
  fail = false;
  const { signal } = new AbortController();
  assert.equal(await recipeFor({ ...row, slug: "renamed" }, signal), null);
  assert.deepEqual((await recipeFor(row, signal)).doc, recipe());
  await assert.rejects(recipeFor({ ...row, implementsNeeded: 2 }, signal), /weight/);
  assert.equal(calls.length, 4);
});
