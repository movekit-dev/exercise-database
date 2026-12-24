# From MoveKit IDs to interactive movements

Review a legacy match, inspect how a movement is described, or build a local player for just the movements your app uses. The examples join MoveKit metadata to independent [Exercise Markup Language (EML)](https://github.com/agrim/exercise-markup-language) recipes and the [Interactive 3D Human Exercise Model](https://github.com/agrim/3d-human-exercise-model).

Try the [dumbbell goblet squat](https://agrim.github.io/3d-human-exercise-model/embed.html?movekit=106&slug=dumbbell-goblet-squat) and [kettlebell goblet squat](https://agrim.github.io/3d-human-exercise-model/embed.html?movekit=298&slug=kettlebell-goblet-squat). Compare the load in the model with the equipment in the [EML source](https://agrim.github.io/exercise-markup-language/?movekit=298&slug=kettlebell-goblet-squat). Timing, cues, grips and schematic equipment can differ from the MoveKit previews. Check the movement before adopting it.

## Try the database browser

Serve the database root with `python3 -m http.server 8000 --bind 127.0.0.1`.

1. Open [MoveKit #106](http://127.0.0.1:8000/#exercise/106/dumbbell-goblet-squat). Choose **Interactive 3D**, drag to rotate, slow playback or jump to a phase. **MoveKit preview** returns to the original media. **Copy link** shares the MoveKit record with its ID and slug, without your search or filters.
2. In the developer tabs choose **EML recipe** and **Load EML from GitHub**. Copy or download the editable JSON. **3D embed** provides HTML with attribution for a hosted player.
3. In [Setup → ExerciseDB id map](http://127.0.0.1:8000/setup.html#migrate), try ExerciseDB ID `0025`. **Review movement** opens the matched MoveKit record. Check the confidence and equipment, especially for close matches.
4. Search or apply filters, then expand **Filters → Export filtered exercises for offline 3D playback**. Prepare and download the map. All results are considered, including cards beyond the visible page. Check the matched count. The map contains only matching string IDs and relative recipe paths.

The original preview remains the default. The optional player loads only after selection in a script-only sandbox on `agrim.github.io`. It needs WebGL 2. The map and recipe controls fetch JSON from a pinned revision on `raw.githubusercontent.com`. No catalog rows, searches or filter settings are uploaded. The hosted player looks up the selected ID and slug against its current crosswalk. Use the offline build below for a fixed snapshot.

## Build an offline player

Use Node 22.12+ and Python 3.11+. Start in the database root. Clone the EML source once and follow its [installation instructions](https://github.com/agrim/exercise-markup-language#try-it).

```sh
git clone https://github.com/agrim/exercise-markup-language.git ../eml
git -C ../eml checkout c1d5cc9c12bbcca7f88f99c8282d1316148eac05
python3 -m venv ../eml/.venv
. ../eml/.venv/bin/activate
python -m pip install -r ../eml/requirements.txt
```

Use a fresh output directory outside the database. For a subset, copy the downloaded map to `../demo/map.json` in place of the Node export command.

```sh
mkdir ../demo
node examples/eml/export.mjs ../eml > ../demo/map.json
python ../eml/integrations/web/export_bundle.py --mapping ../demo/map.json --out ../demo/assets --fps 16
python ../eml/integrations/web/package_preview.py --out ../demo/preview
cp examples/eml/offline.html ../demo/index.html
python -m http.server 8001 --bind 127.0.0.1 --directory ../demo
```

Open [the local player](http://127.0.0.1:8001/), search by recipe name or MoveKit ID, choose a match and click **View movement**. Playback uses only local files. Keep the bundle, matching renderer and credits together. See the [browser and React adapter](https://github.com/agrim/exercise-markup-language/tree/c1d5cc9c12bbcca7f88f99c8282d1316148eac05/integrations/web) for integration in an existing library.

## Check a catalog update

```sh
node --test examples/eml/export.test.mjs
node examples/eml/export.mjs ../eml --audit
node examples/eml/candidates.mjs ../eml
```

The audit reports new, reassigned, retired and invalid entries. It exits nonzero for incomplete coverage. Ambiguous IDs, slugs or recipe keys and unsafe paths fail immediately. The default export omits unmapped additions, rejects stale links and checks recipe identity, version and handheld weights. Neither command executes code from the EML checkout. Review changes before updating the pinned [crosswalk](https://github.com/agrim/exercise-markup-language/blob/c1d5cc9c12bbcca7f88f99c8282d1316148eac05/integrations/movekit/crosswalk.json) in `browser.js` and these instructions. Normal catalog sync and validation do not depend on EML.

The pinned snapshot covers MoveKit IDs 1 through 708. [Review the newest 11 movements from two angles](https://github.com/agrim/exercise-markup-language/tree/c1d5cc9c12bbcca7f88f99c8282d1316148eac05/integrations/movekit/review), or step through the release and pickup in the [medicine ball slam](https://agrim.github.io/3d-human-exercise-model/embed.html?movekit=703&slug=medicine-ball-slam).

The audit flags new IDs until they have matching recipes. Their MoveKit previews and share links remain available. When updating the pin, verify the covered IDs and update the availability check in `index.html`.

The candidate report lists 11 unlinked core recipes and eight Studio recipes. Three describe existing aliases for IDs 45, 265 and 531. The [proposal table](../../proposals/) compares the other 16 with their nearest catalog matches and links to each demonstration. Run `node proposals/check.mjs` after a catalog update to check for new overlaps.

Exercise data by [MoveKit](https://movekit.com), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The mapping selects IDs and adds recipe paths. No MoveKit preview, poster or licensed coaching content is bundled. [MoveKit media terms](../../NOTICE), [example code license](../../LICENSE-CODE), [EML license](https://github.com/agrim/exercise-markup-language/blob/main/LICENSE) and [model credits](https://github.com/agrim/3d-human-exercise-model/blob/main/Revision/Sources/ExerciseDummy/Resources/ATTRIBUTION.md) apply separately.
