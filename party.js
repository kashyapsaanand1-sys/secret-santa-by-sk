import { db } from "./firebase-config.js";
import { doc, setDoc, getDoc, updateDoc, collection, getDocs, addDoc, writeBatch } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { esc } from "./ui.js";
const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const gen = () => Array.from({ length: 6 }, () => A[Math.random() * A.length | 0]).join("");
export async function createParty(name, user, prof) {
  let code; do { code = gen(); } while ((await getDoc(doc(db, "parties", code))).exists());
  await setDoc(doc(db, "parties", code), { name, hostId: user.uid, budget: "₹500", multi: false, game: true, phase: "lobby", created: Date.now(), members: { [user.uid]: { name: prof.name, interests: prof.interests } } });
  return code;
}
export async function joinParty(code, user, prof) {
  code = code.trim().toUpperCase(); const r = doc(db, "parties", code), s = await getDoc(r);
  if (!s.exists()) throw new Error("No party with that code.");
  if (s.data().phase !== "lobby" && !s.data().members[user.uid]) throw new Error("That draw already happened.");
  await updateDoc(r, { ["members." + user.uid]: { name: prof.name, interests: prof.interests } }); return code;
}
export const saveSettings = (code, v) => updateDoc(doc(db, "parties", code), v);
export function makePairs(ids, multi) {
  if (ids.length < 2) throw new Error("Need at least 2 members.");
  if (multi) return Object.fromEntries(ids.map(i => { const o = ids.filter(x => x !== i); return [i, o[Math.random() * o.length | 0]]; }));
  for (;;) { const t = [...ids].sort(() => Math.random() - .5); if (t.every((x, k) => x !== ids[k])) return Object.fromEntries(ids.map((i, k) => [i, t[k]])); }
}
export async function draw(code, p) {
  const pairs = makePairs(Object.keys(p.members), p.multi), b = writeBatch(db);
  for (const [s, to] of Object.entries(pairs)) b.set(doc(db, "parties", code, "assign", s), { to, location: "", ready: false });
  b.update(doc(db, "parties", code), { phase: "drawn" }); await b.commit();
}
export async function markReady(code, uid, a, location) {
  await updateDoc(doc(db, "parties", code, "assign", uid), { location, ready: true });
  await addDoc(collection(db, "parties", code, "ready"), { to: a.to, location, at: Date.now() });
}
export function partyView(S) {
  const p = S.party, host = p.hostId === S.user.uid, n = Object.keys(p.members).length, a = S.assign;
  let h = `<div class="card"><h2>${esc(p.name)}</h2>Party code <div class="code">${S.code}</div>Budget: <b>${esc(p.budget)}</b> · ${n} member${n > 1 ? "s" : ""} · ${p.multi ? "Multiple Santas allowed" : "One Santa each"}
<div>${Object.values(p.members).map(m => `<span class="tag">${esc(m.name)}</span>`).join("")}</div></div>`;
  if (host && p.phase === "lobby") h += `<div class="card"><h3>Host controls</h3><label>Budget<input id="bud" value="${esc(p.budget)}"></label>
<label><input type="checkbox" id="mu" ${p.multi ? "checked" : ""} style="width:auto"> Allow multiple Santas per recipient</label>
<label><input type="checkbox" id="gg" ${p.game ? "checked" : ""} style="width:auto"> Enable "Who Got Whom" guessing game</label>
<button data-act="savesettings">Save settings</button><button class="gold" data-act="draw">Randomize &amp; draw names</button></div>`;
  if (a) {
    const r = p.members[a.to] || { name: "?", interests: [] };
    h += `<div class="flip ${S.open ? "open" : ""}" data-act="flip"><div><div class="face"><b>🎁 Your Secret Santa Ticket</b><p>Tap to reveal who you're gifting</p></div>
<div class="face back"><small>You are Santa for</small><b>${esc(r.name)}</b><div>${(r.interests || []).map(t => `<span class="tag">${esc(t)}</span>`).join("") || "No interests listed"}</div><small>Budget ${esc(p.budget)}</small></div></div></div>
<div class="card"><h3>Gift status</h3>${a.ready ? `<p>✅ Marked ready. Drop-off: <b>${esc(a.location)}</b></p>` : `<label>Pickup / drop-off location<input id="loc" placeholder="Under the main tree"></label><button class="gold" data-act="ready">Mark Gift Ready</button>`}</div>`;
  }
  h += S.ready.map(r => `<div class="alert">🎅 Your Secret Santa has marked your gift READY! Pickup location: ${esc(r.location)}</div>`).join("");
  if (p.phase === "lobby" && !host) h += `<p>Waiting for the host to draw names…</p>`;
  return h;
}
