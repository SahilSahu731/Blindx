// The forms on the contact and sponsors pages. A link can pick the topic: /contact#safety
const $ = (id) => document.getElementById(id);
const form = $("note"); const send = $("send"); const label = send.textContent;
const TIPS = {
  safety: "Tell us the day, about what time, the made-up names, and what happened.",
  broken: "Tell us what you pressed, what happened, and which phone or computer you use.",
  privacy: "If it's about a reported chat, tell us the day and what was said, so we can find it.",
  law: "Tell us who you are, what it's about, and the day it happened. Leave an email so we can answer.",
};
const { topic } = form.elements;
const tip = () => { if ($("tip")) $("tip").textContent = TIPS[topic.value] ?? ""; };
// Only the contact page has topics to pick from.
const fromLink = () => { const one = topic instanceof RadioNodeList && [...topic].find(({ value }) => value === location.hash.slice(1)); if (one) { one.checked = true; tip(); } };

form.hidden = false; fromLink(); tip();
addEventListener("hashchange", fromLink);
form.addEventListener("change", tip);
form.onsubmit = async (event) => {
  event.preventDefault(); if (send.disabled) return;
  const data = Object.fromEntries([...new FormData(form)].map(([name, value]) => [name, value.trim()]));
  send.disabled = true; send.textContent = "Sending…"; $("wrong").textContent = "";
  let problem = "We can't reach Blindr right now. Your message is still here, so try again in a moment.";
  try {
    const options = { credentials: "same-origin", cache: "no-store" };
    const { csrfToken } = await (await fetch("/api/csrf", options)).json();
    const answer = await fetch("/api/psst/contact", { ...options, method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken }, body: JSON.stringify(data) });
    const said = await answer.json().catch(() => ({}));
    if (answer.ok) problem = ""; else if (said.error) problem = said.error;
  } catch { /* offline: the words above say so */ }
  send.disabled = false; send.textContent = label;
  if (problem) { $("wrong").textContent = problem; return; }
  form.reset(); tip(); form.hidden = true; $("sent").hidden = false;
  $("sentp").textContent = data.email ? `If it needs an answer, it will come to ${data.email}.` : "You didn't leave an email, so we can't write back, but it has reached us.";
  $("sent").querySelector("h2").focus();
};
$("again").onclick = () => { $("sent").hidden = true; form.hidden = false; form.querySelector(".text").focus(); };
