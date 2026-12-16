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
gender and the other choices are never sent. If both press "Match" they become friends: each browser saves a shared random key, and they
can knock when both are online.

Play holds three games (`src/server/psst/games.js`, content in `public/psst/games.js`): Same or not,
Truth or dare and Draw together. Favs sends "What's your fav …?" as a normal message. Throw
(`public/psst/throw.js`) sends one of eight things flying at the other person's screen; throws are never saved or part of a report.

The page is `src/app/psst/page.html`, served by `route.ts` beside it, which fills in the site address
(`NEXT_PUBLIC_SITE_URL`) and only lets search engines in when `NEXT_PUBLIC_ALLOW_INDEXING=true`. The Buy Me a
Coffee link and the sponsors are in `public/psst/support.js`.

Photos and voice messages (`src/server/psst/media.js`, `public/psst/media.js`) travel in pieces under the
socket's size limit and stay in memory, the newest eight per chat. The page redraws photos smaller, which
drops their location, and they stay blurred until tapped. Recording needs https (or localhost).
Photos are locked until both people press Match, and the server refuses them before that. Nothing checks what a photo
shows, and voice messages are open from the start.

The header shows who is here now, and the home page how many people have ever searched. The total is one saved number
(`psst_totals`): each browser counts once, at most five a day per address.

The server is `src/server/psst`, on its own anonymous socket.io namespace. People, queues,
chats and blocks live in memory, so run **one process only**, and a restart ends every chat.
Messages are never logged or saved, except that a report stores the last 30, the last shared drawing, and the last three photos or voice messages from the reported person for reviewers at
`/psst/admin` for 30 days, or a year if they press "Keep for the police". Blocks use a hash of the address with a key that changes
daily. Links and contact details are refused in messages until both people keep each other. "Get social"
asks for a username; the other person picks what to give or rejects, and usernames are never saved or reported. The 18+ check
is only what people say about themselves.

`/psst/admin` opens with one six digit key and has nothing to do with Curevo accounts. Set or change it with the command below,
which asks for the key in the terminal and saves only a scrypt hash in the database `MONGO_URI` points to. Changing it signs
everyone out. Wrong tries are counted in the database: 5 in 15 minutes and 15 a day per address, 30 a day from everyone together.
A browser that has signed in before has its own count, so strangers can't lock the owner out of it (`src/server/psst/door.js`).

```bash
npm run psst:key --workspace @curevo/web
```

The rules, privacy policy and terms are in `src/app/psst/legal`, served at `/psst/rules`, `/psst/privacy` and `/psst/terms`. They describe
what the code does, so change them together, and have a lawyer read them.

`/psst/contact` is a form for anyone (`src/server/psst/contact.routes.js`). It saves the topic, the text and an optional email for 90 days,
at most 5 an hour per address, and shows them under Messages in `/psst/admin`. A link can pick the topic, such as `/psst/contact#sponsor`.

Before putting it online:

- Optional: `NEXT_PUBLIC_PSST_CONTACT` is a public email address, shown beside the contact form. `NEXT_PUBLIC_PSST_OFFICER` is the name of
  the person in charge of complaints, which India asks for. Both are public and are read when the site is built.
- Set `TRUST_PROXY_HOPS` to the number of proxies in front of the server (1 if unset). Wrong, and everyone looks like one address:
  the limits and blocks would then hit everybody.
- While `ALLOW_PRODUCTION_WRITES` is `false`, the admin page and its Block, Keep and Delete buttons work, but chats and the contact form are closed.
- Optional: `PSST_FILES_MB` (200) is how much memory photos and voice messages may use.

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
