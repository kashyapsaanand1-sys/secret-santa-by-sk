import { auth, db } from "./firebase-config.js";
import { signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc, getDocs, collection, updateDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { $, esc } from "./ui.js";
let hits = [];
const M = () => $("#modal"), close = () => { M().hidden = true; M().innerHTML = ""; };
export function armTrigger(el) {
  el.addEventListener("click", () => { const n = Date.now(); hits = hits.filter(t => n - t < 5000); hits.push(n); if (hits.length >= 9) { hits = []; login(); } });
}
function login() {
  M().hidden = false;
  M().innerHTML = `<div class="card"><h3>Sign in</h3><input id="ae" type="email" placeholder="Email"><input id="ap" type="password" placeholder="Password"><button id="ago">Continue</button></div>`;
  M().onclick = e => { if (e.target === M()) close(); };
  $("#ago").onclick = async () => {
    try {
      const c = await signInWithEmailAndPassword(auth, $("#ae").value, $("#ap").value);
      const s = await getDoc(doc(db, "users", c.user.uid));
      if (s.data()?.role !== "super_admin") { await signOut(auth); return close(); }
      panel();
    } catch { close(); }
  };
}
async function panel() {
  const ps = await getDocs(collection(db, "parties"));
  M().innerHTML = `<div class="card"><button style="float:right" id="x">Close</button><h3>All parties (${ps.size})</h3><select id="ps"><option value="">Select a party…</option>${ps.docs.map(d => `<option value="${d.id}">${esc(d.data().name)} (${d.id})</option>`).join("")}</select><div id="pd"></div></div>`;
  $("#x").onclick = close; $("#ps").onchange = e => e.target.value && detail(e.target.value);
}
async function detail(c) {
  const p = (await getDoc(doc(db, "parties", c))).data(), a = await getDocs(collection(db, "parties", c, "assign"));
  const mem = Object.entries(p.members), opt = sel => mem.map(([i, m]) => `<option value="${i}" ${i === sel ? "selected" : ""}>${esc(m.name)}</option>`).join("");
  const asg = Object.fromEntries(a.docs.map(d => [d.id, d.data()]));
  $("#pd").innerHTML = `<h4>Settings</h4><input id="sb" value="${esc(p.budget)}"><label><input type="checkbox" id="sm" ${p.multi ? "checked" : ""} style="width:auto"> Multiple Santas</label><label><input type="checkbox" id="sg" ${p.game ? "checked" : ""} style="width:auto"> Guessing game</label>
<select id="sp">${["lobby", "drawn", "game", "revealed"].map(x => `<option ${x === p.phase ? "selected" : ""}>${x}</option>`).join("")}</select><button id="ss">Save settings</button>
<h4>Members &amp; pairings</h4><table><tr><th>Santa</th><th>Interests</th><th>Gifts to</th><th>Status</th></tr>${mem.map(([i, m]) => `<tr><td>${esc(m.name)}</td><td>${(m.interests || []).map(esc).join(", ")}</td>
<td><select data-s="${i}"><option value="">—</option>${opt(asg[i]?.to)}</select></td><td>${asg[i]?.ready ? "Ready @ " + esc(asg[i].location) : "Pending"}</td></tr>`).join("")}</table><button id="sa">Save pairings</button>`;
  $("#ss").onclick = () => updateDoc(doc(db, "parties", c), { budget: $("#sb").value, multi: $("#sm").checked, game: $("#sg").checked, phase: $("#sp").value });
  $("#sa").onclick = async () => { for (const s of document.querySelectorAll("[data-s]")) if (s.value && asg[s.dataset.s]?.to !== s.value) await setDoc(doc(db, "parties", c, "assign", s.dataset.s), { ...(asg[s.dataset.s] || { location: "", ready: false }), to: s.value }); detail(c); };
}
