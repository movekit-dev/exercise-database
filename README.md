# MoveKit Exercise Database (JSON + CSV, Static API)

Open, structured metadata index of **588 exercises** from [MoveKit](https://movekit.com): canonical names, aliases, 16 primary muscle groups, secondary muscles, 29 equipment types, `implementsNeeded` (single vs paired dumbbell/kettlebell), 14 movement patterns, difficulty levels, clip durations, and public exercise page links in JSON and CSV.

Query it like a static REST API over **GitHub + jsDelivr CDN** with **no API key and no rate limits**, or drop `data/exercises.json` / `data/exercises.csv` directly into your fitness app, workout tracker, SQLite/Postgres seed, or AI coach.

> **Data only (CC BY 4.0).** No video or poster binary files are stored in this repository. Clean, high-resolution looping 3D MP4 exercise animations, exact first-frame posters, and audited coaching instructions are licensed separately under the [MoveKit License Agreement](https://movekit.com/license) and delivered via the [MoveKit API](https://movekit.com/docs) or [`movekit` npm SDK](https://www.npmjs.com/package/movekit). See [NOTICE](./NOTICE).

- **Browse all 588 exercises:** [movekit.com/library](https://movekit.com/library)
- **Live public JSON source:** [movekit.com/catalog.json](https://movekit.com/catalog.json)
- **TypeScript / JavaScript SDK & CLI:** [`npm install movekit`](https://github.com/movekit-dev/movekit)
- **Agent Skills & Remote MCP Server:** [movekit-dev/agent-skills](https://github.com/movekit-dev/agent-skills) (`https://movekit.com/mcp`)
- **API Docs & OpenAPI 3.1:** [movekit.com/docs](https://movekit.com/docs)

## Use it in 30 seconds (no API key)

All JSON files are mirrored on jsDelivr CDN with versioned tags (`@v1.0.0` or `@main`):

| Static endpoint | Contents |
| --- | --- |
| `https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@v1.0.0/data/exercises.json` | All 588 exercises |
| `https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@v1.0.0/data/exercises.csv` | All 588 exercises as CSV |
| `https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@v1.0.0/data/taxonomies.json` | All 16 muscles, 29 equipment types, 3 difficulties, and 14 patterns with counts |
| `https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@v1.0.0/data/muscles/{slug}.json` | Exercises by primary muscle (e.g. `chest.json`, `quadriceps.json`, `back.json`) |
| `https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@v1.0.0/data/equipment/{slug}.json` | Exercises by equipment (e.g. `barbell.json`, `dumbbell.json`, `bodyweight.json`) |

### JavaScript / TypeScript (Node, Web, React Native, Expo)

```ts
const res = await fetch(
  "https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@v1.0.0/data/muscles/chest.json",
);
const { count, exercises } = await res.json();
console.log(count, exercises[0].name, exercises[0].equipment);
```

### Python (standard library or pandas)

```python
import json, urllib.request

url = "https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@v1.0.0/data/exercises.json"
with urllib.request.urlopen(url) as res:
    db = json.load(res)

dumbbell_chest = [
    e["name"] for e in db["exercises"]
    if "Chest" in e["primaryMuscles"] and "Dumbbell" in e["equipment"]
]
print(len(dumbbell_chest), dumbbell_chest[:5])
```

### Swift (iOS / SwiftUI)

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

let url = URL(string: "https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@v1.0.0/data/exercises.json")!
let (data, _) = try await URLSession.shared.data(from: url)
let catalog = try JSONDecoder().decode(ExerciseCatalog.self, from: data)
```

### Dart / Flutter

```dart
import 'dart:convert';
import 'package:http/http.dart' as http;

final res = await http.get(Uri.parse(
  'https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@v1.0.0/data/equipment/bodyweight.json',
));
final data = jsonDecode(res.body) as Map<String, dynamic>;
print('Bodyweight exercises: ${data['count']}');
```

## Schema

Validated by [`schema/exercise.schema.json`](./schema/exercise.schema.json) (JSON Schema Draft 2020-12):

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Stable numeric-string ID (use as your database primary/cache key) |
| `slug` | `string` | Canonical URL slug (`barbell-bench-press`) |
| `name` | `string` | Canonical exercise display name |
| `aliases` | `string[]` | Common alternate names and gym abbreviations (`Bench Press`, `BB Bench Press`) |
| `primaryMuscles` | `string[]` | Primary worked muscles (16 canonical groups) |
| `secondaryMuscles` | `string[]` | Supporting muscle groups |
| `equipment` | `string[]` | Required equipment (29 canonical types) |
| `implementsNeeded` | `1 \| 2 \| null` | `2` for a matched pair of dumbbells/kettlebells, `1` for one implement, `null` otherwise |
| `movementPattern` | `string[]` | Biomechanical pattern (`Push`, `Pull`, `Squat`, `Hinge`, `Lunge`, `Core`, `Isolation`, etc.) |
| `difficulty` | `string` | `beginner` (366), `intermediate` (189), or `advanced` (33) |
| `durationSeconds` | `number` | Length of the corresponding 3D animation clip in seconds |
| `packs` | `string[]` | MoveKit packs containing this exercise |
| `url` | `string` | Public MoveKit exercise page |
| `poster` | `string` | Watermarked preview thumbnail URL on `movekit.com` (evaluation only, not CC BY) |
| `preview` | `string` | Watermarked preview video URL on `movekit.com` (evaluation only, not CC BY) |

### Sample JSON record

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

## Coverage by muscle and equipment

### Primary muscles (16)

| Muscle | Exercises | Static JSON |
| --- | ---: | --- |
| Quadriceps | 135 | [`data/muscles/quadriceps.json`](./data/muscles/quadriceps.json) |
| Glutes | 131 | [`data/muscles/glutes.json`](./data/muscles/glutes.json) |
| Shoulders | 95 | [`data/muscles/shoulders.json`](./data/muscles/shoulders.json) |
| Back | 84 | [`data/muscles/back.json`](./data/muscles/back.json) |
| Chest | 64 | [`data/muscles/chest.json`](./data/muscles/chest.json) |
| Core | 57 | [`data/muscles/core.json`](./data/muscles/core.json) |
| Hamstrings | 43 | [`data/muscles/hamstrings.json`](./data/muscles/hamstrings.json) |
| Trapezius | 33 | [`data/muscles/trapezius.json`](./data/muscles/trapezius.json) |
| Biceps | 31 | [`data/muscles/biceps.json`](./data/muscles/biceps.json) |
| Triceps | 31 | [`data/muscles/triceps.json`](./data/muscles/triceps.json) |
| Calves | 22 | [`data/muscles/calves.json`](./data/muscles/calves.json) |
| Forearms | 18 | [`data/muscles/forearms.json`](./data/muscles/forearms.json) |
| Lower Back | 14 | [`data/muscles/lower-back.json`](./data/muscles/lower-back.json) |
| Adductors | 11 | [`data/muscles/adductors.json`](./data/muscles/adductors.json) |
| Tibialis | 5 | [`data/muscles/tibialis.json`](./data/muscles/tibialis.json) |
| Neck | 4 | [`data/muscles/neck.json`](./data/muscles/neck.json) |

### Top equipment slices (29 total in [`data/taxonomies.json`](./data/taxonomies.json))

- Bodyweight (142): [`data/equipment/bodyweight.json`](./data/equipment/bodyweight.json)
- Dumbbell (135): [`data/equipment/dumbbell.json`](./data/equipment/dumbbell.json)
- Bench (101): [`data/equipment/bench.json`](./data/equipment/bench.json)
- Barbell (86): [`data/equipment/barbell.json`](./data/equipment/barbell.json)
- Machine (70): [`data/equipment/machine.json`](./data/equipment/machine.json)
- Cable Machine (61): [`data/equipment/cable-machine.json`](./data/equipment/cable-machine.json)
- Kettlebell (37): [`data/equipment/kettlebell.json`](./data/equipment/kettlebell.json)
- Band (29): [`data/equipment/band.json`](./data/equipment/band.json)
- Box (29): [`data/equipment/box.json`](./data/equipment/box.json)

## Need clean looping 3D videos, posters, and coaching cues?

This repository provides the public metadata index. When your app is ready for clean, unwatermarked 3D exercise animation clips (high-resolution H.264 MP4 + exact first-frame posters + audited step-by-step instructions and common mistakes):

1. **Try the keyless 12-exercise sample in your app right now:**

   ```bash
   npx movekit import
   ```

2. **Check coverage of your existing exercise list:**

   ```bash
   npx movekit check "Bench Press" "Pull Ups" "Romanian Deadlift" "Bulgarian Split Squat"
   ```

3. **Connect your coding agent or AI fitness coach via MCP (no key needed):**

   ```bash
   npx skills add movekit-dev/agent-skills
   claude mcp add --transport http movekit https://movekit.com/mcp
   ```

4. **Upgrade to all owned clips:** Every MoveKit pack or individual clip is a one-time purchase that includes API access for self-hosting (with optional MoveKit Hosted streaming URLs from US$29/month). See [movekit.com/packs](https://movekit.com/packs) and [movekit.com/docs](https://movekit.com/docs).

## Refreshing and validating locally

```bash
node scripts/sync-from-catalog.mjs
node scripts/validate.mjs
```

## License and attribution

- **Exercise metadata (`data/`, `schema/`):** [CC BY 4.0](./LICENSE). Free to use in commercial and non-commercial apps with attribution:
  > Exercise data by [MoveKit](https://movekit.com), licensed under CC BY 4.0.
  (`rel="nofollow"` is fine.)
- **Scripts (`scripts/`):** [MIT License](./LICENSE-CODE).
- **Excluded media:** MoveKit 3D exercise videos, posters, thumbnails, and licensed exercise instructions are **NOT** covered by CC BY 4.0 or MIT. See [NOTICE](./NOTICE) and the [MoveKit License Agreement](https://movekit.com/license).
