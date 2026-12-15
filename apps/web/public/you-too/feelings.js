// Shared by the page and the server, so both always agree.
// `did` completes "2 …", as in "2 felt angry".
export const FEELINGS = {
  love: { name: "Love", did: "felt love", paper: "#ff9fc0" },
  happy: { name: "Happy", did: "felt happy", paper: "#ffe66b" },
  grateful: { name: "Grateful", did: "felt grateful", paper: "#b5f0c4" },
  proud: { name: "Proud", did: "felt proud", paper: "#ffb26b" },
  hopeful: { name: "Hopeful", did: "felt hopeful", paper: "#a9e3ff" },
  missing: { name: "Missing someone", did: "missed someone", paper: "#ffcdb0" },
  angry: { name: "Angry", did: "felt angry", paper: "#ff9585" },
  sad: { name: "Sad", did: "felt sad", paper: "#a3c0ff" },
  lonely: { name: "Lonely", did: "felt lonely", paper: "#d0bfff" },
  anxious: { name: "Anxious", did: "felt anxious", paper: "#dcee7a" },
  jealous: { name: "Jealous", did: "felt jealous", paper: "#93dda2" },
  guilty: { name: "Guilty", did: "felt guilty", paper: "#e5cfae" },
  tired: { name: "Tired", did: "felt tired", paper: "#cdd2ea" },
  numb: { name: "Numb", did: "felt numb", paper: "#e9e9ec" },
};

// Feelings people hope will last. For these, "it passed" is not good news.
export const LIGHT = ["love", "happy", "grateful", "proud", "hopeful"];

// Strangers can only leave one of these. Nobody can type something cruel under a note.
export const REPLIES = {
  same: "I thought I was the only one.",
  still: "Still me, every day.",
  glad: "I'm glad you said it.",
  brave: "It was brave to write that.",
  here: "Sitting here with you.",
  better: "It got better for me.",
  easy: "Go easy on yourself today.",
  fair: "I'd be angry too.",
  miss: "I miss someone too.",
  smile: "This made me smile.",
  yay: "I'm so happy for you.",
  keep: "Hold on to this one.",
};

const heavy = ["here", "same", "better", "easy", "glad"];
const light = ["smile", "yay", "keep", "same", "glad"];
const OFFERS = {
  happy: light, grateful: light, proud: light, hopeful: light,
  love: ["same", "still", "glad", "brave", "here"],
  missing: ["miss", "here", "glad", "easy", "brave"],
  angry: ["fair", "same", "here", "glad", "better"],
};
// Replies that cannot land badly on this feeling. Unmarked notes could be about anything.
export const repliesFor = (feeling) => OFFERS[feeling] ?? (feeling ? heavy : ["same", "still", "glad", "brave"]);
