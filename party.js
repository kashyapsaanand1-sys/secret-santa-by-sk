import { db } from "./firebase-config.js";
import { doc, setDoc, getDoc, updateDoc, collection, addDoc, writeBatch, arrayUnion } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { esc } from "./ui.js";
const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", gen = () => Array.from({ length: 6 }, () => A[Math.random() * A.length | 0]).join("");
export const fmt = p => `${p.cur || ""} ${p.budget || "-"}`.trim();
const rules = p => [p.multi ? "Multiple Santas allowed" : "One Santa each", p.game && "Guessing game", p.swap && "Swap or clue round", p.anon && "Anonymous notes"].filter(Boolean).join(", ");
export const memberObj = pr => ({ name: pr.name, interests: pr.interests || [] });
export async function createParty(s, user, prof) {
  let code; do { code = gen(); } while ((await getDoc(doc(db, "parties", code))).exists());
  await setDoc(doc(db, "parties", code), { ...s, hostId: user.uid, phase: "lobby", created: Date.now(), members: { [user.uid]: memberObj(prof) }, memberIds: [user.uid] }); return code;
}
export async function joinParty(code, user, prof) {
  code = code.trim().toUpperCase(); const r = doc(db, "parties", code), s = await getDoc(r);
  if (!s.exists()) throw new Error("No party with that code.");
  if (s.data().phase !== "lobby" && !s.data().members[user.uid]) throw new Error("That draw already happened.");
  await updateDoc(r, { ["members." + user.uid]: memberObj(prof), memberIds: arrayUnion(user.uid) }); return code;
}
export const saveSettings = (c, v) => updateDoc(doc(db, "parties", c), v);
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
export async function markReady(code, uid, a, location, note) {
  await updateDoc(doc(db, "parties", code, "assign", uid), { location, ready: true });
  await addDoc(collection(db, "parties", code, "ready"), { to: a.to, location, note: note || "", at: Date.now() });
}
export const sendMsg = (c, u, name, text) => addDoc(collection(db, "parties", c, "messages"), { uid: u, name, text, at: Date.now() });
export function formView(p) {
  const v = p || { cur: "INR", budget: "500", game: true, anon: true }, t = (id, l, x) => `<label class="sw"><input type="checkbox" id="f-${id}" ${x ? "checked" : ""}>${l}</label>`;
  return `<div class="card"><h2>${p ? "Party settings" : "Create a party"}</h2><label>Party name (required)<input id="f-name" value="${esc(v.name)}"></label>
<div class="grid"><label>Budget<input id="f-budget" value="${esc(v.budget)}"></label><label>Currency<select id="f-cur">${["INR", "USD", "EUR", "GBP"].map(c => `<option ${c === v.cur ? "selected" : ""}>${c}</option>`).join("")}</select></label></div>
<div class="grid"><label>Gift theme or dress code (optional)<input id="f-theme" value="${esc(v.theme)}" placeholder="Cozy knits, handmade only"></label><label>Exchange date (optional)<input id="f-date" type="date" value="${esc(v.date)}"></label></div>
<label>Cover image URL (optional)<input id="f-img" value="${esc(v.img)}" placeholder="https://... or ./assets/my-photo.png"></label>
<label>Pickup window note (optional)<input id="f-note" value="${esc(v.note)}" placeholder="Lobby, 4 to 6 pm"></label>
${t("multi", "Allow multiple Santas per recipient", v.multi)}${t("game", "Enable the Who Got Whom guessing game", v.game)}${t("swap", "Swap or clue round", v.swap)}${t("anon", "Allow anonymous notes with gifts", v.anon)}
<button data-act="${p ? "updateparty" : "createparty"}">${p ? "Save settings" : "Create party"}</button><button class="ghost" data-act="${p ? "closeedit" : "home"}">Cancel</button></div>`;
}
export function readForm() {
  const g = i => document.querySelector("#f-" + i);
  return { name: g("name").value.trim(), budget: g("budget").value.trim(), cur: g("cur").value, theme: g("theme").value.trim(), date: g("date").value, note: g("note").value.trim(), img: g("img").value.trim(), multi: g("multi").checked, game: g("game").checked, swap: g("swap").checked, anon: g("anon").checked };
}
export function drawTicket(cv, code, p) {
  const c = cv.getContext("2d"), W = cv.width = 1000, H = cv.height = 420, rr = (x, y, w, h, r, f, s) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = f; c.fill(); c.lineWidth = 6; c.strokeStyle = s; c.stroke(); };
  c.clearRect(0, 0, W, H); rr(6, 6, W - 12, H - 12, 36, "#fff6dd", "#16231d"); rr(6, 6, W - 12, 96, [36, 36, 0, 0], "#e0445f", "#16231d");
  [800, 850, 900].forEach(x => { c.fillStyle = "#fff"; c.beginPath(); c.moveTo(x, 20); c.lineTo(x + 24, 80); c.lineTo(x - 24, 80); c.fill(); });
  c.fillStyle = "#fff"; c.font = "700 40px 'Space Grotesk',sans-serif"; c.fillText("NORTH POLE EXPRESS", 40, 70); c.font = "700 22px 'Space Grotesk',sans-serif"; c.textAlign = "right"; c.fillText("BOARDING PASS", 680, 68); c.textAlign = "left";
  const f = (l, v, x, y) => { c.fillStyle = "#587064"; c.font = "700 16px 'Plus Jakarta Sans',sans-serif"; c.fillText(l, x, y); c.fillStyle = "#16231d"; c.font = "700 28px 'Space Grotesk',sans-serif"; c.fillText(String(v).slice(0, 17), x, y + 34); };
  f("PARTY", p.name, 40, 150); f("DEPARTS", p.date || "TBA", 380, 150); f("BUDGET", fmt(p), 40, 245); f("THEME", p.theme || "Open", 380, 245); f("PICKUP", p.note || "See group chat", 40, 340);
  c.fillStyle = "#587064"; c.font = "600 15px 'Plus Jakarta Sans',sans-serif"; c.fillText(rules(p).slice(0, 38), 380, 350);
  c.setLineDash([12, 10]); c.strokeStyle = "#16231d"; c.lineWidth = 3; c.beginPath(); c.moveTo(710, 112); c.lineTo(710, H - 22); c.stroke(); c.setLineDash([]);
  c.fillStyle = "#587064"; c.font = "700 16px 'Plus Jakarta Sans',sans-serif"; c.fillText("PARTY CODE", 745, 150); c.fillStyle = "#e0445f"; c.font = "700 54px 'Space Grotesk',sans-serif"; c.fillText(code, 740, 215);
  let s = 7; for (const ch of code) s = s * 31 + ch.charCodeAt(0); c.fillStyle = "#16231d"; for (let i = 0; i < 30; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; c.fillRect(745 + i * 8, 255, 2 + (s % 4), 95); }
  c.fillStyle = "#0e6b4d"; c.font = "700 14px 'Plus Jakarta Sans',sans-serif"; c.fillText("Secret Santa by Saanand Kashyap", 40, H - 24);
}
export function partyView(S) {
  const p = S.party, host = p.hostId === S.user.uid, a = S.assign, mem = Object.entries(p.members), tg = l => (l || []).map(t => `<span class="tag">${esc(t)}</span>`).join("");
  let h = `<div class="card"><img class="cover" src="${esc(p.img || "./assets/train.svg")}" alt=""><h2>${esc(p.name)} ${host ? '<span class="badge r">Host</span>' : ""}</h2><div class="code">${S.code}</div><p>Budget ${esc(fmt(p))}. ${esc(rules(p))}.</p>
<canvas class="pass" id="pass"></canvas><button class="alt" data-act="dl">Download ticket PNG</button><button class="ghost" data-act="share">Share ticket</button>
${host ? `<button class="ghost" data-act="edit">Edit settings</button>${p.phase === "lobby" ? '<button data-act="draw">Randomize and draw names</button>' : ""}` : ""}</div>
<div class="card"><h3>Members (${mem.length})</h3>${mem.map(([i, m]) => `<div><b>${esc(m.name)}</b> ${i === p.hostId ? '<span class="badge r">Host</span>' : ""}<br>${tg(m.interests)}</div>`).join("<hr>")}</div>`;
  if (a) {
    const r = p.members[a.to] || { name: "?", interests: [] };
    h += `<div class="flip ${S.open ? "open" : ""}" data-act="flip"><div><div class="face front"><small>NORTH POLE EXPRESS</small><b>Your Gift Ticket</b><p>Tap to board and reveal your recipient</p></div>
<div class="face back"><div class="bp"><div><small>Gifting to</small><b>${esc(r.name)}</b></div><div><small>Interests</small>${tg(r.interests) || "No interests listed"}</div><div class="bp2"><span><small>Budget</small>${esc(fmt(p))}</span><span><small>Drop-off</small>${esc(a.location || "Not set yet")}</span></div></div></div></div></div>
<div class="card"><h3>Gift status</h3>${a.ready ? `<p>Marked ready. Drop-off: <b>${esc(a.location)}</b></p>` : `<label>Pickup or drop-off location<input id="loc" placeholder="Under the main tree"></label>${p.anon ? '<label>Anonymous note (optional)<input id="nt"></label>' : ""}<button data-act="ready">Mark Gift Ready</button>`}</div>`;
  }
  h += S.ready.map(r => `<div class="alert">Your Secret Santa has marked your gift READY! Pickup location: ${esc(r.location)}${r.note ? `<br>Note: ${esc(r.note)}` : ""}</div>`).join("");
  return h;
}
export const chatView = S => `<div class="card"><h3>Group chat</h3><div id="msgs">${S.msgs.map(m => `<div class="m ${m.uid === S.user.uid ? "me" : ""}"><small>${esc(m.name)}</small><br>${esc(m.text)}</div>`).join("") || "<small>No messages yet. Say hello.</small>"}</div><input id="cm" placeholder="Write a message" autocomplete="off"><button data-act="send">Send</button></div>`;
