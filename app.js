import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, collection, query, where, orderBy, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { $, toast, esc } from "./ui.js";
import * as A from "./auth.js"; import * as P from "./party.js"; import * as G from "./game.js";
import { armTrigger } from "./super-admin.js";
const S = { user: null, prof: null, view: "dash", tab: "in", code: null, party: null, assign: null, ready: [], msgs: [], parties: [], open: false, rev: null, edit: false, tags: new Set(), subs: [], dash: null };
const app = $("#app"), menu = $("#menu");
$("#logo").onclick = () => { if (S.user) menu.hidden = !menu.hidden; };
armTrigger($("#logo"), () => !!S.user, () => { menu.hidden = true; });
$("#out").onclick = () => A.logout();
const err = e => toast(String(e.message || e).replace("Firebase: ", ""));
const v = id => $(id)?.value.trim();
function render() {
  const cm = $("#cm"), keep = cm ? [cm.value, document.activeElement === cm] : null;
  if (!S.user) app.innerHTML = A.authView(S.tab, S.tags);
  else if (!S.prof) app.innerHTML = localStorage.ssPending ? "<p>Setting up your profile...</p>" : A.profileView(S.tags);
  else if (S.view === "create") app.innerHTML = P.formView(null);
  else if (S.view === "party" && S.party) {
    app.innerHTML = `<button class="ghost" data-act="home">Back to dashboard</button>` + (S.edit ? P.formView(S.party) : P.partyView(S) + (S.party.phase === "lobby" ? "" : G.gameView(S)) + P.chatView(S));
    const cv = $("#pass"); if (cv) document.fonts.ready.then(() => P.drawTicket(cv, S.code, S.party));
    const ml = $("#msgs"); if (ml) ml.scrollTop = ml.scrollHeight;
    if (keep) { $("#cm").value = keep[0]; if (keep[1]) $("#cm").focus(); }
  } else if (S.view === "party") app.innerHTML = "<p>Loading...</p>";
  else {
    const n = S.parties.length;
    app.innerHTML = `<section class="hero"><h2>Hello, ${esc(S.prof.name)}</h2><p>You are part of ${n} ${n === 1 ? "party" : "parties"}. Tap the Santa logo to join or create one.</p></section>
<div class="grid">${S.parties.map(p => `<div class="card row" data-act="open" data-code="${p.id}"><h3>${esc(p.name)}</h3>${p.hostId === S.user.uid ? '<span class="badge">Host</span>' : ""}<p>${Object.keys(p.members).length} members. Code ${p.id}</p></div>`).join("")}</div>`;
  }
}
function openParty(code) {
  S.subs.forEach(u => u()); S.code = code; S.view = "party"; S.edit = false; S.open = false; S.ready = []; S.msgs = []; S.assign = null; S.rev = null; menu.hidden = true; const b = ["parties", code];
  S.subs = [onSnapshot(doc(db, ...b), async s => { S.party = s.exists() ? s.data() : null; if (S.party?.phase === "revealed") S.rev = await G.loadReveal(code).catch(() => null); render(); }, err),
    onSnapshot(doc(db, ...b, "assign", S.user.uid), s => { S.assign = s.exists() ? s.data() : null; render(); }, () => { }),
    onSnapshot(query(collection(db, ...b, "ready"), where("to", "==", S.user.uid)), s => { S.ready = s.docs.map(d => d.data()); render(); }, () => { }),
    onSnapshot(query(collection(db, ...b, "messages"), orderBy("at")), s => { S.msgs = s.docs.map(d => d.data()); render(); }, () => { })];
  render();
}
const home = () => { S.subs.forEach(u => u()); S.subs = []; S.view = "dash"; S.party = null; S.assign = null; render(); };
const acts = {
  tab: b => { S.tab = b.dataset.tab; render(); },
  signin: () => A.signIn(v("#em"), $("#pw").value),
  signup: () => { if (!v("#nm")) return toast("Enter your name."); return A.signUp(v("#nm"), v("#em"), $("#pw").value, [...S.tags]); },
  link: async () => { await A.sendLink(v("#em"), v("#nm"), [...S.tags]); toast("Check your inbox for the sign-in link."); },
  saveprofile: async () => { if (!v("#nm")) return toast("Enter your name."); await A.saveProfile(S.user, v("#nm"), [...S.tags]); S.prof = await A.getProfile(S.user.uid); render(); },
  newparty: () => { S.view = "create"; menu.hidden = true; render(); }, home,
  createparty: async () => { const s = P.readForm(); if (!s.name) return toast("Party name is required."); openParty(await P.createParty(s, S.user, S.prof)); },
  join: async () => { openParty(await P.joinParty(v("#jc"), S.user, S.prof)); $("#jc").value = ""; },
  open: b => openParty(b.dataset.code), edit: () => { S.edit = true; render(); }, closeedit: () => { S.edit = false; render(); },
  updateparty: async () => { const s = P.readForm(); if (!s.name) return toast("Party name is required."); await P.saveSettings(S.code, s); S.edit = false; toast("Settings saved."); },
  draw: () => P.draw(S.code, S.party), flip: () => { S.open = !S.open; render(); },
  ready: async () => { if (!v("#loc")) return toast("Add a pickup location first."); await P.markReady(S.code, S.user.uid, S.assign, v("#loc"), v("#nt")); },
  opengame: () => G.openGame(S.code), reveal: () => G.revealAll(S.code),
  guess: async () => { if (!v("#gp")) return toast("Pick someone."); await G.submitGuess(S.code, S.user.uid, v("#gp")); toast("Guess locked in."); },
  send: async () => { const t = v("#cm"); if (t) { $("#cm").value = ""; await P.sendMsg(S.code, S.user.uid, S.prof.name, t); } },
  dl: () => $("#pass").toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `secret-santa-${S.code}.png`; a.click(); }),
  share: () => $("#pass").toBlob(async b => { const f = new File([b], `secret-santa-${S.code}.png`, { type: "image/png" }); if (navigator.canShare?.({ files: [f] })) navigator.share({ files: [f], title: S.party.name, text: "Join my Secret Santa party with code " + S.code }).catch(() => { }); else acts.dl(); })
};
document.addEventListener("click", async e => {
  const chip = e.target.closest("[data-chip]"); if (chip) { const t = chip.dataset.chip; S.tags.has(t) ? S.tags.delete(t) : S.tags.add(t); chip.classList.toggle("on"); return; }
  const b = e.target.closest("[data-act]"); if (!b || !acts[b.dataset.act]) return;
  try { await acts[b.dataset.act](b); } catch (x) { err(x); }
});
document.addEventListener("keydown", e => {
  if (e.key !== "Enter") return;
  if (e.target.id === "custom" && e.target.value.trim()) { S.tags.add(e.target.value.trim()); const t = $("#nm")?.value, em = $("#em")?.value; render(); if (t) $("#nm").value = t; if (em) $("#em").value = em; }
  if (e.target.id === "cm") acts.send().catch(err);
});
onAuthStateChanged(auth, async u => {
  S.user = u; $("#out").hidden = !u; S.dash?.(); S.subs.forEach(f => f()); S.subs = []; menu.hidden = true;
  if (u) {
    try { S.prof = await A.getProfile(u.uid); const p = JSON.parse(localStorage.ssPending || "null"); if (!S.prof && p) { await A.saveProfile(u, p.name, p.interests); S.prof = await A.getProfile(u.uid); } localStorage.removeItem("ssPending"); } catch (x) { err(x); }
    S.view = "dash"; S.dash = onSnapshot(query(collection(db, "parties"), where("memberIds", "array-contains", u.uid)), s => { S.parties = s.docs.map(d => ({ id: d.id, ...d.data() })); if (S.view === "dash") render(); }, err);
  } else { S.prof = S.party = null; S.parties = []; }
  render();
});
A.finishLink().catch(err); render();
