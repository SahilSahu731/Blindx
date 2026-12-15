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

## Psst (blind dates and blind friendships)

A standalone page at `/psst`. People choose a blind date or a blind friendship, their gender,
who they want to meet and a country to meet someone from. Their own country comes from their
device's time zone, never from their address. Two people are paired
only when each fits what the other asked for. They see a made-up name and the other's country;
gender and the other choices are never sent. If both choose "Keep in touch" they become friends: each browser saves a shared random key, and they
can knock when both are online.

Play holds three games (`src/server/psst/games.js`, content in `public/psst/games.js`): Same or not,
Truth or dare and Draw together. Favs sends "What's your fav …?" as a normal message.

The page is `src/app/psst/page.html`, served by `route.ts` beside it, which fills in the site address
(`NEXT_PUBLIC_SITE_URL`) and only lets search engines in when `NEXT_PUBLIC_ALLOW_INDEXING=true`. The Buy Me a
Coffee link and the sponsors are in `public/psst/support.js`.

Photos and voice messages (`src/server/psst/media.js`, `public/psst/media.js`) travel in pieces under the
socket's size limit and stay in memory, the newest eight per chat. The page redraws photos smaller, which
drops their location, and they stay blurred until tapped. Recording needs https (or localhost).
Nothing checks what a photo shows: add a scanning service before opening this to the public.

The header shows who is here now, and the home page how many people have ever searched. The total is one saved number
(`psst_totals`): each browser counts once, at most five a day per address.

The server is `src/server/psst`, on its own anonymous socket.io namespace. People, queues,
chats and blocks live in memory, so run **one process only**, and a restart ends every chat.
Messages are never logged or saved, except that a report stores the last 30, the last shared drawing, and the last three photos or voice messages from the reported person for reviewers at
`/admin-dashboard/psst` for 30 days. Blocks use a hash of the address with a key that changes
daily. Links and contact details are refused in messages until both people keep each other. "Get social"
asks for a username; the other person picks what to give or rejects, and usernames are never saved or reported. The 18+ check
is only what people say about themselves.

## You too? (anonymous thought pile)

A standalone page at `/you-too`, with its API under `/api/pile` and code in
`apps/web/src/server/pile`. It shares no accounts, sessions or patient data with the
rest of Curevo, and remains subject to the same production write freeze.

```bash
npm run pile:model --workspace @curevo/web   # once, about 135 MB, checksum verified
npm run dev                                  # then open http://localhost:3000/you-too
```

Matching runs on this server; notes are not sent to an outside AI service. A stored note
holds its text, its matching vector, an optional feeling, which words its writer agreed to
hide (if any), a hash of the writer's random key, counters, a hidden flag and an expiry day.
Notes are deleted after 30 days.

The first screen is the covered note of the day: one real note with some words scribbled out,
the same for everyone, changing at midnight UTC. Only a note's writer can cover it, and an
administrator gives it a day under "Covered notes" at `/admin-dashboard/pile`. A day without
one opens on the writing page instead. The hidden words are only sent in answer to a guess.
Wrong guesses are counted but never stored; some close ones are kept and shown to others.

A note can carry one of the feelings in `public/you-too/feelings.js`, which the page and server
share. It sets the paper's colour and which fixed replies strangers can leave. Only counts of
each reply are stored, and only the writer sees them, under "While you were away".

A week after a thought is written, its writer is asked "Is it still true?", and people with
the same thought see the combined count. "Burn it" runs in the browser and sends nothing.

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
