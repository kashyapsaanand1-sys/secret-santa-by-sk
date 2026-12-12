import { app, auth, db, firebaseConfig } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signOut, reauthenticateWithCredential, EmailAuthProvider } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc, getDocs, collection, updateDoc, setDoc, addDoc, arrayUnion } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { $, esc } from "./ui.js";
import { makePairs, memberObj } from "./party.js";
import { PRESETS } from "./auth.js";
export const ELVES_CODE = "ELVES2026"; // change this value; see README
let hits = []; const M = () => $("#modal"), close = () => { M().hidden = true; M().innerHTML = ""; };
export function armTrigger(isIn, onHit) {
  document.addEventListener("click", e => { if (!e.target.closest(".pword") || !isIn()) return; const n = Date.now(); hits = hits.filter(t => n - t < 5000); hits.push(n); if (hits.length >= 7) { hits = []; onHit(); gate(); } });
}
function gate() {
  M().hidden = false; M().onclick = e => { if (e.target === M()) close(); };
  M().innerHTML = `<div class="card"><button class="xbtn" id="gx">Close</button><h3>Verify</h3><input id="ec" placeholder="Santa Elves Code" autocomplete="off"><input id="ep" type="password" placeholder="Password" autocomplete="current-password"><button id="go">Continue</button></div>`;
  $("#gx").onclick = close;
  $("#go").onclick = async () => {
    try {
      if ($("#ec").value.trim() !== ELVES_CODE) throw 0; const u = auth.currentUser;
      await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, $("#ep").value.trim()));
      if (String((await getDoc(doc(db, "users", u.uid))).data()?.role || "").trim() !== "super_admin") throw 0; panel();
    } catch { close(); }
  };
}
async function panel() {
  const [ps, us] = await Promise.all([getDocs(collection(db, "parties")), getDocs(collection(db, "users"))]);
  M().innerHTML = `<div class="card"><button class="xbtn" id="x">Close</button><h3>Control panel</h3><select id="ps"><option value="">Select a party (${ps.size})</option>${ps.docs.map(d => `<option value="${d.id}">${esc(d.data().name)} (${d.id})</option>`).join("")}</select><div id="pd"></div><hr>
<h4>Test tools</h4><label>Dummy accounts to create<input id="dn" type="number" min="1" max="8" value="3"></label><button id="dc">Create dummy accounts</button><div id="dout"></div>
<h4>Users</h4><div id="ul">${us.docs.map(d => `<label class="sw"><input type="checkbox" value="${d.id}">${esc(d.data().name)} (${esc(d.data().email)})</label>`).join("")}</div>
<input id="tn" placeholder="Test party name"><button id="tp">Create party with selected users</button><button class="alt" id="ta">Add selected to chosen party</button></div>`;
  const users = Object.fromEntries(us.docs.map(d => [d.id, d.data()])), sel = () => [...document.querySelectorAll("#ul input:checked")].map(i => i.value);
  $("#x").onclick = close; $("#ps").onchange = e => e.target.value && detail(e.target.value);
  $("#dc").onclick = async () => {
    const sec = getAuth(initializeApp(firebaseConfig, "sec" + Date.now())), N = ["Aarav", "Mia", "Kabir", "Zoya", "Noah", "Isha", "Leo", "Anya"], out = [];
    for (let i = 0; i < +$("#dn").value; i++) {
      const n = N[Math.random() * N.length | 0], r = Math.random().toString(36).slice(2, 7), email = `dummy.${n.toLowerCase()}.${r}@example.test`, pw = "Dummy#" + r;
      const c = await createUserWithEmailAndPassword(sec, email, pw), ints = [...PRESETS].sort(() => Math.random() - .5).slice(0, 2);
      await setDoc(doc(db, "users", c.user.uid), { name: n, email, interests: ints, role: "user", dummy: true }); out.push(`${email} / ${pw}`);
    }
    await signOut(sec); $("#dout").innerHTML = "<small>" + out.map(esc).join("<br>") + "</small><br><small>Close and reopen the panel to select them.</small>";
  };
  $("#tp").onclick = async () => {
    const ids = [...new Set([auth.currentUser.uid, ...sel()])], code = Math.random().toString(36).slice(2, 8).toUpperCase();
    await setDoc(doc(db, "parties", code), { name: $("#tn").value || "Test party", budget: "500", cur: "INR", multi: false, game: true, swap: false, anon: true, hostId: auth.currentUser.uid, phase: "lobby", created: Date.now(), memberIds: ids, members: Object.fromEntries(ids.map(i => [i, memberObj(users[i] || { name: "Admin" })])) });
    panel();
  };
  $("#ta").onclick = async () => { const c = $("#ps").value; if (!c) return; for (const i of sel()) await updateDoc(doc(db, "parties", c), { ["members." + i]: memberObj(users[i]), memberIds: arrayUnion(i) }); detail(c); };
}
async function detail(c) {
  const p = (await getDoc(doc(db, "parties", c))).data(), a = await getDocs(collection(db, "parties", c, "assign")), asg = Object.fromEntries(a.docs.map(d => [d.id, d.data()])), mem = Object.entries(p.members);
  const opt = s => mem.map(([i, m]) => `<option value="${i}" ${i === s ? "selected" : ""}>${esc(m.name)}</option>`).join("");
  $("#pd").innerHTML = `<h4>Settings</h4><input id="sn" value="${esc(p.name)}"><input id="sb" value="${esc(p.budget)}"><label class="sw"><input type="checkbox" id="sm" ${p.multi ? "checked" : ""}>Multiple Santas</label><label class="sw"><input type="checkbox" id="sg" ${p.game ? "checked" : ""}>Guessing game</label>
<select id="sp">${["lobby", "drawn", "game", "revealed"].map(x => `<option ${x === p.phase ? "selected" : ""}>${x}</option>`).join("")}</select><button id="ss">Save settings</button>
<h4>Pairings and gift status</h4><div class="scroll"><table><tr><th>Santa</th><th>Interests</th><th>Gifts to</th><th>Ready</th><th>Location</th></tr>${mem.map(([i, m]) => `<tr data-s="${i}"><td>${esc(m.name)}</td><td>${(m.interests || []).map(esc).join(", ")}</td><td><select class="to"><option value="">None</option>${opt(asg[i]?.to)}</select></td><td><input type="checkbox" class="rd" style="width:auto" ${asg[i]?.ready ? "checked" : ""}></td><td><input class="lc" value="${esc(asg[i]?.location)}"></td></tr>`).join("")}</table></div>
<button id="sa">Save pairings</button><button class="alt" id="sd">Random draw</button>`;
  $("#ss").onclick = () => updateDoc(doc(db, "parties", c), { name: $("#sn").value, budget: $("#sb").value, multi: $("#sm").checked, game: $("#sg").checked, phase: $("#sp").value });
  $("#sd").onclick = async () => { const pr = makePairs(Object.keys(p.members), p.multi); for (const [s, to] of Object.entries(pr)) await setDoc(doc(db, "parties", c, "assign", s), { to, location: "", ready: false }); await updateDoc(doc(db, "parties", c), { phase: "drawn" }); detail(c); };
  $("#sa").onclick = async () => {
    for (const r of document.querySelectorAll("tr[data-s]")) {
      const s = r.dataset.s, to = r.querySelector(".to").value, ready = r.querySelector(".rd").checked, location = r.querySelector(".lc").value; if (!to) continue;
      await setDoc(doc(db, "parties", c, "assign", s), { to, ready, location });
      if (ready && !asg[s]?.ready) await addDoc(collection(db, "parties", c, "ready"), { to, location, note: "", at: Date.now() });
    } detail(c);
  };
}
