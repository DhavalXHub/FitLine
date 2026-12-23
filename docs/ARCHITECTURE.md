# Architecture

```mermaid
flowchart LR
  UI[React pages] --> Store[lib/store]
  Store -->|signed in| FS[(Firestore, offline cache)]
  Store -->|demo| LS[(localStorage)]
  UI --> Logic[lib/plan, lib/progress: pure functions]
  UI -->|question + ID token| API[/api/coach/]
  API --> G[Gemini]
  G -->|tool call| UI
  UI -->|approved change| Store
  Cam[Webcam] --> Pose[MediaPipe, in browser] --> Form[lib/form] --> UI
  Moves[lib/moves] --> Rig[lib/rig] --> Figure[lib/figure: Three.js guide] --> UI
```

## Data
- `users/{uid}`: profile, `plan` (seven days, the one in use), `plans` and `planId` (every saved plan), `weights`
- `users/{uid}/completions/{id}`: one finished session with its sets, minutes and calories

Older records stored text such as `"5-10 min"`. `normalizeLog` reads them as numbers, so history is kept.

## Decisions
- **Targets are computed, not stored.** `suggestTarget` derives them from the logs, so there is no scheduled job to
  fail and editing history corrects the targets.
- **The API is stateless.** It verifies the Firebase ID token, holds the Gemini key and relays. Tools run in the
  browser, where Firestore rules already limit a user to their own data.
- **Writes need approval.** A model reply can only propose a change.
- **Rate limiting is per server instance.** A shared store such as Redis is needed for a strict limit at scale.
