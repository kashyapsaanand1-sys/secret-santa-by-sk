import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc, collection, query, where, orderBy, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { $, toast, esc } from "./ui.js";
import * as A from "./auth.js"; import * as P from "./party.js"; import * as G from "./game.js";
import { armTrigger } from "./super-admin.js";
const S = { user: null, prof: null, view: "dash", tab: "in", code: null, party: null, assign: null, ready: [], msgs: [], parties: [], stat: {}, open: false, rev: null, edit: false, tags: new Set(), subs: [], dash: null };
const app = $("#app");
const goMenu = () => S.user && acts.menu(); $("#logo").onclick = goMenu; $("#menuBtn").onclick = goMenu;
armTrigger(() => !!S.user, () => { });
const PH = "data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 32 16%27%3E%3Crect width=%2732%27 height=%2716%27 fill=%27%23dff1e6%27/%3E%3Cpath d=%27M16 2 21 10H11zM16 6 23 14H9z%27 fill=%27%232c8c68%27/%3E%3C/svg%3E";
document.addEventListener("error", e => { const i = e.target; if (i.tagName === "IMG" && !i.dataset.f) { i.dataset.f = 1; i.src = PH; } }, true);
const th = $("#theme"), setTheme = t => { document.documentElement.dataset.theme = t; localStorage.setItem("ssTheme", t); th.textContent = t === "dark" ? "Light mode" : "Dark mode"; };
setTheme(localStorage.getItem("ssTheme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
th.onclick = () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
const PHASE = { lobby: "Lobby open", drawn: "Names drawn", game: "Guessing game", revealed: "Revealed" };
$("#out").onclick = () => A.logout();
const err = e => toast(String(e.message || e).replace("Firebase: ", ""));
const v = id => $(id)?.value.trim();
function render() {
  const cm = $("#cm"), keep = cm ? [cm.value, document.activeElement === cm] : null;
  if (!S.user) app.innerHTML = A.authView(S.tab, S.tags);
  else if (!S.prof) app.innerHTML = localStorage.ssPending ? "<p>Setting up your profile...</p>" : A.profileView(S.tags);
  else if (S.view === "menu") app.innerHTML = `<button class="ghost" data-act="home">Back to dashboard</button><section class="hero"><div><h2>What next?</h2><p>Join a party with a code, or start your own.</p></div><img class="art" src="./assets/train.svg" alt=""></section>
<div class="grid"><div class="card"><h3>Join Party</h3><input id="jc" maxlength="6" placeholder="6-character code"><button class="alt" data-act="join">Join Party</button></div><div class="card"><h3>Create Party</h3><p>Set the budget, rules and get a party ticket.</p><button data-act="newparty">Create Party</button></div></div>`;
  else if (S.view === "create") app.innerHTML = P.formView(null);
  else if (S.view === "party" && S.party) {
    app.innerHTML = `<button class="ghost" data-act="home">Back to dashboard</button>` + (S.edit ? P.formView(S.party) : P.partyView(S) + (S.party.phase === "lobby" ? "" : G.gameView(S)) + P.chatView(S));
    const cv = $("#pass"); if (cv) document.fonts.ready.then(() => P.drawTicket(cv, S.code, S.party));
    const ml = $("#msgs"); if (ml) ml.scrollTop = ml.scrollHeight;
    if (keep) { $("#cm").value = keep[0]; if (keep[1]) $("#cm").focus(); }
  } else if (S.view === "party") app.innerHTML = "<p>Loading...</p>";
  else {
    const n = S.parties.length, hosting = S.parties.filter(p => p.hostId === S.user.uid).length, rdy = S.parties.filter(p => S.stat[p.id]?.ready).length, w = n === 1 ? "party" : "parties";
    const st = p => { const a = S.stat[p.id]; return !a ? "Waiting for the draw" : a.ready ? "Your gift is marked ready" : "Gift still to prepare"; };
    app.innerHTML = `<section class="hero"><div><h2>Hello, ${esc(S.prof.name)}</h2><p>You are in <b>${n}</b> <span class="pword">${w}</span>. Pick one below or start a new one.</p></div><img class="art" src="./assets/train.svg" alt=""></section>
<div class="stats"><div class="stat"><b>${n}</b>${w}</div><div class="stat"><b>${hosting}</b>hosting</div><div class="stat"><b>${rdy}</b>gifts ready</div></div>
<div class="card"><h3>Join or start a party</h3><div class="qrow"><input id="jc2" maxlength="6" placeholder="Party code"><button data-act="join">Join Party</button><button class="alt" data-act="newparty">Create Party</button></div></div>
<h3>Your <span class="pword">${w}</span></h3>${n ? "" : "<p>No parties yet. Join with a code or create your own.</p>"}
<div class="grid">${S.parties.map(p => `<div class="card pcard" data-act="open" data-code="${p.id}"><img src="${esc(p.img || "./assets/train.svg")}" alt=""><div><h3>${esc(p.name)}</h3>${p.hostId === S.user.uid ? '<span class="badge r">Host</span>' : ""}<span class="badge">${PHASE[p.phase] || p.phase}</span><p>${Object.keys(p.members).length} members. Code ${p.id}<br><b>${st(p)}</b></p><button class="alt">Open party</button></div></div>`).join("")}</div>`;
  }
}
function openParty(code) {
  S.subs.forEach(u => u()); S.code = code; S.view = "party"; S.edit = false; S.open = false; S.ready = []; S.msgs = []; S.assign = null; S.rev = null; const b = ["parties", code];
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
  newparty: () => { S.view = "create"; render(); }, home,
  menu: () => { S.subs.forEach(u => u()); S.subs = []; S.party = S.assign = null; S.view = "menu"; render(); },
  createparty: async () => { const s = P.readForm(); if (!s.name) return toast("Party name is required."); openParty(await P.createParty(s, S.user, S.prof)); },
  join: async () => { openParty(await P.joinParty(v("#jc2") || v("#jc"), S.user, S.prof)); },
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
  S.user = u; $("#out").hidden = !u; S.dash?.(); S.subs.forEach(f => f()); S.subs = []; $("#menuBtn").hidden = !u;
  if (u) {
    try { S.prof = await A.getProfile(u.uid); const p = JSON.parse(localStorage.ssPending || "null"); if (!S.prof && p) { await A.saveProfile(u, p.name, p.interests); S.prof = await A.getProfile(u.uid); } localStorage.removeItem("ssPending"); } catch (x) { err(x); }
    S.view = "dash"; S.dash = onSnapshot(query(collection(db, "parties"), where("memberIds", "array-contains", u.uid)), s => { S.parties = s.docs.map(d => ({ id: d.id, ...d.data() })); if (S.view === "dash") render(); Promise.all(S.parties.map(p => getDoc(doc(db, "parties", p.id, "assign", u.uid)).then(x => { S.stat[p.id] = x.exists() ? x.data() : null; }).catch(() => { }))).then(() => S.view === "dash" && render()); }, err);
  } else { S.prof = S.party = null; S.parties = []; }
  render();
});
A.finishLink().catch(err); render();
