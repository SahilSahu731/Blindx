<div align="center">

<a href="https://blindx.site"><img src="apps/web/public/psst/share.png" alt="BlindX: date someone you can't see. Anonymous chats with strangers. No account. No name." width="100%"></a>

### Blind dates and blind friendships with strangers you can't see.

No account. No name. No photo. Just two people talking.

<a href="https://blindx.site"><img src="https://img.shields.io/badge/Try_it-blindx.site-ffd83b?style=for-the-badge&labelColor=151a45" alt="Try it at blindx.site"></a>
&nbsp;
<a href="https://buymeacoffee.com/sahil_sahu"><img src="https://img.shields.io/badge/Buy_me_a_coffee-%E2%98%95-ff8ab0?style=for-the-badge&labelColor=151a45" alt="Buy me a coffee"></a>

<img src="https://img.shields.io/badge/Node.js-22-3350e6?logo=nodedotjs&logoColor=white" alt="Node.js 22">
<img src="https://img.shields.io/badge/Next.js-16-3350e6?logo=nextdotjs&logoColor=white" alt="Next.js 16">
<img src="https://img.shields.io/badge/Socket.IO-4.8-3350e6?logo=socketdotio&logoColor=white" alt="Socket.IO 4.8">
<img src="https://img.shields.io/badge/MongoDB-Atlas-3350e6?logo=mongodb&logoColor=white" alt="MongoDB Atlas">
<img src="https://img.shields.io/badge/trackers-none-3350e6" alt="No trackers">

</div>

<br>

<img src="docs/images/screens.jpg" alt="Six BlindX screens: picking who to meet, a plane flying across the globe, a chat, a Same or not game, a heart drawn together, and the blindfolds coming off." width="100%">

## 💭 What if you met someone without seeing them?

Dating apps start with a face. BlindX starts with a conversation. You say who you'd like to meet, a little plane
flies across the globe, and you're talking to a stranger. You see their made-up name and their country, and they
see yours. That's all.

If you both like each other, you both press **Match**, and the blindfolds come off.

## ✨ How it works

<table>
<tr>
<td width="33%" valign="top">

### 👋 1. Say who you want to meet
A blind date or a blind friendship. Women, men or non-binary people, near you or anywhere in the world.

</td>
<td width="33%" valign="top">

### ✈️ 2. Fly to a stranger
A plane crosses the globe and lands in the country of the person it found: someone who fits what you asked for, and who wants someone like you.

</td>
<td width="33%" valign="top">

### 💬 3. Talk, play, match
Chat, play a game, throw a rose. If you both press Match, you're friends and can find each other again.

</td>
</tr>
</table>

## 🎈 Things to do together

| | |
|---|---|
| 🎲 **Same or not?** | Pick in secret, both at once. See how alike you think. |
| 🍾 **Truth or dare** | Spin the bottle and see who's up. |
| 🎨 **Draw together** | One board, two pens, live. Save the picture after. |
| ⭐ **Favs** | One tap asks "What's your fav song, film, food…?" |
| 🌹 **Throw things** | Send a rose, a kiss and more flying across their screen. |
| 💡 **Conversation starters** | Never stuck on what to say first. |
| 🎙️ **Voice notes and photos** | Voice notes any time. Photos unlock once you both match. |
| 🤝 **Get social** | Swap Instagram or Snapchat, only if you both want to. |

## 🛡️ Safe by design

- 🙈 **Truly anonymous.** No account, no email, no phone number. A made-up name and your country, nothing more.
- 🗑️ **Chats aren't kept.** They're gone within ten minutes after the chat ends, unless someone reports it.
- 🚩 **One tap to report, one tap to leave.** Reports go to a person who reviews them on a locked admin page.
- 🔒 **Photos, links and contact details are held back** until you both press Match.
- 🚫 **No ads that follow you, no trackers, no analytics.** Nothing is loaded from another company.
- 🔞 **Adults only.** 18 and over.

Read the [rules](https://blindx.site/rules), the [privacy policy](https://blindx.site/privacy) and the [terms](https://blindx.site/terms).

## 🚀 Run it on your computer

You need [Node.js 22](https://nodejs.org) and a free [MongoDB Atlas](https://www.mongodb.com/atlas) database.

```bash
git clone https://github.com/SahilSahu731/Blindx.git && cd Blindx && npm install
```

Create `apps/web/.env.local` with two lines:

```
MONGO_URI=your Atlas connection link
SESSION_SECRET=any random text, 32 characters or more
```

```bash
npm run dev
```

Open **http://localhost:3000**. To chat with yourself, open a second private window and pick the opposite choices.

| Command | What it does |
|---|---|
| `npm run dev` | Runs BlindX at localhost:3000 |
| `npm test` | Runs the tests |
| `npm run verify` | Lint, tests and a production build |
| `npm run psst:key` | Sets the 6 digit key of the admin page (only a hash is saved) |

## ☁️ Put it online

BlindX is **one Node.js server**: Next.js for the pages, Express for the API and Socket.IO for the live chat.
Everyone waiting and every chat lives in its memory, so it runs as a single, always-on process.

- **Render (free):** `render.yaml` sets everything up. New → Blueprint, pick this repo, paste your `MONGO_URI`.
- **Your own server:** `deploy/` has a ready systemd service and a Caddy file for automatic HTTPS.

Add a free [UptimeRobot](https://uptimerobot.com) check on `/_health` every 5 minutes, to keep it awake and to hear if it goes down.

## 🗂️ What's where

```
apps/web/
├── server.mjs              one server for the pages, the API and the chat
├── public/psst/            the app in the browser: chat, globe, games, styles
└── src/
    ├── app/                the front page, rules, privacy, contact, admin
    └── server/psst/        matching, live chat, reports, safety checks
video/                      the demo video: recorder, story, music and voice
deploy/                     files for running it on your own server
docs/DEVELOPMENT.md         how everything works inside
```

## 💛 Keep BlindX free

BlindX is made by one person and has no ads that follow you. If you like it, [buy me a coffee](https://buymeacoffee.com/sahil_sahu),
or [become a sponsor](https://blindx.site/sponsors) and put your logo on the front page.

<div align="center">
<br>
<img src="apps/web/public/psst/logo.svg" alt="" width="72">

**Someone is out there.** [Go find them →](https://blindx.site)

</div>
