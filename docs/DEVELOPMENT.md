# How BlindX works inside

The notes for whoever works on the code. The [README](../README.md) is the front page.
Paths below are inside `apps/web`.

Anonymous blind dates and blind friendships: a text chat with a stranger you can't see.
One Node process serves the pages (Next.js), the API (Express) and the chat (socket.io), all from `apps/web`.

```bash
npm install
npm run dev       # http://localhost:3000, needs MONGO_URI and SESSION_SECRET in apps/web/.env.local
npm run verify    # lint, tests and a production build
```

Some tests need a throwaway database, which they empty: set `PSST_TEST_DB` to the link of a second, empty Atlas database, then `npm test`.

## How it works

People choose a blind date or a blind friendship, their gender,
who they want to meet and a country to meet someone from. Their own country comes from their
device's time zone, never from their address. Two people are paired
only when each fits what the other asked for. They see a made-up name and the other's country;
gender and the other choices are never sent.

Matching (`src/server/psst/matching.js`) tries at once when someone starts searching, and again every two seconds for everyone who waits. Of the
people who fit, the longest wait goes first, with a head start for those who asked for something particular, and new faces before
familiar ones. People who just left each other aren't paired for five minutes. After three minutes the page asks whether to change
something and marks the changes that would find someone right now; with no answer for two more minutes the search stops.

If both press "Match" they become friends: each browser saves a shared random key, and they
can knock when both are online.

Play holds three games (`src/server/psst/games.js`, content in `public/psst/games.js`): Same or not,
Truth or dare and Draw together. Favs sends "What's your fav …?" as a normal message. Throw
(`public/psst/throw.js`) sends one of eight things flying at the other person's screen; throws are never saved or part of a report.

The front page is `src/app/page.html`, served by `route.ts` beside it, which fills in the site address
(`NEXT_PUBLIC_SITE_URL`) and only lets search engines in when `NEXT_PUBLIC_ALLOW_INDEXING=true`. The Buy Me a
Coffee link and the sponsors are in `public/psst/support.js`.

Photos and voice messages (`src/server/psst/media.js`, `public/psst/media.js`) travel in pieces under the
socket's size limit and stay in memory, the newest eight per chat. The page redraws photos smaller, which
drops their location, and they stay blurred until tapped. Recording needs https (or localhost).
Photos are locked until both people press Match, and the server refuses them before that. Nothing checks what a photo
shows, and voice messages are open from the start.

The header shows who is here now, and the home page how many people have ever searched. The total is one saved number
(`psst_totals`): each browser counts once, at most five a day per address.

The chat server is `src/server/psst`. People, queues,
chats and blocks live in memory, so run **one process only**, and a restart ends every chat.
Messages are never logged or saved, except that a report stores the last 30, the last shared drawing, and the last three photos or voice messages from the reported person for reviewers at
`/admin` for 30 days, or a year if they press "Keep for the police". Blocks use a hash of the address with a key that changes
daily. Links and contact details are refused in messages until both people keep each other. "Get social"
asks for a username; the other person picks what to give or rejects, and usernames are never saved or reported. The 18+ check
is only what people say about themselves.

`/admin` opens with one six digit key. Set or change it with the command below,
which asks for the key in the terminal and saves only a scrypt hash in the database `MONGO_URI` points to. Changing it signs
everyone out. Wrong tries are counted in the database: 5 in 15 minutes and 15 a day per address, 30 a day from everyone together.
A browser that has signed in before has its own count, so strangers can't lock the owner out of it (`src/server/psst/door.js`).

```bash
npm run psst:key
```

The rules, privacy policy and terms are in `src/app/legal`, served at `/rules`, `/privacy` and `/terms`. They describe
what the code does, so change them together, and have a lawyer read them.

`/contact` is a form for anyone (`src/server/psst/contact.routes.js`). It saves the topic, the text and an optional email for 90 days,
at most 5 an hour per address, and shows them under Messages in `/admin`. A link can pick the topic, such as `/contact#safety`. `/sponsors` has its own form,
and its messages have their own tab.

## Before putting it online

BlindX runs on Render's free plan from `render.yaml`: in a new Render workspace, New > Blueprint, pick this repository,
and type in `MONGO_URI` and `NEXT_PUBLIC_PSST_CONTACT` when it asks. A free UptimeRobot check on `https://blindx.site/_health`
every 5 minutes keeps it from sleeping. `deploy/` has the files for running it on a server of your own instead.


- Set `MONGO_URI`, `SESSION_SECRET` (32 characters or more), `CLIENT_URL` and `NEXT_PUBLIC_SITE_URL` (both https://blindx.site, which is also what they fall back to).
- Optional: `NEXT_PUBLIC_PSST_CONTACT` is a public email address, shown beside the contact form. `NEXT_PUBLIC_PSST_OFFICER` is the name of
  the person in charge of complaints, which India asks for. Both are public and are read when the site is built.
- Set `TRUST_PROXY_HOPS` to the number of proxies in front of the server (1 if unset). Wrong, and everyone looks like one address:
  the limits and blocks would then hit everybody.
- `PSST_CLOSED=true` closes the chats in a hurry. The pages, the contact form and the admin page stay open.
- Optional: `PSST_FILES_MB` (120) is how much memory photos and voice messages may use.
