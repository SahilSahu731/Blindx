# Curevo

Curevo is a single full-stack Next.js workspace. The browser application, REST API,
MongoDB domain layer, and Socket.IO realtime server all live in `apps/web` and run
from one persistent Node process.

The requested product direction is self-guided wellbeing and focus support for
everyday overwhelm, distraction, and procrastination. That direction has not been
approved as a wellness product or for public launch. Curevo is not a medical service,
crisis service, diagnostic tool, treatment, cure, or substitute for professional
care. Existing clinical workflow code remains review-only while it is separated from
the proposed product domain.

## Workspace

- `apps/web` — the complete Next.js application and server runtime
- `apps/app` — reserved for a future app; intentionally empty except for `.gitkeep`
- `docs` — governance, safety, and architecture records

See the [repository analysis](docs/repository-analysis.md) for the migration
decision, audited inventory, retained legacy risks, and verification boundaries.

## Local development

```bash
docker compose up -d mongo
npm install
npm run dev
```

Open `http://localhost:3000`. Copy `apps/web/.env.example` to
`apps/web/.env.local` and provide the required local values before exercising
authenticated API flows.

## You too? (anonymous thought pile)

A standalone page at `/you-too`, with its API under `/api/pile` and code in
`apps/web/src/server/pile`. It shares no accounts, sessions or patient data with the
rest of Curevo, and remains subject to the same production write freeze.

```bash
npm run pile:model --workspace @curevo/web   # once, about 135 MB, checksum verified
npm run dev                                  # then open http://localhost:3000/you-too
```

Matching runs on this server; notes are not sent to an outside AI service. A stored note
holds its text, its matching vector, the day of the daily question it answers (if any), a hash of the writer's random key, two counters, a
hidden flag and an expiry day. Notes are deleted after 30 days. Daily questions
live in `pile/questions.js` and change at midnight UTC; today's answers are only sent to
someone who has answered.

Two reports from different people hide a note. Administrators with the `operations` or
`super-admin` scope review notes at `/admin-dashboard/pile`; each decision is written to the
audit log without the note's words. Fonts are served from `public/you-too/fonts`, so visitors
make no requests to other companies. The API tests need a
throwaway database: `PILE_TEST_DB=mongodb://127.0.0.1:27017/pile_test npm test`.

## Verification

```bash
npm run verify
npm run test:e2e:m6 --workspace @curevo/web
```

The second command runs the refreshed responsive landing, navigation, pathfinder,
theme, reduced-motion, and auth-hydration browser suite.

Production writes, search indexing, and the existing wellness calculators stay
disabled until their respective governance gates are completed. The controlling
status remains **PUBLIC LAUNCH BLOCKED**.
