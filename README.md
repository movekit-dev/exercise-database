# MoveKit Exercise Database

<!-- movekit:count -->697<!-- /movekit:count --> exercises in JSON and CSV with canonical names, aliases, <!-- movekit:muscles -->16<!-- /movekit:muscles --> primary muscles, <!-- movekit:equipment -->29<!-- /movekit:equipment --> equipment types, movement patterns, difficulty levels, and watermarked 3D MP4 evaluation previews. An open, zero-key ExerciseDB alternative backed by a commercial 3D animation library.

Query the CC BY 4.0 metadata directly from GitHub or jsDelivr CDN with no API key, no rate limits, and zero signup, or seed your workout app database in seconds.

<p align="center">
  <a href="https://movekit.com/library?utm_source=github&utm_medium=readme&utm_campaign=exercise-database">
    <img src="https://raw.githubusercontent.com/movekit-dev/movekit/main/assets/movekit-preview.gif?v=2" alt="MoveKit 3D exercise animations: Barbell Bench Press, Dumbbell Goblet Squat, Cable Row, and Kettlebell Swing" width="100%" />
  </a>
</p>

<p align="center">
  <em>Structured metadata is CC BY 4.0 and safe for production apps. Watermarked 3D MP4 <code>preview</code> and WebP <code>poster</code> URLs on <code>previews.movekit.com</code> are for development, staging, and evaluation only; clean unwatermarked H.264 MP4s and coaching cues ship via a one-time MoveKit pack or optional Hosted streaming.</em>
</p>

[Browse all exercises](https://movekit.com/library?utm_source=github&utm_medium=readme&utm_campaign=exercise-database) | [Explore in Datasette Lite](https://lite.datasette.io/?csv=https://raw.githubusercontent.com/movekit-dev/exercise-database/main/data/exercises.csv) | [TypeScript SDK & CLI (`movekit`)](https://github.com/movekit-dev/movekit) | [Agent skills & MCP](https://github.com/movekit-dev/agent-skills) | [Live JSON source](https://movekit.com/catalog.json)

> If this dataset saves you time, a GitHub star helps other developers find it.

## Free vs. Paid

| | Free (`exercise-database`) | Paid Packs (one-time) | MoveKit Hosted (optional add-on) |
| --- | --- | --- | --- |
| **Exercise metadata** | All <!-- movekit:count -->697<!-- /movekit:count --> exercises (CC BY 4.0, production-ready) | All owned exercises + audited coaching cues | All owned exercises + audited coaching cues |
| **3D MP4 videos & posters** | Watermarked 480p previews on `previews.movekit.com` (dev/staging only, no SLA) | Clean unwatermarked H.264 MP4s + exact first-frame posters (self-host offline) | Clean streaming URLs from `media.movekit.com` (`GET /v1/embeds`) |
| **Pricing** | US$0 | One-time purchase: Starter US$199, Complete US$399 (localized by country; API included) | From US$29/mo (25 GB), US$99/mo (100 GB), US$299/mo (500 GB) |
| **Upgrade path** | Build against `id` and `slug` | Run `npx movekit import` or unzip pack; flip `mode: "local"` | Run `npx movekit sync-hosted`; flip `mode: "hosted"` |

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

Pin a release tag like `@v1.0.20261204` in production for an immutable metadata snapshot. Use the `preview` and `poster` URLs in development and staging only, then switch to self-hosted or MoveKit Hosted media before launch.

**JavaScript / React (dev & staging preview, 1-line switch to paid)**

```tsx
import { createExerciseMediaResolver } from "movekit";

const res = await fetch(
  "https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/muscles/chest.json",
);
const catalog = await res.json();

// Dev/staging only: watermarked previews from previews.movekit.com.
// When you upgrade, swap `catalog` to `./movekit/catalog.json` and flip `mode` to "local" or "hosted".
const media = createExerciseMediaResolver({ mode: "preview", catalog });
const { videoUrl, posterUrl } = media.resolve("barbell-bench-press");

// <video src={videoUrl} poster={posterUrl} autoPlay loop muted playsInline />
console.log(videoUrl, posterUrl);
```

**Python**

```python
import json, urllib.request

url = "https://cdn.jsdelivr.net/gh/movekit-dev/exercise-database@main/data/exercises.json"
with urllib.request.urlopen(url) as res:
    db = json.load(res)

dumbbell_chest = [
    (e["id"], e["name"], e["preview"]) for e in db["exercises"]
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
sqlite3 exercises.db "SELECT id, name, equipment FROM exercises WHERE primaryMuscles LIKE '%Chest%' LIMIT 5;"
```

</details>

## How it compares

| | MoveKit `exercise-database` | `yuhonas/free-exercise-db` | ExerciseDB (AscendAPI) |
| --- | --- | --- | --- |
| **Exercises** | <!-- movekit:count -->697<!-- /movekit:count --> (growing continuously) | 876 (static archive) | 1,500 free V1 / 2,000+ to 11,000+ paid |
| **Data formats** | JSON, CSV, per-muscle & per-equipment slices, JSON Schema | JSON | REST JSON API |
| **Static CDN / no key** | Yes (GitHub + jsDelivr + `movekit.com/catalog.json`) | Yes (GitHub) | Free V1 hosted API; paid tiers via RapidAPI |
| **Visuals** | Watermarked 480p 3D MP4 & WebP evaluation previews (`previews.movekit.com`); clean commercial H.264 MP4s via MoveKit | Static start/end JPG photos (no video or animations) | 180p GIFs on free V1; paid GIF/video plans on RapidAPI |
| **Consistent style** | Single faceless 3D anatomical figure across all clips | Mixed archival gym photos | Mixed illustrations/videos by tier |
| **Commercial video path** | One-time purchase (Starter US$199 / Complete US$399, self-host offline) or optional MoveKit Hosted | N/A (still photos only) | Recurring RapidAPI subscription |
| **Dataset license** | CC BY 4.0 (metadata); commercial license for clean videos and coaching cues | Unlicense (public domain) | Proprietary API terms |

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
  "poster": "https://previews.movekit.com/exercises/barbell-bench-press/poster-thumb.webp",
  "preview": "https://previews.movekit.com/exercises/barbell-bench-press/video.mp4"
}
```

<details>
<summary>Full field reference (JSON Schema Draft 2020-12)</summary>

Validated by [`schema/exercise.schema.json`](./schema/exercise.schema.json):

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Stable numeric-string ID (same across `exercise-database`, Paid Pack ZIPs, API v1, and Hosted) |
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
| `poster` | `string` | Watermarked WebP evaluation poster on `previews.movekit.com` (dev/staging only, not CC BY) |
| `preview` | `string` | Watermarked 480p 3D MP4 evaluation preview on `previews.movekit.com` (dev/staging only, not CC BY) |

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

Every MoveKit surface shares the same `id` and `slug` join keys. Prototype with the watermarked previews above, then upgrade without changing your data model or player code:

```bash
# Self-hosted: pull the 12 free sample clips (or every exercise you own with MOVEKIT_API_KEY)
npx movekit import

# MoveKit Hosted: sync clean streaming URLs and metadata into ./movekit/catalog.json
npx movekit sync-hosted --csv

# Coding agents / AI workout coaches (Claude Code, Cursor, Codex)
npx skills add movekit-dev/agent-skills
claude mcp add --transport http movekit https://movekit.com/mcp
```

Every MoveKit pack or single exercise is a one-time purchase (Starter US$199, Complete US$399, localized by country) that includes API access for self-hosting, with optional MoveKit Hosted streaming URLs from US$29/month. See [movekit.com/packs](https://movekit.com/packs?utm_source=github&utm_medium=readme&utm_campaign=exercise-database) and [movekit.com/docs](https://movekit.com/docs?utm_source=github&utm_medium=readme&utm_campaign=exercise-database).

## Frequently asked questions

### Is this a free ExerciseDB alternative without RapidAPI or rate limits?

Yes. The structured dataset (<!-- movekit:count -->697<!-- /movekit:count --> exercises in JSON and CSV with muscles, equipment, aliases, movement patterns, and difficulty) is licensed under CC BY 4.0 and served statically over GitHub, jsDelivr CDN, and [GitHub Releases](https://github.com/movekit-dev/exercise-database/releases) with no API key, no signup, and no rate limits. You can also import 12 unwatermarked sample clips keyless with `npx movekit import`.

### Can I use the JSON metadata and preview videos in a commercial fitness app?

You can use the structured metadata in commercial and non-commercial apps under CC BY 4.0 with attribution to MoveKit. The watermarked previews on `previews.movekit.com` are for development, staging, and evaluation only. Commercial apps license clean, unwatermarked H.264 MP4 clips, exact first-frame posters, print-grade stills, and audited coaching cues via a one-time MoveKit pack (Starter US$199, Home US$269, Gym US$329, Complete US$399, localized by country) with no recurring fee to keep your files.

### Why use H.264 MP4 loops instead of animated GIFs in React Native, Flutter, or SwiftUI?

H.264 MP4 loops are typically 15x to 25x smaller than equivalent animated GIFs, decode in hardware instead of CPU, and pair with exact first-frame posters to avoid layout shift on workout screens. Self-host owned clips offline with `expo-video`, Flutter `video_player`, SwiftUI `AVPlayer`, or HTML5 `<video autoPlay loop muted playsInline>`, or stream owned clips through optional MoveKit Hosted (from US$29/month).

### How do I upgrade from free previews to paid MoveKit clips without rewriting my app?

Every MoveKit surface shares the same `id` and `slug` join keys. Wire your UI with `createExerciseMediaResolver({ mode: "preview", catalog })` from the `movekit` npm package while building. After buying a pack, run `npx movekit import` (self-hosted) or `npx movekit sync-hosted` (MoveKit Hosted) and switch `mode` to `"local"` or `"hosted"`.

### Can AI coding agents and AI workout coaches use MoveKit via MCP?

Yes. Connect the keyless remote MCP server at `https://movekit.com/mcp/catalog` (`com.movekit/exercise-catalog` in the Official MCP Registry) to search exercises and check catalogue coverage, or install the coding-agent skill with `npx skills add movekit-dev/agent-skills` for Claude Code, Cursor, and Codex.

## Refresh locally

```bash
node scripts/sync-from-catalog.mjs
node scripts/validate.mjs
```

## License and attribution

- **Exercise metadata (`data/`, `schema/`):** [CC BY 4.0](./LICENSE). Free to use in commercial and non-commercial production apps with attribution:
  > Exercise data by [MoveKit](https://movekit.com), licensed under CC BY 4.0.
  (`rel="nofollow"` is fine.)
- **Scripts (`scripts/`):** [MIT License](./LICENSE-CODE).
- **Watermarked previews (`previews.movekit.com`) and excluded media:** MoveKit 3D videos, posters, watermarked `preview` and `poster` media on `previews.movekit.com`, promotional README images, and licensed coaching instructions are **not** covered by CC BY 4.0 or MIT. Previews on `previews.movekit.com` are provided on a best-effort basis for development, staging, and evaluation only (no uptime SLA). Do not ship watermarked previews in production apps, remove watermarks, mirror or redistribute raw media, or train AI models on MoveKit animations. Coaching text readable on `movekit.com` or via the catalogue MCP server is for interactive display only and requires a MoveKit license to ship in an app. See [NOTICE](./NOTICE) and the [MoveKit License Agreement](https://movekit.com/license).
