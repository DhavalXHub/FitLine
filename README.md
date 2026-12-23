# FitLine

**Live demo:** https://fitline-ten.vercel.app/

Plan your own training week once. FitLine runs each session, moves your targets and tracks every set.

## What it does

- **Your own plans.** Build all seven days by hand, or draft a week from your goal, level, equipment and days. Keep several plans and switch between them.
- **41 exercises.** Each has a moving 3D guide you can turn, the muscles it works, and a YouTube video.
- **Targets that move.** Hit every rep and the weight goes up. Miss twice and it eases off by 10%.
- **Live sessions.** Set logging, rest timer, spoken cues, exercise swaps, and resume after a reload.
- **Real tracking.** Calories, time, weight lifted, streaks, personal bests, body weight and full history, all from what you logged.
- **A coach that knows your data.** Ask anything about your training. It can change your plan or log a workout, and you approve each change.
- **Live form check.** For 16 exercises the camera counts clean reps, calls out mistakes on screen and aloud, ends each set by itself and scores your form over time. Video never leaves the device.
- **Try it first.** `/try` runs one set with the form check before anyone signs up. Nothing is stored.
- **Warm-up and cool-down.** A two-minute guided routine before and after each workout, matched to the muscles it trains.
- **On your phone.** Installs to the home screen, keeps the screen on during a workout, and opens without a connection.
- **Demo mode.** Try everything with sample data and no account.

## Stack

React 18, TypeScript, Vite, Tailwind CSS, Firebase Auth, Cloud Firestore with offline cache, Vercel Functions, Gemini with tool calling, MediaPipe Pose, Three.js, Vitest, Playwright, GitHub Actions.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/PRD.md](docs/PRD.md).

## Run it

```powershell
npm install
copy .env.example .env.local
npm run dev
```

Fill in `.env.local` first. [FIREBASE_SETUP.md](FIREBASE_SETUP.md) covers Firebase. The app opens at http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run dev` | App and coach API, locally |
| `npm test` | Unit and API tests |
| `npm run test:e2e` | Whole journeys, accessibility and layout in the Chrome installed on your computer |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `npm run build` | Production build |

The browser tests of signed-in pages use a stand-in for Firebase (`e2e/fakes`), so they never touch a real project. `npm run test:firebase` tests `firestore.rules` and real sign-in on Firebase's emulator. It needs Java 25 or newer, and GitHub runs it on every push.

## Deploy

1. **Vercel variables.** Under Settings, Environment Variables, add every variable from `.env.example`. All `VITE_FIREBASE_*` values must come from the same Firebase project. `GEMINI_API_KEY` is read only by the server, so do not give it a `VITE_` prefix.
2. **Database rules.** In that same Firebase project, open Firestore Database, Rules, and publish the contents of `firestore.rules`. Without this, profiles cannot be saved.
3. **Sign-in.** Under Authentication, enable Email/Password and Google, then add your Vercel domain under Settings, Authorized domains.
4. **Release.** The site is the `fitline` project on Vercel. It is not connected to GitHub, so pushing does not release it. From this folder:

```powershell
npx vercel@50 pull --yes --environment=production
npx vercel@50 build --prod
npx vercel deploy --prebuilt --prod
```

This builds on your computer with the Firebase values in `.env.local`. Version 50 is used for the build because newer ones need permission to create symbolic links on Windows. To release from GitHub instead, add every variable to Vercel first, then connect the repository.

To test the live site, run `$env:LIVE_URL="https://fitline-ten.vercel.app"; npm run test:e2e`.

`vercel.json` sets a Content Security Policy. Add any new outside service there, or the browser blocks it. `npm run preview` uses the same rules.

## Limits

The form check uses one camera and joint positions only. It cannot see a rounded back or lifted heels, and it does not replace a trainer. Calories are estimates from activity type, time and body weight. The API rate limit is per server instance. FitLine is not medical advice.
