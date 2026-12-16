// The contact form. A link can pick the topic: /psst/contact#sponsor
const $ = (id) => document.getElementById(id);
const form = $("note");
const TIPS = {
  safety: "Tell us the day, about what time, the made-up names, and what happened.",
  broken: "Tell us what you pressed, what happened, and which phone or computer you use.",
  sponsor: "Tell us what you make and leave your email, so we can write back.",
  privacy: "If it's about a reported chat, tell us the day and what was said, so we can find it.",
  law: "Tell us who you are, what it's about, and the day it happened. Leave an email so we can answer.",
};
const picked = () => form.elements.topic.value;
const tip = () => { $("tip").textContent = TIPS[picked()] ?? ""; };
const fromLink = () => { const one = [...form.elements.topic].find(({ value }) => value === location.hash.slice(1)); if (one) { one.checked = true; tip(); } };

form.hidden = false; fromLink(); tip();
addEventListener("hashchange", fromLink);
form.addEventListener("change", tip);
form.onsubmit = async (event) => {
  event.preventDefault(); if ($("send").disabled) return;
  const data = { topic: picked(), text: $("words").value, email: $("email").value.trim() };
  $("send").disabled = true; $("send").textContent = "Sending…"; $("wrong").textContent = "";
  let problem = "We can't reach Psst right now. Your message is still here, so try again in a moment.";
  try {
    const options = { credentials: "same-origin", cache: "no-store" };
    const { csrfToken } = await (await fetch("/api/auth/csrf", options)).json();
    const answer = await fetch("/api/psst/contact", { ...options, method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify(data) });
    const said = await answer.json().catch(() => ({}));
    if (answer.ok) problem = ""; else if (said.error && !said.code) problem = said.error;
  } catch { /* offline: the words above say so */ }
  $("send").disabled = false; $("send").textContent = "Send message";
  if (problem) { $("wrong").textContent = problem; return; }
  form.reset(); tip(); form.hidden = true; $("sent").hidden = false;
  $("sentp").textContent = data.email ? `If it needs an answer, it will come to ${data.email}.` : "You didn't leave an email, so we can't write back, but it has reached us.";
  $("sent").querySelector("h2").focus();
};
$("again").onclick = () => { $("sent").hidden = true; form.hidden = false; $("words").focus(); };
