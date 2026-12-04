# MoveKit Exercise Database

<!-- movekit:count -->697<!-- /movekit:count --> exercises in JSON and CSV with canonical names, aliases, <!-- movekit:muscles -->16<!-- /movekit:muscles --> primary muscles, <!-- movekit:equipment -->29<!-- /movekit:equipment --> equipment types, movement patterns, difficulty levels, and working 3D MP4 preview links.

Query it directly from GitHub or jsDelivr CDN with no API key, no rate limits, and zero signup, or seed your workout app database in seconds.

<p align="center">
  <a href="https://movekit.com/library?utm_source=github&utm_medium=readme&utm_campaign=exercise-database">
    <img src="https://raw.githubusercontent.com/movekit-dev/movekit/main/assets/movekit-preview.gif" alt="MoveKit 3D exercise animations: Barbell Bench Press, Dumbbell Goblet Squat, Cable Row, and Kettlebell Swing" width="786" />
  </a>
</p>

<p align="center">
  <em>Every row includes a working watermarked 3D MP4 <code>preview</code> and WebP <code>poster</code> URL on <code>movekit.com</code> for instant prototyping. No binary media files live in this git repo so clones stay tiny; clean commercial H.264 MP4s and coaching cues ship via the <a href="https://movekit.com/docs?utm_source=github&utm_medium=readme&utm_campaign=exercise-database">MoveKit API</a>.</em>
</p>

[Browse all exercises](https://movekit.com/library?utm_source=github&utm_medium=readme&utm_campaign=exercise-database) | [Explore in Datasette Lite](https://lite.datasette.io/?csv=https://raw.githubusercontent.com/movekit-dev/exercise-database/main/data/exercises.csv) | [TypeScript SDK & CLI (`movekit`)](https://github.com/movekit-dev/movekit) | [Agent skills & MCP](https://github.com/movekit-dev/agent-skills) | [Live JSON source](https://movekit.com/catalog.json)

---

## Quickstart (no API key)

Every JSON and CSV file is mirrored on jsDelivr CDN and refreshed automatically as the MoveKit library grows:

| Endpoint | Contents |
| --- | --- |
| `https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/exercises.json` | All <!-- movekit:count -->697<!-- /movekit:count --> exercises (JSON) |
| `https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/exercises.csv` | All <!-- movekit:count -->697<!-- /movekit:count --> exercises (CSV) |
| `https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/taxonomies.json` | All <!-- movekit:muscles -->16<!-- /movekit:muscles --> muscles, <!-- movekit:equipment -->29<!-- /movekit:equipment --> equipment types, <!-- movekit:difficulties -->3<!-- /movekit:difficulties --> difficulties, and <!-- movekit:patterns -->14<!-- /movekit:patterns --> patterns |
| `https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/muscles/{slug}.json` | Exercises by primary muscle (`chest.json`, `quadriceps.json`, `back.json`, ...) |
| `https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/equipment/{slug}.json` | Exercises by equipment (`barbell.json`, `dumbbell.json`, `bodyweight.json`, ...) |

Pin a release tag like `@v1.0.20261203` in production if you want an immutable snapshot.

**JavaScript / React (with live 3D preview video)**

```tsx
const res = await fetch(
  "https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/muscles/chest.json",
);
const { exercises } = await res.json();
const ex = exercises[0];

// Watermarked 3D MP4 preview and WebP poster work out of the box for prototyping
// <video src={ex.preview} poster={ex.poster} autoPlay loop muted playsInline />
console.log(ex.name, ex.equipment, ex.preview);
```

**Python**

```python
import json, urllib.request

url = "https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/exercises.json"
with urllib.request.urlopen(url) as res:
    db = json.load(res)

dumbbell_chest = [
    (e["name"], e["preview"]) for e in db["exercises"]
    if "Chest" in e["primaryMuscles"] and "Dumbbell" in e["equipment"]
]
print(len(dumbbell_chest), dumbbell_chest[:3])
```

<details>
<summary>Swift, Flutter, and SQLite / Postgres seed examples</summary>

**Swift (iOS / SwiftUI)**

```swift
struct ExerciseCatalog: Decodable {
    let count: Int
    let exercises: [Exercise]
}

struct Exercise: Decodable, Identifiable {
    let id: String
    let slug: String
    let name: String
    let aliases: [String]
    let primaryMuscles: [String]
    let secondaryMuscles: [String]
    let equipment: [String]
    let difficulty: String
    let durationSeconds: Double
    let url: String
    let poster: String
    let preview: String
}

let url = URL(string: "https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/exercises.json")!
let (data, _) = try await URLSession.shared.data(from: url)
let catalog = try JSONDecoder().decode(ExerciseCatalog.self, from: data)
```

**Dart / Flutter**

```dart
import 'dart:convert';
import 'package:http/http.dart' as http;

final res = await http.get(Uri.parse(
  'https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/equipment/bodyweight.json',
));
final data = jsonDecode(res.body) as Map<String, dynamic>;
final first = (data['exercises'] as List).first as Map<String, dynamic>;
print('${first['name']}: ${first['preview']}');
```

**SQLite (one-liner from CSV)**

```bash
curl -fsSL https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/exercises.csv -o exercises.csv
sqlite3 exercises.db ".mode csv" ".import exercises.csv exercises"
sqlite3 exercises.db "SELECT name, equipment FROM exercises WHERE primaryMuscles LIKE '%Chest%' LIMIT 5;"
```

</details>

## How it compares

| | MoveKit `exercise-database` | `yuhonas/free-exercise-db` | ExerciseDB (AscendAPI) |
| --- | --- | --- | --- |
| **Exercises** | <!-- movekit:count -->697<!-- /movekit:count --> (growing continuously) | 876 (static archive) | 1,500 free V1 / 2,000+ to 11,000+ paid |
| **Data formats** | JSON, CSV, per-muscle & per-equipment slices, JSON Schema | JSON | REST JSON API |
| **Static CDN / no key** | Yes (GitHub + jsDelivr + `movekit.com/catalog.json`) | Yes (GitHub) | Free V1 hosted API; paid tiers via RapidAPI |
| **Visuals** | Working watermarked 3D MP4 & WebP preview URLs; clean commercial H.264 MP4s via MoveKit | Static start/end JPG photos (no video or animations) | 180p GIFs on free V1; paid GIF/video plans on RapidAPI |
| **Consistent style** | Single faceless 3D anatomical figure across all clips | Mixed archival gym photos | Mixed illustrations/videos by tier |
| **Commercial video path** | One-time purchase (self-host offline, no monthly API fee) or optional MoveKit Hosted | N/A (still photos only) | Recurring RapidAPI subscription |
| **Dataset license** | CC BY 4.0 (metadata); commercial license for clean videos | Unlicense (public domain) | Proprietary API terms |

*Third-party rows checked Dec 2026 on GitHub and AscendAPI docs.*

## Sample record

```json
{
  "id": "19",
  "slug": "barbell-bench-press",
  "name": "Barbell Bench Press",
  "aliases": [
    "Bench Press",
    "BB Bench Press",
    "Flat Barbell Bench Press",
    "Flat Barbell Chest Press",
    "Flat Bench Press"
  ],
  "primaryMuscles": ["Chest"],
  "secondaryMuscles": ["Triceps", "Shoulders"],
  "equipment": ["Barbell", "Bench"],
  "implementsNeeded": null,
  "movementPattern": ["Push"],
  "difficulty": "intermediate",
  "durationSeconds": 6.67,
  "packs": ["Complete Pack", "Gym Pack"],
  "url": "https://movekit.com/exercises/barbell-bench-press",
  "poster": "https://movekit.com/media/exercises/barbell-bench-press/poster-thumb.webp",
  "preview": "https://movekit.com/media/exercises/barbell-bench-press/video.mp4"
}
```

<details>
<summary>Full field reference (JSON Schema Draft 2020-12)</summary>

Validated by [`schema/exercise.schema.json`](./schema/exercise.schema.json):

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Stable numeric-string ID (use as your database primary/cache key) |
| `slug` | `string` | Canonical URL slug (`barbell-bench-press`) |
| `name` | `string` | Canonical display name |
| `aliases` | `string[]` | Alternate names and gym abbreviations (`Bench Press`, `BB Bench Press`) |
| `primaryMuscles` | `string[]` | Primary worked muscles (<!-- movekit:muscles -->16<!-- /movekit:muscles --> canonical groups) |
| `secondaryMuscles` | `string[]` | Supporting muscle groups |
| `equipment` | `string[]` | Required equipment (<!-- movekit:equipment -->29<!-- /movekit:equipment --> canonical types) |
| `implementsNeeded` | `1 \| 2 \| null` | `2` for a matched pair of dumbbells/kettlebells, `1` for one, `null` otherwise |
| `movementPattern` | `string[]` | Movement pattern (`Push`, `Pull`, `Squat`, `Hinge`, `Lunge`, `Core`, ...) |
| `difficulty` | `string` | <!-- movekit:difficulties-inline -->beginner (409), intermediate (239), or advanced (49)<!-- /movekit:difficulties-inline --> |
| `durationSeconds` | `number` | Length of the corresponding 3D animation clip in seconds |
| `packs` | `string[]` | MoveKit packs containing this exercise |
| `url` | `string` | Public MoveKit exercise page |
| `poster` | `string` | Watermarked WebP preview thumbnail URL on `movekit.com` for prototyping (not CC BY) |
| `preview` | `string` | Watermarked 3D MP4 preview video URL on `movekit.com` for prototyping (not CC BY) |

</details>

## Coverage by muscle and equipment

<details open>
<summary>Primary muscles (<!-- movekit:muscles -->16<!-- /movekit:muscles -->) and top equipment slices (<!-- movekit:equipment -->29<!-- /movekit:equipment --> total)</summary>

<!-- movekit:muscles-table:start -->
| Muscle | Exercises | Static JSON |
| --- | ---: | --- |
| Quadriceps | 158 | [`data/muscles/quadriceps.json`](./data/muscles/quadriceps.json) |
| Glutes | 153 | [`data/muscles/glutes.json`](./data/muscles/glutes.json) |
| Shoulders | 114 | [`data/muscles/shoulders.json`](./data/muscles/shoulders.json) |
| Back | 98 | [`data/muscles/back.json`](./data/muscles/back.json) |
| Chest | 80 | [`data/muscles/chest.json`](./data/muscles/chest.json) |
| Core | 77 | [`data/muscles/core.json`](./data/muscles/core.json) |
| Hamstrings | 52 | [`data/muscles/hamstrings.json`](./data/muscles/hamstrings.json) |
| Trapezius | 42 | [`data/muscles/trapezius.json`](./data/muscles/trapezius.json) |
| Triceps | 37 | [`data/muscles/triceps.json`](./data/muscles/triceps.json) |
| Biceps | 35 | [`data/muscles/biceps.json`](./data/muscles/biceps.json) |
| Calves | 28 | [`data/muscles/calves.json`](./data/muscles/calves.json) |
| Forearms | 21 | [`data/muscles/forearms.json`](./data/muscles/forearms.json) |
| Lower Back | 15 | [`data/muscles/lower-back.json`](./data/muscles/lower-back.json) |
| Adductors | 12 | [`data/muscles/adductors.json`](./data/muscles/adductors.json) |
| Tibialis | 5 | [`data/muscles/tibialis.json`](./data/muscles/tibialis.json) |
| Neck | 4 | [`data/muscles/neck.json`](./data/muscles/neck.json) |
<!-- movekit:muscles-table:end -->

Top equipment slices (all <!-- movekit:equipment -->29<!-- /movekit:equipment --> listed in [`data/taxonomies.json`](./data/taxonomies.json)):

<!-- movekit:equipment-list:start -->
- Bodyweight (169): [`data/equipment/bodyweight.json`](./data/equipment/bodyweight.json)
- Dumbbell (138): [`data/equipment/dumbbell.json`](./data/equipment/dumbbell.json)
- Bench (108): [`data/equipment/bench.json`](./data/equipment/bench.json)
- Barbell (91): [`data/equipment/barbell.json`](./data/equipment/barbell.json)
- Machine (82): [`data/equipment/machine.json`](./data/equipment/machine.json)
- Cable Machine (69): [`data/equipment/cable-machine.json`](./data/equipment/cable-machine.json)
- TRX (50): [`data/equipment/trx.json`](./data/equipment/trx.json)
- Kettlebell (38): [`data/equipment/kettlebell.json`](./data/equipment/kettlebell.json)
- Box (31): [`data/equipment/box.json`](./data/equipment/box.json)
<!-- movekit:equipment-list:end -->

</details>

## Upgrade to clean 3D videos and coaching cues

Prototype with the watermarked preview URLs in this dataset. When you are ready to ship clean, unwatermarked H.264 MP4 clips, exact first-frame posters, and audited step-by-step coaching cues:

```bash
# Pull the 12 sample clips straight into ./movekit/ (no API key needed)
npx movekit import

# Or connect your coding agent / AI workout coach (Claude Code, Cursor, Codex)
npx skills add movekit-dev/agent-skills
claude mcp add --transport http movekit https://movekit.com/mcp
```

Every MoveKit pack or single exercise is a one-time purchase that includes API access for self-hosting (with optional MoveKit Hosted streaming URLs from US$29/month). See [movekit.com/packs](https://movekit.com/packs?utm_source=github&utm_medium=readme&utm_campaign=exercise-database) and [movekit.com/docs](https://movekit.com/docs?utm_source=github&utm_medium=readme&utm_campaign=exercise-database).

## Refresh locally

```bash
node scripts/sync-from-catalog.mjs
node scripts/validate.mjs
```

## License and attribution

- **Exercise metadata (`data/`, `schema/`):** [CC BY 4.0](./LICENSE). Free to use in commercial and non-commercial apps with attribution:
  > Exercise data by [MoveKit](https://movekit.com), licensed under CC BY 4.0.
  (`rel="nofollow"` is fine.)
- **Scripts (`scripts/`):** [MIT License](./LICENSE-CODE).
- **Excluded media:** MoveKit 3D videos, posters, watermarked `preview` and `poster` media hosted on `movekit.com`, promotional README images, and licensed exercise instructions are **not** covered by CC BY 4.0 or MIT. Do not ship watermarked previews in production apps, remove watermarks, redistribute raw media, or train AI models on MoveKit animations. See [NOTICE](./NOTICE) and the [MoveKit License Agreement](https://movekit.com/license).
