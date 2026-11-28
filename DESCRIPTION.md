# Tux Tutor — Detailed Project Description

> A gamified, browser-based Linux learning platform where learners progress through a
> structured curriculum of terminal missions, earn XP and badges, and practice real
> commands inside an in-browser Linux virtual machine guided by Tux the penguin.

This document describes the project as it exists in the repository: its purpose, features,
architecture, data model, APIs, security model, design system, testing setup, and how to
run it locally.

---

## 1. What Is Tux Tutor?

Tux Tutor is a full-stack web application that teaches Linux command-line skills through
short, interactive "missions". Instead of watching videos or reading long tutorials, the
learner is dropped into a realistic terminal running entirely in the browser. Each mission
defines:

- a task briefing and goal,
- a checklist of concrete shell steps,
- seed files and a setup script for the practice environment,
- progressive hints,
- a validation script that decides whether the task was completed.

Progress is tracked server-side and presented as a Duolingo-style learning path, with XP,
levels, daily streaks, badges, and leaderboards. A 3D penguin mascot ("Tux") appears
throughout the product for branding, loading states, and celebrations.

The experience is designed to feel like an Apple-style product page: off-white surfaces,
generous spacing, crisp typography, one crimson accent, and restrained motion.

---

## 2. The Learner Journey

1. **Discover** — The public landing page (`/`) explains the product and its features.
2. **Sign up / sign in** — Email + OTP registration, password login, or Google OAuth.
3. **Name onboarding** — New users choose a display name (`/onboarding/name`).
4. **Dashboard** — A learning path of 8 worlds, a daily "Command of the Day", streak/XP
   stats, a weekly leaderboard, and next-world progress.
5. **Mission workspace** — A split view with instructions/tabs on the left and a live
   Linux terminal on the right.
6. **Practice** — The learner runs real commands in a sandboxed Linux VM. Step checks run
   automatically every few seconds; "Check my work" runs final validation.
7. **Complete** — The backend awards XP (reduced if hints were used), updates the streak
   when applicable, advances level, and returns the next mission.
8. **Collect & compete** — Badges, all-time ranking, weekly leaderboard, and profile stats.

---

## 3. Feature Overview

| Area | What it does |
| --- | --- |
| Public site | Landing page, About page, login/register, password reset, error/status pages |
| Authentication | Email OTP registration, password login with "remember me", Google OAuth, password reset |
| Learning path | 8 themed worlds, sequential mission unlocking, boss missions, world progress |
| Mission workspace | Resizable split panes, Task/Files/Hints tabs, xterm terminal, live checks, validation |
| In-browser Linux | CheerpX x86 virtualization, Debian disk image, persistent IndexedDB overlay |
| Gamification | XP, levels and penguin rank titles, streaks, daily mission, badges, leaderboards |
| Personalization | Display name onboarding, avatar initials, theme toggle (light/dark) |
| File tools | VM file tree/preview, file upload into `~/uploads`, VM reset |
| Feedback | Boot screen, skeletons, toasts, error pages, mission-complete celebration |
| Accessibility | Semantic landmarks, ARIA tabs/dialogs, focus-visible styling, keyboard support |

---

## 4. Curriculum

The seed script (`tux-tutor-server/prisma/seed.js`) defines 8 worlds with **34 regular
missions and 8 boss missions** (42 total). Each world unlocks after completing a required
number of missions in the previous world.

| # | World | Unlock requirement | Missions | Boss |
| --- | --- | --- | --- | --- |
| 1 | Linux Basics | 0 (always open) | 5 | Terminal Navigation Trial |
| 2 | Files & Directories | 5 from World 1 | 5 | World 2 Boss |
| 3 | Text Processing | 5 from World 2 | 4 | World 3 Boss |
| 4 | Permissions | 4 from World 3 | 4 | World 4 Boss |
| 5 | Processes | 4 from World 4 | 4 | World 5 Boss |
| 6 | Networking | 4 from World 5 | 4 | World 6 Boss |
| 7 | Shell Scripting | 4 from World 6 | 4 | World 7 Boss |
| 8 | System Administration | 4 from World 7 | 4 | World 8 Boss |

Example World 1 content: `pwd`/`ls`/redirection, `mkdir`/`cd`/`touch`, path navigation,
hidden files with `ls -a`, `man`/`--help`, then a boss that combines directories, files,
and symbolic links.

Each world has its own visual accent theme (emerald, ocean blue, violet, amber, teal,
indigo, rose, crimson) defined in
`src/features/dashboard/path/worldThemes.js`.

### Mission content model

Missions are database records, not hardcoded frontend data. A mission contains:

| Field | Purpose |
| --- | --- |
| `title`, `description` | Display name and short summary |
| `worldId`, `orderIndex`, `type` | Placement and whether it is a `mission` or `boss` |
| `xpReward` | Base XP (typically 40–100; bosses 150–250) |
| `command`, `expectedOutput` | Legacy/authoring reference command and expected output |
| `instructions`, `goal` | Markdown briefing and the success goal |
| `steps` | JSON array of `{ id, text, check }`; `check` is a shell test |
| `seedFiles` | JSON array of `{ path, content }` written into the VM |
| `setupScript` | Idempotent shell script run before practice |
| `validateScript` | Shell script; exit code `0` means success |
| `fastForwardScript` | Script to reproduce prerequisite state (defined, currently unused) |
| `hints` | JSON array revealed progressively |
| `allowUpload`, `uploadConfig` | Enables file upload with size/extension limits |
| `minSeconds` | Server-side anti-cheat minimum completion time |
| `requiresStateFrom` | Intended prerequisite mission link (not yet wired) |

---

## 5. Mission Workspace Deep Dive

### Layout

`src/features/mission/MissionWorkspace.jsx` renders a full-screen workspace:

- **Desktop:** draggable split view, default 45% briefing / 55% terminal, clamped 28–72%.
- **Mobile/tablet (< 880px):** tab switch between Preview and Terminal.
- **Header:** back navigation, world/mission breadcrumb, theme toggle.

### Left panel (`preview/`)

Built on Radix UI tabs (full WAI-ARIA tabs behavior):

- **Task** — instructions, goal, step checklist with completion state.
- **Files** — live file tree from the VM and file preview.
- **Hints** — progressive reveal with a used/total counter.

### Right panel (`terminal/`)

- `xterm.js` terminal with `FitAddon`, themed through CSS tokens (dark and light workspace
  variants).
- Toolbar actions: **Upload** (when allowed), **Reset**, **Check my work**.
- Interactive shell prompt: `user@tux:~$`, running as UID/GID 1000 in `/home/user`.

### Mission lifecycle

1. `GET /api/missions/:id` loads the mission and the user's existing progress. Hints are
   truncated to the number already unlocked.
2. `POST /api/missions/:id/start` records a server-side `startedAt` timestamp and issues a
   random per-session validation nonce (returned to the client).
3. The workspace boots CheerpX, writes seed files, runs the setup script, then polls step
   checks every 3 seconds.
4. Revealing a hint calls `POST /api/missions/:id/hints/:index`; the server records the
   highest hint index used.
5. Step progress is persisted with `POST /api/missions/:id/progress`.
6. "Check my work" runs all step checks and then the mission's `validateScript`. The client
   substitutes the session nonce into the script's `{{nonce}}` placeholder; the script
   echoes it to `~/.tux_validation_nonce`, which is read back as proof.
7. On success the client optimistically updates XP, then calls
   `POST /api/missions/:id/complete` with the nonce.
8. The backend validates the session, nonce, and minimum elapsed time, awards XP exactly
   once, updates streak/level, writes an `XpEvent`, and returns the next mission.
9. `MissionComplete` shows a celebration modal with XP, streak, level-up, and next mission.

### In-browser Linux VM (`vm/`)

- **Runtime:** CheerpX (Leaning Technologies), loaded dynamically from the official CDN or
  the npm package (`@leaningtech/cheerpx`). The runtime is never self-hosted.
- **Disk:** remote Debian Buster ext2 image (`disks.webvm.io`), opened via `CloudDevice`
  (WebSocket) with an HTTP byte-device fallback.
- **Persistence:** IndexedDB overlay (`tux_learner_overlay_v2`) stores the learner's
  changes locally. A health probe (`__TUX_VM_OK__`) detects corrupted overlays and rebuilds
  them automatically.
- **Mounts:** `/`, `/data`, `/dev`, `/dev/pts`, `/proc`, `/sys`.
- **Crash protection:** repeated rapid shell crashes trigger an error screen and an overlay
  reset on retry.
- **Cross-origin isolation:** both Vite and Express send
  `Cross-Origin-Opener-Policy: same-origin` and
  `Cross-Origin-Embedder-Policy: require-corp`, which CheerpX requires for
  `SharedArrayBuffer`.
- **Utilities:** `runCommand`, `writeFile` (base64), `readFile`, `listDir`, `resetVM`.
- **Mission runner:** seeds files, runs setup, evaluates step checks, runs final validation,
  and can fast-forward state (helper exists but is not currently called).

---

## 6. Gamification and Progression

### XP and levels

- Every mission awards its `xpReward`, reduced by hints used:
  - 0 hints → 100%
  - 1 hint → 80%
  - 2 hints → 60%
  - 3+ hints → 40%, with a floor of 10 XP.
- Level formula (used consistently in frontend and backend):
  `level = max(1, floor(xp / 500) + 1)`.
- Penguin rank titles:
  - Levels 1–5: **Egg**
  - 6–10: **Chick**
  - 11–20: **Rockhopper**
  - 21–35: **Emperor**
  - 36+: **Root Penguin**

### Streaks

- A streak increments only when the learner completes the day's **Command of the Day**
  (the daily mission), not from arbitrary mission completions.
- Both current and best streaks are stored (`streakCurrent`, `streakBest`).
- The dashboard reports whether the streak is active today.
- **Streak freezes:** each user banks one freeze per week (`streakFreezes`, max 2).
  When the learner misses a day and a freeze is banked, completing the daily mission
  spends the freeze automatically so the streak carries instead of resetting. The
  completion response reports `streakFreezeUsed`; the dashboard streak payload reports
  the remaining banked freeze count (`streak.freezes`).

### Command of the Day

- Deterministic daily selection: `seed = YYYYMMDD`, `index = seed % missionCount`.
- The same mission stays selected for the entire day (LeetCode POTD style).
- Completion status is computed per user; difficulty is derived from XP reward
  (`<50` Easy, `50–80` Medium, `>80` Hard).

### Badges

`src/features/badges/badgeData.js` defines **24 badges** in six categories:

- **Progress:** Hatchling, Penguin Jr., Tux Warrior, Shell God.
- **Modules:** completion badges for selected worlds.
- **Streaks:** First Flame (1 day), On Fire (7), Unstoppable (30), Legendary (100).
- **Bosses:** Bug Slayer, Dragon Tamer, Boss Destroyer.
- **Performance:** No Hints, Speed Runner, Perfectionist, XP Hoarder.
- **Secret:** sudo make me, rm -rf whoops, Night Owl.

Badge state is derived from live progress data, never hardcoded as earned. Earned dates are
stored locally for display.

### Leaderboards

- **Weekly leaderboard** (dashboard rail): sums `XpEvent` amounts from the last 7 days,
  top 10, and appends the current user if outside the top 10.
- **All-time leaderboard** (`/ranking`): every user ordered by XP descending, with dense
  ranks and current-user highlighting. Ranking is computed in the database, not the UI.

---

## 7. Authentication and Account Flows

### Email registration with OTP

1. Client checks email availability (`POST /api/auth/check-email`).
2. `POST /api/auth/send-otp` generates a 6-digit code, stores only its hash, and emails it.
3. `POST /api/auth/verify-otp` validates the code, creates the account, and issues a JWT.
4. New users are routed to display-name onboarding.

OTP records expire after 5 minutes, enforce a cooldown, track attempts, and are consumed
after successful verification. The OTP value is never returned in an API response.

### Password login

- `POST /api/auth/login` verifies a bcrypt hash and issues a JWT.
- "Remember me" selects a 30-day token; otherwise 15 minutes.
- OAuth-only accounts receive a clear message to use their provider or reset a password.

### Google OAuth

- `GET /api/auth/google` starts the Passport consent flow.
- `GET /api/auth/google/callback` redirects back with the JWT in the URL **fragment**, which
  is not sent to servers or proxies.
- `POST /api/auth/google` supports Google Identity Services credential verification
  (signature-verified ID token; client-supplied identity fields are never trusted).

### Password reset

- `POST /api/auth/forgot-password` always returns a generic response to prevent account
  enumeration.
- A 32-byte random token is emailed; only its SHA-256 digest is stored.
- Tokens expire after 15 minutes, are one-time use, and are invalidated when the password
  changes.
- `GET /api/auth/verify-reset-token` and `POST /api/auth/reset-password` complete the flow.
- The frontend handles `/reset-password` outside the main route table and returns to login
  with a notice.

### Session invalidation

JWTs include a `pv` tag: the last 10 characters of the current bcrypt hash, or `"oauth"` for
password-less accounts. Changing or resetting a password changes the tag, invalidating every
previously issued token for that user.

> Note: a GitHub Passport strategy is configured in `src/config/passport.js`, but GitHub
> routes are not currently mounted in `authRoutes.js`.

---

## 8. Technology Stack

### Frontend

| Concern | Technology |
| --- | --- |
| UI framework | React 19 |
| Build tool | Vite 8 (`@vitejs/plugin-react`) |
| Routing | React Router DOM 7 |
| Styling | CSS Modules + global CSS custom properties (design tokens) |
| 3D mascot | Three.js, `@react-three/fiber`, `@react-three/drei` |
| Animation | `motion` |
| Terminal | `@xterm/xterm` + `@xterm/addon-fit` |
| Linux VM | `@leaningtech/cheerpx` (CheerpX) |
| Tabs primitive | Radix UI Tabs |
| Icons | `lucide-react` |
| HTTP | Native `fetch` (axios is listed as a dependency but is not used in `src`) |
| Linting | Oxlint |
| E2E testing | Playwright |
| Language | JavaScript/JSX with some TypeScript components and TS E2E specs |

### Backend

| Concern | Technology |
| --- | --- |
| Runtime | Node.js + Express 5 |
| ORM | Prisma 6 |
| Database | PostgreSQL |
| Auth | JWT (`jsonwebtoken`), bcryptjs, Passport (Google, GitHub strategy) |
| Email | Nodemailer (Gmail transport) |
| Security | Helmet, CORS allowlist, custom rate limiters |
| Logging | Winston + file logs (`logs/auth.log`, `logs/error.log`) |
| Dev reload | Nodemon |

---

## 9. Repository Structure

```text
tux-tutor/
├── index.html                  Vite entry point
├── vite.config.js              Dev server, COOP/COEP headers, /api proxy
├── playwright.config.ts        E2E config (Chromium, port 5173)
├── DESIGN_SYSTEM.md            Apple-store-style design specification
├── AGENTS.md / GEMINI.md       Testing and implementation guidelines
├── THIRD_PARTY.md              CheerpX and xterm licensing notices
├── start.bat                   Windows launcher for frontend + backend
├── e2e/                        Playwright end-to-end specs
├── public/                     Logos, favicons, fonts, tux.glb
├── scripts/                    Image/logo and data utility scripts
├── src/
│   ├── App.jsx                 Route table, auth shell, reset-password handling
│   ├── main.jsx                React root
│   ├── assets/                 Images, 3D model, learning-material PDFs
│   ├── components/
│   │   ├── auth/               AuthPage, NameSetupPage, ResetPasswordPage
│   │   ├── layout/             AppShell, Sidebar
│   │   ├── routing/            ProtectedRoute, PublicRoute
│   │   ├── ui/                 Button, Card, Input, Modal, Toast, Avatar, etc.
│   │   ├── reactbits/          CountUp, SpotlightCard
│   │   └── Tux*.jsx            3D mascot, loader, mood, celebration
│   ├── context/                Auth, Theme, UserProgress providers
│   ├── features/
│   │   ├── dashboard/          Learning path, world banner, stats rail
│   │   ├── mission/            Workspace, preview tabs, terminal, VM, completion
│   │   ├── badges/             Badge catalogue and page
│   │   ├── ranking/            All-time leaderboard
│   │   ├── about/              About page
│   │   ├── utility/            Error/status pages
│   │   └── sidebar-preview/    Dev preview route
│   ├── pages/                  LandingPage
│   ├── styles/                 tokens, global, theme, typography, fonts
│   └── utils/                  API base, auth storage, levels, progress math, user
└── tux-tutor-server/
    ├── server.js               Express app, security headers, route mounting
    ├── db.js                   Prisma client singleton
    ├── prisma/
    │   ├── schema.prisma       Database schema
    │   ├── seed.js             8 worlds + missions + demo users
    │   └── migrations/         Migration history
    ├── routes/
    │   ├── dashboard/          Dashboard controller/service/router
    │   ├── leaderboard/        All-time leaderboard
    │   └── mission/            Mission content and progression
    └── src/
        ├── config/             env validation, Passport strategies
        ├── controllers/        auth and user controllers
        ├── middleware/         JWT auth, rate limiting
        ├── routes/             auth and user routes
        ├── services/           OTP, email, Google token verification
        ├── templates/          HTML email templates
        └── utils/              logging, username, display name
```

---

## 10. Frontend Architecture

### Routing

Routing is centralized in `src/App.jsx` with lazy-loaded pages under a shared `Suspense`
fallback.

| Path | Access | Purpose |
| --- | --- | --- |
| `/` | Public; signed-in users redirected | Marketing landing page |
| `/login`, `/register` | Public-only | Auth screen (login/signup modes) |
| `/about` | Public | About Tux Tutor |
| `/onboarding/name` | Protected | Display-name setup |
| `/dashboard` | Protected | Learning path + stats rail |
| `/learn` | Protected | Redirects to `/dashboard` |
| `/missions/:id` | Protected | Full-screen mission workspace |
| `/terminal` | Protected | Redirects to `/missions/1` |
| `/badges` | Protected | Badge collection |
| `/ranking`, `/leaderboard` | Protected | All-time leaderboard |
| `/bosses` | Protected | Placeholder page |
| `/settings` | Protected | Placeholder page |
| `/profile` | Protected | Account and progress summary |
| `/sidebar` | Protected | Sidebar design preview (dev utility) |
| `/error`, `/general-error`, `/empty-state` | Protected | Design/status previews |
| `/access-denied`, `/unauthorized` | Public | 401/403 status pages |
| `*` | Public | Smart 404 (signed-in vs signed-out shell) |

`/reset-password` is intercepted before the router renders and shown as a full-screen flow.

### State management

No external state library is used. Context providers handle global concerns:

- **AuthContext** — current user, sign-out, user updates.
- **ThemeContext** — `light`/`dark`, persisted in `localStorage` under `tux-theme`.
- **UserProgressContext** — single source of truth for dashboard data, XP, level, streak,
  worlds, daily mission, leaderboard, and next world.

`UserProgressContext` includes:

- request sequencing to discard stale responses,
- in-flight request deduplication,
- optimistic XP/progress updates with rollback,
- server-confirmed completion syncing,
- stale-data refresh (`refreshIfStale`).

Auth state is persisted in `localStorage` (`token`, `tux_user`) and revalidated against
`GET /api/auth/me` on startup.

### Component and styling conventions

- Pages own their `AppShell` (sidebar + main + optional right rail).
- Feature folders group page, hooks, and CSS Modules by domain.
- Shared UI primitives live in `src/components/ui`.
- Icons come from `lucide-react` only.
- Styling uses CSS Modules and design tokens; raw hex values are avoided in component CSS.
- `motion` powers page/entrance animations; React Three Fiber renders the 3D Tux.

---

## 11. Backend Architecture

Requests flow through:

```text
server.js
  ├── Helmet security headers
  ├── CORS allowlist (FRONTEND_URL + localhost:5173)
  ├── JSON body parsing
  ├── Passport initialization
  ├── COOP/COEP headers for CheerpX
  └── routers
        ├── /api/auth        → src/routes/authRoutes.js
        ├── /api/user        → src/routes/userRoutes.js
        ├── /api/dashboard   → routes/dashboard/
        ├── /api/leaderboard → routes/leaderboard/
        └── /api/missions    → routes/mission/
```

The codebase follows a controller → service pattern for dashboard, leaderboard, and mission
domains. Prisma is the only database access layer (one raw SQL aggregate for XP totals).

### API reference

All endpoints return JSON. Protected endpoints require
`Authorization: Bearer <JWT>`.

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | No | API + database health check |
| POST | `/api/auth/check-email` | No | Check email availability / pending verification |
| POST | `/api/auth/register` | No | Alias for sending an OTP |
| POST | `/api/auth/send-otp` | No | Send a 6-digit verification code |
| POST | `/api/auth/verify-otp` | No | Verify code; create user and issue JWT |
| POST | `/api/auth/login` | No | Password login |
| GET | `/api/auth/google` | No | Start Google OAuth consent flow |
| GET | `/api/auth/google/callback` | No | Google OAuth callback (JWT in fragment) |
| POST | `/api/auth/google` | No | Verify Google ID token and sign in |
| POST | `/api/auth/forgot-password` | No | Request a password reset email |
| GET | `/api/auth/verify-reset-token` | No | Validate a reset token |
| POST | `/api/auth/reset-password` | No | Set a new password |
| GET | `/api/auth/me` | Yes | Current user profile |
| PATCH | `/api/user/name` | Yes | Save a validated display name |
| GET | `/api/dashboard` | Yes | Full dashboard payload |
| GET | `/api/dashboard/daily-mission` | Yes | Command of the Day |
| GET | `/api/leaderboard` | Yes | All-time ranking |
| GET | `/api/missions/:id` | Yes | Mission definition + user progress |
| POST | `/api/missions/:id/start` | Yes | Start/refresh a session and issue a validation nonce |
| POST | `/api/missions/:id/hints/:index` | Yes | Reveal a progressive hint |
| POST | `/api/missions/:id/progress` | Yes | Persist step checklist progress |
| POST | `/api/missions/:id/complete` | Yes | Verify session + nonce and award XP |

### Dashboard payload

`GET /api/dashboard` returns:

```json
{
  "user": { "name", "displayName", "username", "email", "level", "xp", "xpToNext" },
  "streak": { "current", "best", "activeToday", "freezes" },
  "stats": { "missionsCompleted", "missionsTotal", "totalXp" },
  "worlds": [
    { "id", "name", "orderIndex", "unlocked", "progress",
      "missions": [{ "id", "title", "description", "status", "xpReward" }],
      "boss": { "id", "status" } }
  ],
  "dailyMission": { "id", "title", "worldName", "moduleTag", "difficulty", "completed" },
  "todaysMission": { "id", "title", "worldName", "xpReward" },
  "leaderboard": [{ "rank", "username", "weeklyXp", "isCurrentUser" }],
  "nextWorld": { "name", "required", "completed" }
}
```

### Mission completion response

```json
{
  "alreadyCompleted": false,
  "xpAwarded": 40,
  "totalXp": 520,
  "newLevel": 2,
  "levelTitle": "Egg",
  "streak": 3,
  "isDailyMission": true,
  "streakIncremented": true,
  "streakFreezeUsed": false,
  "nextMission": { "id": 2, "title": "Directory & File Creation" }
}
```

---

## 12. Database Schema (PostgreSQL + Prisma)

| Model | Key fields | Notes |
| --- | --- | --- |
| `User` | `id`, `username`, `email`, `displayName`, `password`, `githubId`, `googleId`, `xp`, `level`, `streakCurrent`, `streakBest`, `lastDailyCompletedDate`, `streakFreezes`, `lastFreezeGrantedAt` | OAuth accounts may have no password |
| `World` | `id`, `name`, `orderIndex`, `unlockRequirement` | Ordered curriculum zones |
| `Mission` | `id`, `title`, `description`, `worldId`, `orderIndex`, `type`, `xpReward`, `steps`, `seedFiles`, `setupScript`, `validateScript`, `hints`, `minSeconds` | JSON fields hold mission runtime config |
| `UserMission` | `userId`, `missionId`, `status`, `startedAt`, `completedAt`, `stepsCompleted`, `hintsUsed`, `xpAwarded` | Unique per user+mission |
| `XpEvent` | `userId`, `amount`, `createdAt` | Powers weekly leaderboard |
| `Achievement` | `userId`, `badge`, `earnedAt` | Present in schema; badge UI currently derives state from progress |
| `Otp` | `email`, `otpHash`, `expiresAt`, `attempts`, `consumedAt` | Hashed, expiring verification codes |
| `PasswordResetToken` | `token`, `userId`, `expiresAt` | Stores SHA-256 digest only |
| `LoginLog` | `email`, `ipAddress`, `timestamp`, `success` | Authentication audit trail |

Indexes cover OTP lookup by email/date, reset tokens by token/user, and login logs by
email/timestamp.

---

## 13. Security and Integrity Measures

- **JWT hardening:** HS256 verification, explicit algorithm allowlist, password-tag
  invalidation on credential changes.
- **Password hashing:** bcrypt with 10 rounds.
- **OTP security:** hashed storage, 5-minute expiry, attempt tracking, cooldown, one-time
  consumption, never returned to the client.
- **Password reset:** 32-byte random token, SHA-256 at rest, 15-minute expiry, one-time use,
  anti-enumeration responses, same-password rejection.
- **Rate limiting:** in-memory per-IP limiters for login (10 per 15 min), OTP send/verify,
  email checks, and password reset. `Retry-After` is returned on 429.
- **CORS:** explicit allowlist; requests without an `Origin` header are allowed for
  non-browser clients.
- **Helmet:** baseline security headers; CSP disabled because the API serves JSON only.
- **Proxy awareness:** `TRUST_PROXY=true` opt-in so `req.ip` is accurate behind a reverse
  proxy without blindly trusting forwarded headers.
- **Mission integrity:**
  - completion requires a server-recorded `/start` session;
  - `/start` issues a random per-session nonce that the mission validator must echo into
    the VM; `/complete` rejects missing, stale, or mismatched nonces and clears the nonce
    after use;
  - minimum elapsed time is enforced from the server timestamp;
  - XP is awarded exactly once via a conditional `updateMany` compare-and-swap inside a
    transaction;
  - XP increments are atomic;
  - hint usage is monotonic (clients cannot reset it to dodge the penalty);
  - step progress is sanitized and capped.
- **OAuth:** Google ID tokens are signature-verified; client-supplied identity fields are
  never trusted. The OAuth callback delivers the JWT in a URL fragment.
- **Environment validation:** production refuses to boot without a strong `JWT_SECRET`.

---

## 14. Design System

The product follows the specification in `DESIGN_SYSTEM.md` and the tokens in
`src/styles/tokens.css`.

- **Aesthetic:** Apple Store precision — generous spacing, hairline borders, restrained
  shadows, pill-shaped buttons.
- **Light theme:** off-white canvas, white surfaces, near-black `#1D1D1F` text, warm gray
  `#6E6E73`, single crimson accent `#DC2626`.
- **Dark theme:** supported through `data-theme="dark"` and token overrides in
  `src/styles/theme.css`.
- **Typography:** system SF Pro stack with Inter fallbacks; JetBrains Mono for terminal
  content. Mixed-weight headlines (bold crimson + light near-black).
- **Spacing:** 8px scale (`--space-*`), section padding 80px desktop / 40px mobile.
- **Buttons:** primary crimson pill, secondary outlined pill, 980px radius.
- **Motion:** `motion` for entrance/exit, restrained easing, celebration moments only.
- **Mascot:** 3D Tux model (`public/tux.glb`) with React Three Fiber; mood variants and a
  celebration animation; canvas stage with performance safeguards.
- **World accents:** each curriculum world has a muted accent used only on tags, nodes, and
  path strokes.

Strict guardrails from the design doc: no pure black, no `font-weight: 500`, no uppercase
headings (only 12px eyebrows), body line-height 1.65, and no non-token text colors.

---

## 15. Testing and Verification

### Playwright E2E

`playwright.config.ts` runs Chromium against `http://localhost:5173` with a single worker,
no retries locally, and `npm run dev` as the web server.

Specs in `e2e/`:

- `dashboardWelcome.spec.ts` — dashboard greeting, stats, path rendering.
- `windingPath.spec.ts` — learning-path layout/behavior.
- `missionWorkspace.spec.ts` — split view, tabs, terminal shell.
- `missionXpSync.spec.ts` — completion XP synchronization (CheerpX stubbed).
- `nameOnboarding.spec.ts` — display-name onboarding.
- `userButton.spec.ts` — sidebar user menu/popover.

### Unit tests

`src/utils/user.test.js` and `src/utils/progressState.test.js` currently use Node's built-in
`node:test` + `node:assert`. Note: `package.json` does not yet define a `test` script or
include Vitest, even though `AGENTS.md` recommends Vitest for unit/component tests.

### Manual verification guidance

Per `AGENTS.md`: prefer unit/API-level verification for logic, reserve Playwright for
critical journeys and visual checks, use semantic selectors, avoid speculative screenshots,
and close browsers promptly.

---

## 16. Running Locally

### Prerequisites

- Node.js (a recent LTS version)
- PostgreSQL database
- A Gmail account with an app password (for OTP/reset emails)
- Optional: Google OAuth credentials
- Internet access for the CheerpX runtime and Debian disk image

### 1. Frontend

```bash
npm install
npm run dev
```

Vite serves `http://localhost:5173`, proxies `/api` to `http://localhost:5000`, and sets the
COOP/COEP headers required by CheerpX.

### 2. Backend

```bash
cd tux-tutor-server
npm install
```

Create `tux-tutor-server/.env` from `.env.example` and fill in:

```env
PORT=5000
JWT_SECRET=<at least 32 random characters>
DATABASE_URL=postgresql://user:password@localhost:5432/tux_tutor_db?schema=public
GMAIL_USER=your_email@gmail.com
GMAIL_PASS=your_gmail_app_password
EMAIL_FROM=Tux Tutor <your_email@gmail.com>
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback
FRONTEND_URL=http://localhost:5173
TRUST_PROXY=false
```

Initialize and seed the database:

```bash
npx prisma migrate dev
npm run seed
```

Start the API:

```bash
npm run dev
```

### 3. One-command Windows launch

From the repository root, `start.bat`:

- frees port 5173 if occupied,
- launches the Vite frontend in one terminal,
- launches the Express backend in another.

It assumes dependencies and the backend `.env` are already configured.

### Frontend environment variables

- `VITE_API_URL` — optional API origin when frontend and backend are hosted separately
  (defaults to same-origin, which works with the Vite proxy in development).
- `VITE_CHEERPX_DISK_URL` — optional override for the CheerpX disk image URL.

### Useful backend scripts

| Script | Purpose |
| --- | --- |
| `npm start` | Run the server with Node |
| `npm run dev` | Run with Nodemon |
| `npm run migrate` | `prisma migrate dev` |
| `npm run seed` | Seed worlds, missions, and demo users |
| `npm run db:push` | Push schema without a migration |
| `npm run generate` | Generate Prisma Client |
| `npm run db:reset-users` | Reset user data via `reset-data.js` |
| `npm run db:reset-sql` | Execute `reset_database.sql` |

---

## 17. Third-Party Licensing

- **CheerpX** — proprietary, CheerpX Community License. Free for individuals, one-person
  companies, FOSS projects, and non-commercial evaluations. The runtime is loaded from
  `cxrtnc.leaningtech.com` and is never self-hosted or redistributed. Commercial,
  enterprise, institutional, or multi-seat academic deployments may require a paid license.
- **xterm.js** — MIT (Microsoft Corporation).
- **React, Vite, Prisma, Express, Three.js, and other dependencies** — under their respective
  open-source licenses.

See `THIRD_PARTY.md` for details.

---

## 18. Current State and Known Gaps

These are useful to know when extending the project:

1. **README.md is still the stock Vite template** and does not describe the application;
   this file fills that role.
2. **Curriculum depth varies.** Several later-world missions in `seed.js` are scaffold
   entries with only a title, description, and reference command. Missions without
   `steps` and `validateScript` are rejected by the seed guard, and `runValidation`
   fails closed (no `'true'` fallback), so they can no longer complete without real work.
   The richer World 1 missions show the intended content depth.
3. **`fastForwardScript` and `requiresStateFrom` are modeled but not wired** into the
   frontend flow.
4. **Bosses and settings routes are placeholders.** `/bosses` and `/settings` render
   presentation-only empty states.
5. **Badge telemetry is partial.** The API does not currently return `missionStats`,
   `sudoCount`, `failureCount`, or `nightOwl`, so performance/secret badges generally stay
   locked even though their rules are implemented.
6. **GitHub OAuth is configured but not routed.** The Passport strategy exists; only Google
   endpoints are mounted.
7. **Leaderboard periods:** the all-time API is real; weekly and monthly filters on the
   ranking page are intentionally disabled. The dashboard's weekly leaderboard is real.
8. **Validation is client-side.** The browser runs the mission `validateScript` inside the
   VM. The server verifies session timing, idempotency, and the per-session nonce the
   validator writes into the VM, but it does not re-inspect the VM filesystem. This is a
   deliberate trust trade-off for a browser-only sandbox: the nonce binds a completion to a
   real `/start` session and blocks casual replay, but a determined user still controls the
   VM they are validating in.
9. **Rate limiting is in-memory** and per process; a multi-instance deployment should use a
   shared store.
10. **VM dependency:** missions require network access to the CheerpX CDN and disk image,
    plus correct cross-origin isolation headers. Corporate proxies or missing headers will
    block boot.
11. **Unit test runner mismatch:** tests use `node:test`, while project guidance references
    Vitest; there is no `test` npm script yet.
12. **Demo users** are seeded for leaderboard content; production deployments should remove
    or replace them.

---

## 19. Glossary

| Term | Meaning |
| --- | --- |
| **World / Module** | A themed curriculum chapter containing missions and a boss |
| **Mission** | A single interactive Linux exercise |
| **Boss** | A harder capstone mission at the end of a world |
| **Command of the Day** | Deterministic daily mission that drives streak progress |
| **XP** | Experience points awarded per mission |
| **Streak** | Consecutive days completing the daily mission |
| **Overlay** | IndexedDB layer persisting VM filesystem changes |
| **CheerpX** | x86 virtualization runtime that executes Linux in WebAssembly |
| **Seed files** | Files pre-created in the VM for a mission |
| **Validation script** | Shell test whose exit code decides mission success |

---

## 20. Summary

Tux Tutor combines a real browser-based Linux environment with a structured, game-like
curriculum. Its strongest technical ideas are the client-side CheerpX VM with persistent
overlay storage, mission content stored as executable configuration, server-authoritative
progress with idempotent XP awarding, and a cohesive Apple-inspired design system. The
project is already a working end-to-end product for the first curriculum world and the core
learning loop; the main opportunities are deepening later-world content, wiring the
remaining gamification telemetry, and completing the placeholder routes.
