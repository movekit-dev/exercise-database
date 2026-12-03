# MoveKit Exercise Database

Open CC BY 4.0 metadata for <!-- movekit:count -->678<!-- /movekit:count --> exercises from [MoveKit](https://movekit.com): canonical names, aliases, <!-- movekit:muscles -->16<!-- /movekit:muscles --> primary muscles, <!-- movekit:equipment -->29<!-- /movekit:equipment --> equipment types, movement patterns, and difficulty levels in JSON and CSV.

Query it directly via GitHub and jsDelivr CDN with no API key or rate limits, or seed your workout app database in seconds.

<p align="center">
  <a href="https://movekit.com/library">
    <img src="https://raw.githubusercontent.com/movekit-dev/movekit/main/assets/movekit-preview.gif" alt="MoveKit 3D exercise animations: Barbell Bench Press, Dumbbell Goblet Squat, Cable Row, and Kettlebell Swing" width="786" />
  </a>
</p>

<p align="center">
  <em>Data only (CC BY 4.0). No video or poster binaries live in this repo. Clean H.264 MP4 clips ship via the <a href="https://movekit.com/docs">MoveKit API</a>.</em>
</p>

[Browse all exercises](https://movekit.com/library) | [TypeScript SDK & CLI (`movekit`)](https://github.com/movekit-dev/movekit) | [Agent skills & MCP](https://github.com/movekit-dev/agent-skills) | [Live JSON source](https://movekit.com/catalog.json)

---

## Query it in 10 seconds (no API key)

Every dataset file is mirrored on jsDelivr CDN and refreshed automatically as the MoveKit library grows:

| Endpoint | Contents |
| --- | --- |
| `https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/exercises.json` | All <!-- movekit:count -->678<!-- /movekit:count --> exercises (JSON) |
| `https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/exercises.csv` | All <!-- movekit:count -->678<!-- /movekit:count --> exercises (CSV) |
| `https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/taxonomies.json` | All <!-- movekit:muscles -->16<!-- /movekit:muscles --> muscles, <!-- movekit:equipment -->29<!-- /movekit:equipment --> equipment types, <!-- movekit:difficulties -->3<!-- /movekit:difficulties --> difficulties, and <!-- movekit:patterns -->14<!-- /movekit:patterns --> patterns |
| `https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/muscles/{slug}.json` | Exercises by primary muscle (`chest.json`, `quadriceps.json`, `back.json`, ...) |
| `https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/equipment/{slug}.json` | Exercises by equipment (`barbell.json`, `dumbbell.json`, `bodyweight.json`, ...) |

Pin an immutable version tag like `@v1.0.0` in production if you prefer fixed snapshots.

**JavaScript / TypeScript**

```ts
const res = await fetch(
  "https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/muscles/chest.json",
);
const { count, exercises } = await res.json();
console.log(count, exercises[0].name, exercises[0].equipment);
```

**Python**

```python
import json, urllib.request

url = "https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/exercises.json"
with urllib.request.urlopen(url) as res:
    db = json.load(res)

dumbbell_chest = [
    e["name"] for e in db["exercises"]
    if "Chest" in e["primaryMuscles"] and "Dumbbell" in e["equipment"]
]
print(len(dumbbell_chest), dumbbell_chest[:5])
```

<details>
<summary>Swift and Flutter examples</summary>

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
print('Bodyweight exercises: ${data['count']}');
```

</details>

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
| `difficulty` | `string` | <!-- movekit:difficulties-inline -->beginner (399), intermediate (232), or advanced (47)<!-- /movekit:difficulties-inline --> |
| `durationSeconds` | `number` | Length of the corresponding 3D animation clip in seconds |
| `packs` | `string[]` | MoveKit packs containing this exercise |
| `url` | `string` | Public MoveKit exercise page |
| `poster` | `string` | Watermarked preview thumbnail URL on `movekit.com` (not CC BY) |
| `preview` | `string` | Watermarked preview video URL on `movekit.com` (not CC BY) |

</details>

## Coverage by muscle and equipment

<details open>
<summary>Primary muscles (<!-- movekit:muscles -->16<!-- /movekit:muscles -->) and top equipment slices (<!-- movekit:equipment -->29<!-- /movekit:equipment --> total)</summary>

<!-- movekit:muscles-table:start -->
| Muscle | Exercises | Static JSON |
| --- | ---: | --- |
| Quadriceps | 154 | [`data/muscles/quadriceps.json`](./data/muscles/quadriceps.json) |
| Glutes | 148 | [`data/muscles/glutes.json`](./data/muscles/glutes.json) |
| Shoulders | 112 | [`data/muscles/shoulders.json`](./data/muscles/shoulders.json) |
| Back | 94 | [`data/muscles/back.json`](./data/muscles/back.json) |
| Chest | 77 | [`data/muscles/chest.json`](./data/muscles/chest.json) |
| Core | 71 | [`data/muscles/core.json`](./data/muscles/core.json) |
| Hamstrings | 50 | [`data/muscles/hamstrings.json`](./data/muscles/hamstrings.json) |
| Trapezius | 42 | [`data/muscles/trapezius.json`](./data/muscles/trapezius.json) |
| Triceps | 37 | [`data/muscles/triceps.json`](./data/muscles/triceps.json) |
| Biceps | 35 | [`data/muscles/biceps.json`](./data/muscles/biceps.json) |
| Calves | 26 | [`data/muscles/calves.json`](./data/muscles/calves.json) |
| Forearms | 20 | [`data/muscles/forearms.json`](./data/muscles/forearms.json) |
| Lower Back | 15 | [`data/muscles/lower-back.json`](./data/muscles/lower-back.json) |
| Adductors | 12 | [`data/muscles/adductors.json`](./data/muscles/adductors.json) |
| Tibialis | 5 | [`data/muscles/tibialis.json`](./data/muscles/tibialis.json) |
| Neck | 4 | [`data/muscles/neck.json`](./data/muscles/neck.json) |
<!-- movekit:muscles-table:end -->

Top equipment slices (all <!-- movekit:equipment -->29<!-- /movekit:equipment --> listed in [`data/taxonomies.json`](./data/taxonomies.json)):

<!-- movekit:equipment-list:start -->
- Bodyweight (157): [`data/equipment/bodyweight.json`](./data/equipment/bodyweight.json)
- Dumbbell (136): [`data/equipment/dumbbell.json`](./data/equipment/dumbbell.json)
- Bench (107): [`data/equipment/bench.json`](./data/equipment/bench.json)
- Barbell (90): [`data/equipment/barbell.json`](./data/equipment/barbell.json)
- Machine (81): [`data/equipment/machine.json`](./data/equipment/machine.json)
- Cable Machine (68): [`data/equipment/cable-machine.json`](./data/equipment/cable-machine.json)
- TRX (50): [`data/equipment/trx.json`](./data/equipment/trx.json)
- Kettlebell (37): [`data/equipment/kettlebell.json`](./data/equipment/kettlebell.json)
- Band (30): [`data/equipment/band.json`](./data/equipment/band.json)
<!-- movekit:equipment-list:end -->

</details>

## Want the clean looping 3D videos and coaching cues?

This repo gives you the public metadata index. When your app needs clean, unwatermarked H.264 MP4 clips, exact first-frame posters, and audited step-by-step coaching cues:

```bash
# Pull the 12 sample clips straight into ./movekit/ (no API key needed)
npx movekit import

# Or connect your coding agent / AI workout coach
npx skills add movekit-dev/agent-skills
```

Every MoveKit pack or single exercise is a one-time purchase that includes API access for self-hosting (with optional MoveKit Hosted streaming URLs from US$29/month). See [movekit.com/packs](https://movekit.com/packs) and [movekit.com/docs](https://movekit.com/docs).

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
- **Excluded media:** MoveKit 3D videos, posters, preview thumbnails, promotional README preview images, and licensed exercise instructions are **not** covered by CC BY 4.0 or MIT. See [NOTICE](./NOTICE) and the [MoveKit License Agreement](https://movekit.com/license).
