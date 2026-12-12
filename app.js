import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, collection, query, where, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { $, toast, confetti, esc } from "./ui.js";
import * as A from "./auth.js"; import * as P from "./party.js"; import * as G from "./game.js";
import { armTrigger } from "./super-admin.js";
const S = { user: null, prof: null, code: null, party: null, assign: null, ready: [], open: false, rev: null, tags: new Set(), subs: [] };
const app = $("#app"); let seenReady = 0;
armTrigger($("#logo")); $("#out").onclick = () => A.logout();
const err = e => toast(e.message.replace("Firebase: ", ""));
function render() {
  if (!S.user) { app.innerHTML = A.authView(); return; }
  if (!S.prof) { app.innerHTML = A.profileView(); return; }
  if (!S.code) { app.innerHTML = `<section class="hero"><h2>Hello, ${esc(S.prof.name)}!</h2><p>Ho ho host — or join the fun.</p></section>
<div class="card"><h3>Create a Secret Santa Party</h3><input id="pn" placeholder="Party name"><button data-act="create">Create party</button></div>
<div class="card"><h3>Join a Party</h3><input id="jc" maxlength="6" placeholder="6-character code"><button class="gold" data-act="join">Join</button></div>`; return; }
  if (!S.party) { app.innerHTML = "<p>Loading…</p>"; return; }
  app.innerHTML = `<button class="ghost" data-act="leave">← All parties</button>` + P.partyView(S) + (S.party.phase === "lobby" ? "" : G.gameView(S));
}
function watch(code) {
  S.subs.forEach(u => u()); S.code = code; localStorage.setItem("ssCode", code); const b = ["parties", code];
  S.subs = [onSnapshot(doc(db, ...b), async s => { S.party = s.exists() ? s.data() : null; if (S.party?.phase === "revealed") S.rev = await G.loadReveal(code).catch(() => null); render(); }),
    onSnapshot(doc(db, ...b, "assign", S.user.uid), s => { S.assign = s.exists() ? s.data() : null; render(); }),
    onSnapshot(query(collection(db, ...b, "ready"), where("to", "==", S.user.uid)), s => { S.ready = s.docs.map(d => d.data()); if (S.ready.length > seenReady) confetti(); seenReady = S.ready.length; render(); })];
}
const v = id => $(id)?.value.trim();
const acts = {
  signin: () => A.signIn(v("#em"), $("#pw").value), signup: () => A.signUp(v("#em"), $("#pw").value),
  link: async () => { await A.sendLink(v("#em")); toast("Check your inbox for the sign-in link."); },
  saveprofile: async () => { if (!v("#nm")) return toast("Enter your name."); await A.saveProfile(S.user, v("#nm"), [...S.tags]); S.prof = await A.getProfile(S.user.uid); render(); },
  create: async () => { if (!v("#pn")) return toast("Name your party."); watch(await P.createParty(v("#pn"), S.user, S.prof)); },
  join: async () => watch(await P.joinParty(v("#jc"), S.user, S.prof)),
  leave: () => { S.subs.forEach(u => u()); S.code = S.party = S.assign = null; S.ready = []; localStorage.removeItem("ssCode"); render(); },
  savesettings: async () => { await P.saveSettings(S.code, { budget: v("#bud"), multi: $("#mu").checked, game: $("#gg").checked }); toast("Saved."); },
  draw: async () => { await acts.savesettings(); await P.draw(S.code, { ...S.party, multi: $("#mu").checked }); confetti(); },
  flip: () => { S.open = !S.open; if (S.open) confetti(); render(); },
  ready: async () => { if (!v("#loc")) return toast("Add a pickup location first."); await P.markReady(S.code, S.user.uid, S.assign, v("#loc")); confetti(); },
  opengame: () => G.openGame(S.code), reveal: () => G.revealAll(S.code),
  guess: async () => { if (!v("#gp")) return toast("Pick someone."); await G.submitGuess(S.code, S.user.uid, v("#gp")); toast("Guess locked in!"); }
};
document.addEventListener("click", async e => {
  const chip = e.target.closest("[data-chip]"); if (chip) { const t = chip.dataset.chip; S.tags.has(t) ? S.tags.delete(t) : S.tags.add(t); chip.classList.toggle("on"); return; }
  const b = e.target.closest("[data-act]"); if (!b || !acts[b.dataset.act]) return;
  try { await acts[b.dataset.act](); } catch (x) { err(x); }
});
document.addEventListener("keydown", e => { if (e.target.id === "custom" && e.key === "Enter" && e.target.value.trim()) { const t = e.target.value.trim(); S.tags.add(t); $("#chips").insertAdjacentHTML("beforeend", `<span class="chip on" data-chip="${esc(t)}">${esc(t)}</span>`); e.target.value = ""; } });
onAuthStateChanged(auth, async u => {
  S.user = u; $("#out").hidden = !u;
  if (u) { S.prof = await A.getProfile(u.uid); const c = localStorage.getItem("ssCode"); if (S.prof && c) watch(c); } else { S.subs.forEach(f => f()); S.prof = S.code = S.party = null; }
  render();
});
A.finishLink().catch(err); render();
