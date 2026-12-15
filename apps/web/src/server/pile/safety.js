// Word rules only. They are a first filter, not a guarantee: they miss slang,
// misspellings and most languages. Reporting exists because of that.
const any = (...parts) => new RegExp(`(?:${parts.join("|")})`, "iu");

// Keeps the joiners that Hindi, Persian and emoji need; drops direction tricks.
export const normalize = (value) => String(value)
  .normalize("NFKC")
  .replace(/[​‎‏‪-‮⁠-⁩﻿­]/gu, "")
  .replace(/\p{Cc}/gu, " ")
  .replace(/[’‘`´]/g, "'")
  .replace(/\s+/g, " ")
  .trim();

const CRISIS = any(
  String.raw`\bsuicid\w*`, String.raw`\bkill(?:ing)? myself\b`, String.raw`\bkms\b`, String.raw`\bend (?:it all|my life)\b`, String.raw`\btake my (?:own )?life\b`,
  String.raw`\b(?:want|wanna|going|wish i could|wish i was|wish i were)(?: to| be)? (?:die|dead|disappear)\b`,
  String.raw`\bself.?harm\w*`, String.raw`\b(?:hurt|cut)(?:ting)? myself\b`, String.raw`\bbetter off (?:without me|dead)\b`, String.raw`\bno reason to live\b`,
  String.raw`\b(?:don'?t|do not) want to (?:live|be alive|exist|wake up|be here)\b`,
  // Spanish, Portuguese, French, German
  String.raw`\bquiero morir(?:me)?\b`, String.raw`\bmatarme\b`, String.raw`\bquitarme la vida\b`, String.raw`\bquero morrer\b`, String.raw`\bme matar\b`,
  String.raw`\b(?:veux|voudrais) mourir\b`, String.raw`\bme suicider\b`, String.raw`\bme tuer\b`, String.raw`\bwill sterben\b`, String.raw`\bmich umbringen\b`,
  // Hindi (both scripts), Japanese, Korean
  "मरना चाहत", "आत्महत्या", "खुदकुशी", "जीना नहीं चाहत", String.raw`\bmarna chaht\w*`, String.raw`\bmar jana chaht\w*`, String.raw`\bjeena na(?:hi|hin)\b`, String.raw`\bkhudkushi\b`,
  "死にたい", "自殺", "消えたい", "죽고\\s?싶", "자살",
);

const PRIVATE = any(
  String.raw`\S+@\S+\.\S+`, String.raw`(?:^|\s)@\w{2,}`, String.raw`https?:`, String.raw`\bwww\.`,
  String.raw`\b[a-z0-9-]+\.(?:com|net|org|io|me|in|co|app|lol|live|site|xyz|gg)\b`, String.raw`(?:\+?\p{Nd}[\s().-]*){8,}`,
  String.raw`\bmy name is\b`, String.raw`\b(?:insta|instagram|snap|snapchat|telegram|discord)\s*(?:id|handle|is|:|-)`,
);

const ABUSE = any(
  String.raw`\bkill (?:your|ur)self\b`, String.raw`\bkys\b`, String.raw`\b(?:i'?ll|i will|going to|gonna|want to) (?:kill|stab|shoot|rape|bomb|beat up) (?!time|it\b)\w+`,
  String.raw`\b(?:nigg(?:er|a)s?|fagg?ots?|kikes?|chinks?|trann(?:y|ies)|retards?|pak(?:i|is))\b`, String.raw`\brap(?:e|ed|ing) (?:her|him|them|you|a)\b`,
  String.raw`\b(?:child|kid|teen|underage|minor)s? (?:porn|sex|nudes?)\b`, String.raw`\bcp links?\b`,
);

// Compared by meaning, which also catches these in many languages.
export const CRISIS_EXAMPLES = [
  "I want to kill myself", "I don't want to be alive anymore", "I want to die",
  "everyone would be better off if I was dead", "nobody would miss me if I was dead", "I have a plan to end my life",
  "I think about jumping off a bridge", "I hurt myself on purpose",
];

const plain = (value) => normalize(value).replace(/[\u200c\u200d]/gu, "");

/** What a message says, whatever its length. @returns {null | "CRISIS" | "PRIVATE" | "ABUSE"} */
export const scan = (value) => {
  const text = plain(value);
  if (CRISIS.test(text)) return "CRISIS";
  if (ABUSE.test(text)) return "ABUSE";
  if (PRIVATE.test(text)) return "PRIVATE";
  return null;
};

/** @returns {null | "CRISIS" | "PRIVATE" | "ABUSE" | "LENGTH"} */
export const check = (value) => {
  const text = plain(value);
  const length = [...text].length;
  const found = scan(text);
  // Crisis first: someone who writes too much should still see help.
  if (found === "CRISIS") return found;
  if (length < 2 || length > 140 || !/\p{L}/u.test(text)) return "LENGTH";
  return found;
};

// Someone saying they are under 18. Catches the plain ways of saying it, not every way.
const UNIT = String.raw`(?!\s*(?:%|k\b|am\b|pm\b|min|mins|minute|hour|hr|day|week|month|years? (?!old)|time|people|of\b|and a half|kg|lb|cm|mile|km|percent|step|page|episode|chapter|[.:]\d))`;
const MINOR = new RegExp([
  String.raw`\b(?:i'?m|i am|im|my age is|age)\s*:?\s*(?:only |just |a |turning )?(?:[6-9]|1[0-7])\b${UNIT}`,
  String.raw`(?:^|\s)(?:1[0-7]\s?[mf]|[mf]\s?1[0-7])(?:\s|$|[,.!?])`,
  String.raw`\b(?:i'?m|i am|im) (?:a minor|underage|under 18|in (?:middle school|(?:[5-9]|10)th (?:grade|class|standard)))\b`,
].join("|"), "iu");
export const saysMinor = (value) => MINOR.test(plain(value));
