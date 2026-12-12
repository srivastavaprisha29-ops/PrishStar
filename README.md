# PrishStar

[Live application](https://prishstar.srivastavaprisha29.workers.dev/)

## Stack

- React 19, TypeScript, Vinext, Vite
- Cloudflare Workers
- Cloudflare D1 (SQLite), Drizzle ORM
- Cloudflare R2
- GitHub Actions

## Architecture

`worker/index.ts` handles requests through Vinext. API routes store entry metadata in D1 and media objects in R2.

| Path | Responsibility |
| --- | --- |
| `app/page.tsx` | Profile, stories, feed, journal, lists, reminders |
| `app/person/` | Owner-only life feed and manual logging |
| `app/api/person/` | Private observations, daily and weekly summaries, cursor-based history |
| `app/api/entries/` | Entry retrieval, creation, publication, deletion |
| `app/api/media/` | Uploads and byte-range media delivery |
| `app/api/owner/` | Owner authentication and logout |
| `app/api/session/` | Session status |
| `app/api/archive/` | Content export and import |
| `app/api/bridge/` | Authenticated cross-deployment transfer |
| `db/schema.ts` | Entry and login-attempt schemas |
| `drizzle/` | SQL migrations |
| `lib/` | Authorization, sessions, visibility, expiry, transfer |
| `scripts/` | Build, provisioning, deployment, verification |

## Content and media

Stories and feed posts publish on submission. Owners can unpublish or delete entries. Other entry types use an explicit publication setting.

- Stories expire after 24 hours.
- Feed posts expire after seven days.
- Upload limit: 95 MB per file; no application-level video duration limit.
- Formats: JPEG, PNG, WebP, GIF, MP4, WebM, MOV, Ogg video.
- Playback depends on browser codec support.
- Video uploads include a local preview and selectable cover frame.
- Soundtracks support audio upload, start/end selection, and independent music/video volume. Audio is stored separately in R2 and synchronized during playback.
- Media requests support byte ranges.
- Expiry blocks entry retrieval and media access; it does not physically delete stored records or objects.

## Authentication

The standalone deployment uses eight-hour signed owner sessions. Cookies use `Secure`, `HttpOnly`, and `SameSite=Strict`. Mutation routes enforce owner authorization and same-origin checks. Login attempts are rate-limited.

Public requests return published, unexpired entries and their associated media. Changing the owner password invalidates existing sessions.

The original hosting integration uses managed identity and `PRISHSTAR_OWNER_EMAIL`.

## Person API

Open **My life feed** from the archive navigation. The owner can log sleep, water,
workouts, screen time, focus, mood, notes, and custom metrics. Logs use the selected
calendar date. Mood, energy, stress, and sleep-quality ratings are averaged. Other daily numeric metrics are totaled by
metric, name, and unit. Weekly sleep is averaged across the days with sleep logs.
History loads older cards as you scroll and can be filtered by metric.

`/api/person` uses the owner session and returns private, uncached responses. Its
data lives in its own D1 table. The public archive and its transfer endpoints use
the separate entries table.

| Request | Behavior |
| --- | --- |
| `GET /api/person?day=2026-12-11` | Return history plus daily and weekly summaries ending on the selected date |
| `GET /api/person?metric=sleep&cursor=…` | Read history by metric using the previous response's opaque `nextCursor` |
| `POST /api/person` | Save a JSON observation |
| `DELETE /api/person?id=…` | Delete a saved observation |

Example body: `{"metric":"water","day":"2026-12-11","value":350,"note":"With lunch"}`.

Built-in IDs include `sleep` (hours), `water` (millilitres), `steps` (count),
`caffeine` (cups), and `mood`, `energy`, `stress`, and `sleep_quality` (1–5).
`workout`, `walking`, `stretching`, `meditation`, `focus`, `screen`,
`scrolling`, `reading`, `outdoors`, and `social` use minutes. A `custom` observation requires
`label` and `unit`. A `note` requires text in `note` and omits `value`.

## Development

Requires Node.js 22.13+ and pnpm 11.25.0.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm run build
pnpm run dev
```

Local D1 schema initialization:

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_slimy_spectrum.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_lucky_harrier.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0002_person_observations.sql
```

Generate schema migrations with `pnpm run db:generate`. Local storage is separate from production.

## Deployment

`.github/workflows/deploy-cloudflare.yml` runs on pushes to `main` and manual dispatch.

Repository secrets:

| Secret | Purpose |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account identifier |
| `CLOUDFLARE_API_TOKEN` | Scoped provisioning and deployment token |
| `PRISHSTAR_ADMIN_PASSWORD` | Owner password, minimum 12 characters |

The API token requires Workers Scripts Edit, D1 Edit, Workers R2 Storage Edit, and Account Settings Read. R2 and a Workers subdomain must be enabled.

The pipeline provisions `prishstar-db` and `prishstar-media`, builds with `vite.cloudflare.config.ts`, applies migrations, deploys the Worker, installs runtime secrets, and runs live API checks. Owner login is at `/owner`.

The default Vite configuration supports the original hosting integration. The standalone configuration targets the independent Cloudflare deployment.

### Cross-deployment transfer

The source host uses `PRISHSTAR_SYNC_SECRET` and `PRISHSTAR_SYNC_TARGET` to mirror uploads and entry changes to the standalone host. Both hosts authenticate bridge requests with the shared secret.

`scripts/source-bridge.mjs` decrypts `.openai/bridge.encrypted` using a private key stored in R2. `scripts/source-migrate.mjs` performs the initial transfer, preserves entry timestamps, and verifies public story/feed media. An R2 completion marker prevents repeated migration.

## Verification

```sh
node --experimental-strip-types --test tests/owner-session.test.mjs
pnpm run build
```

Deployment checks cover anonymous access restrictions, owner login, uploads, immediate story/feed publication, public media access, unpublishing, and deletion. Verification entries are removed after the checks.


## Star Planner

Sign in and open My life feed → Open planner. The owner-only /daily dashboard
uses a single revisioned D1 record from drizzle/0003_daily_planner.sql.
The feed preview shows the next priority and completed habits. Checkmarks do
not create duplicate workout or water observations. Local audio files remain on
the device. Daily has a separate JSON export from the public archive.

On the original browser, open https://srivastavaprisha29-ops.github.io/Prisha-s-Daily-/
and choose Export for PrishStar. In Star Planner on PrishStar choose Import Daily backup and
select the JSON backup. Keep it private. Import keeps existing checkmarks,
merges lists and notes, and stops before writing if any day exceeds three priorities.
If another tab saves first, export the unsaved copy before reloading.
