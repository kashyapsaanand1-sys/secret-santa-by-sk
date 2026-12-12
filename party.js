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
<label>Pickup window note (optional)<input id="f-note" value="${esc(v.note)}" placeholder="Lobby, 4 to 6 pm"></label>
${t("multi", "Allow multiple Santas per recipient", v.multi)}${t("game", "Enable the Who Got Whom guessing game", v.game)}${t("swap", "Swap or clue round", v.swap)}${t("anon", "Allow anonymous notes with gifts", v.anon)}
<button data-act="${p ? "updateparty" : "createparty"}">${p ? "Save settings" : "Create party"}</button><button class="ghost" data-act="${p ? "closeedit" : "home"}">Cancel</button></div>`;
}
export function readForm() {
  const g = i => document.querySelector("#f-" + i);
  return { name: g("name").value.trim(), budget: g("budget").value.trim(), cur: g("cur").value, theme: g("theme").value.trim(), date: g("date").value, note: g("note").value.trim(), multi: g("multi").checked, game: g("game").checked, swap: g("swap").checked, anon: g("anon").checked };
}
export function drawTicket(cv, code, p) {
  const c = cv.getContext("2d"), W = cv.width = 960, H = cv.height = 400, rr = (x, y, w, h, r, f) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = f; c.fill(); };
  rr(0, 0, W, H, 40, "#0e4d3a"); rr(14, 14, W - 28, H - 28, 30, "#f7faf8");
  c.setLineDash([10, 10]); c.strokeStyle = "#9db5a8"; c.lineWidth = 3; c.beginPath(); c.moveTo(700, 34); c.lineTo(700, H - 34); c.stroke(); c.setLineDash([]);
  c.fillStyle = "#c8102e"; c.font = "700 44px 'Space Grotesk',sans-serif"; c.fillText(p.name.slice(0, 22), 50, 100);
  c.fillStyle = "#0e4d3a"; c.font = "600 22px 'Plus Jakarta Sans',sans-serif";
  [`Departs: ${p.date || "Date to be announced"}`, `Pickup: ${p.note || "See group chat"}`, `Budget: ${fmt(p)}`, `Theme: ${p.theme || "Open"}`, `Rules: ${rules(p).slice(0, 48)}`].forEach((l, i) => c.fillText(l, 50, 160 + i * 44));
  c.font = "600 20px 'Plus Jakarta Sans',sans-serif"; c.fillText("Party code", 740, 130); c.fillStyle = "#c8102e"; c.font = "700 54px 'Space Grotesk',sans-serif"; c.fillText(code, 730, 200);
  c.fillStyle = "#0e4d3a"; c.font = "600 18px 'Plus Jakarta Sans',sans-serif"; c.fillText("ADMIT ONE SANTA", 740, 330); c.fillText("Secret Santa by Saanand Kashyap", 50, 370);
}
export function partyView(S) {
  const p = S.party, host = p.hostId === S.user.uid, a = S.assign, mem = Object.entries(p.members);
  let h = `<div class="card"><h2>${esc(p.name)} ${host ? '<span class="badge">Host</span>' : ""}</h2><div class="code">${S.code}</div><p>Budget ${esc(fmt(p))}. ${esc(rules(p))}.</p>
<canvas class="pass" id="pass"></canvas><button class="alt" data-act="dl">Download ticket PNG</button><button class="ghost" data-act="share">Share ticket</button>
${host ? `<button class="ghost" data-act="edit">Edit settings</button>${p.phase === "lobby" ? '<button data-act="draw">Randomize and draw names</button>' : ""}` : ""}</div>
<div class="card"><h3>Members (${mem.length})</h3>${mem.map(([i, m]) => `<div><b>${esc(m.name)}</b> ${i === p.hostId ? '<span class="badge">Host</span>' : ""}<br>${(m.interests || []).map(t => `<span class="tag">${esc(t)}</span>`).join("")}</div>`).join("<hr>")}</div>`;
  if (a) {
    const r = p.members[a.to] || { name: "?", interests: [] };
    h += `<div class="flip ${S.open ? "open" : ""}" data-act="flip"><div><div class="face"><b>Your Gift Ticket</b><p>Tap to reveal who you are gifting</p></div><div class="face back"><small>You are Santa for</small><b>${esc(r.name)}</b><div>${(r.interests || []).map(t => `<span class="tag">${esc(t)}</span>`).join("") || "No interests listed"}</div><small>Budget ${esc(fmt(p))}</small></div></div></div>
<div class="card"><h3>Gift status</h3>${a.ready ? `<p>Marked ready. Drop-off: <b>${esc(a.location)}</b></p>` : `<label>Pickup or drop-off location<input id="loc" placeholder="Under the main tree"></label>${p.anon ? '<label>Anonymous note (optional)<input id="nt"></label>' : ""}<button data-act="ready">Mark Gift Ready</button>`}</div>`;
  }
  h += S.ready.map(r => `<div class="alert">Your Secret Santa has marked your gift READY! Pickup location: ${esc(r.location)}${r.note ? `<br>Note: ${esc(r.note)}` : ""}</div>`).join("");
  return h;
}
export const chatView = S => `<div class="card"><h3>Group chat</h3><div id="msgs">${S.msgs.map(m => `<div class="m ${m.uid === S.user.uid ? "me" : ""}"><small>${esc(m.name)}</small><br>${esc(m.text)}</div>`).join("") || "<small>No messages yet. Say hello.</small>"}</div><input id="cm" placeholder="Write a message" autocomplete="off"><button data-act="send">Send</button></div>`;
