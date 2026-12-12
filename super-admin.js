import { app, auth, db, firebaseConfig } from "./firebase-config.js";
import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signOut, reauthenticateWithCredential, EmailAuthProvider } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc, getDocs, collection, updateDoc, setDoc, addDoc, arrayUnion } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { $, esc, toast } from "./ui.js";
import { makePairs, memberObj } from "./party.js";
import { PRESETS } from "./auth.js";

export const ELVES_CODE = "ELVES2026"; // change this value; see README

let hits = [];
const M = () => $("#modal");
const close = () => {
  M().hidden = true;
  M().innerHTML = "";
};

export function armTrigger(isIn, onHit) {
  document.addEventListener("click", e => {
    if (!e.target.closest(".pword") || !isIn()) return;
    const n = Date.now();
    hits = hits.filter(t => n - t < 5000);
    hits.push(n);
    if (hits.length >= 7) {
      hits = [];
      onHit();
      gate();
    }
  });
}

function gate() {
  const u = auth.currentUser;
  if (!u) return;
  M().hidden = false;
  M().onclick = e => { if (e.target === M()) close(); };
  M().innerHTML = `
    <div class="card">
      <button class="xbtn" id="gx" type="button">Close</button>
      <h3>Verify</h3>
      <p><small>Signed in as <b>${esc(u.email || "")}</b></small></p>
      <label>Santa Elves Code
        <input id="ec" type="text" name="elves_passcode" placeholder="Santa Elves Code" autocomplete="one-time-code">
      </label>
      <label>Password
        <input id="ep" type="password" name="super_admin_pass" placeholder="Password" autocomplete="new-password">
      </label>
      <button id="go" type="button">Continue</button>
      <div id="gerr" class="err" role="alert"></div>
    </div>`;

  const setErr = msg => {
    const el = $("#gerr");
    if (el) el.textContent = msg;
    toast(msg);
  };

  $("#gx").onclick = close;
  $("#go").onclick = async () => {
    const code = $("#ec").value.trim();
    const pw = $("#ep").value;
    if (code !== ELVES_CODE) {
      setErr("Incorrect Santa Elves Code.");
      return;
    }
    try {
      const snap = await getDoc(doc(db, "users", u.uid));
      const role = String(snap.data()?.role || "").trim();
      if (!snap.exists() || role !== "super_admin") {
        setErr("Account does not have super_admin role.");
        return;
      }
      const usesPassword = u.providerData?.some(p => p.providerId === "password");
      if (usesPassword) {
        if (!pw) {
          setErr("Enter your account password.");
          return;
        }
        await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, pw));
      }
      await panel();
    } catch (e) {
      setErr(String(e?.message || "Verification failed.").replace("Firebase: ", ""));
    }
  };
}

async function panel() {
  try {
    const [ps, us] = await Promise.all([
      getDocs(collection(db, "parties")),
      getDocs(collection(db, "users"))
    ]);

    M().innerHTML = `
      <div class="card">
        <button class="xbtn" id="x" type="button">Close</button>
        <h3>Control panel</h3>
        <select id="ps">
          <option value="">Select a party (${ps.size})</option>
          ${ps.docs.map(d => `<option value="${d.id}">${esc(d.data().name)} (${d.id})</option>`).join("")}
        </select>
        <div id="pd"></div>
        <hr>
        <h4>Test tools</h4>
        <label>Dummy accounts to create
          <input id="dn" type="number" min="1" max="8" value="3">
        </label>
        <button id="dc" type="button">Create dummy accounts</button>
        <div id="dout"></div>
        <h4>Users</h4>
        <div id="ul">
          ${us.docs.map(d => `<label class="sw"><input type="checkbox" value="${d.id}">${esc(d.data().name)} (${esc(d.data().email)})</label>`).join("")}
        </div>
        <input id="tn" placeholder="Test party name">
        <button id="tp" type="button">Create party with selected users</button>
        <button class="alt" id="ta" type="button">Add selected to chosen party</button>
      </div>`;

    const users = Object.fromEntries(us.docs.map(d => [d.id, d.data()]));
    const sel = () => [...document.querySelectorAll("#ul input:checked")].map(i => i.value);

    $("#x").onclick = close;
    $("#ps").onchange = e => e.target.value && detail(e.target.value);

    $("#dc").onclick = async () => {
      const count = Math.min(8, Math.max(1, +$("#dn").value || 3));
      const secApp = initializeApp(firebaseConfig, "sec" + Date.now());
      const secAuth = getAuth(secApp);
      const N = ["Aarav", "Mia", "Kabir", "Zoya", "Noah", "Isha", "Leo", "Anya"];
      const out = [];
      try {
        for (let i = 0; i < count; i++) {
          const n = N[Math.random() * N.length | 0];
          const r = Math.random().toString(36).slice(2, 7);
          const email = `dummy.${n.toLowerCase()}.${r}@example.test`;
          const pw = "Dummy#" + r;
          const c = await createUserWithEmailAndPassword(secAuth, email, pw);
          const ints = [...PRESETS].sort(() => Math.random() - 0.5).slice(0, 2);
          await setDoc(doc(db, "users", c.user.uid), {
            name: n,
            email,
            interests: ints,
            role: "user",
            dummy: true
          });
          out.push(`${email} / ${pw}`);
        }
        await signOut(secAuth);
        toast(`Created ${count} dummy accounts.`);
        await panel();
        $("#dout").innerHTML = "<small>" + out.map(esc).join("<br>") + "</small><br><small>Dummy accounts added to user list.</small>";
      } catch (e) {
        toast(String(e?.message || e).replace("Firebase: ", ""));
      } finally {
        await deleteApp(secApp).catch(() => {});
      }
    };

    $("#tp").onclick = async () => {
      try {
        const ids = [...new Set([auth.currentUser.uid, ...sel()])];
        const code = Math.random().toString(36).slice(2, 8).toUpperCase();
        await setDoc(doc(db, "parties", code), {
          name: $("#tn").value.trim() || "Test party",
          budget: "500",
          cur: "INR",
          multi: false,
          game: true,
          swap: false,
          anon: true,
          hostId: auth.currentUser.uid,
          phase: "lobby",
          created: Date.now(),
          memberIds: ids,
          members: Object.fromEntries(ids.map(i => [i, memberObj(users[i] || { name: "Admin" })]))
        });
        toast(`Created party ${code}`);
        await panel();
        $("#ps").value = code;
        await detail(code);
      } catch (e) {
        toast(String(e?.message || e).replace("Firebase: ", ""));
      }
    };

    $("#ta").onclick = async () => {
      const c = $("#ps").value;
      if (!c) return toast("Select a party first.");
      try {
        for (const i of sel()) {
          await updateDoc(doc(db, "parties", c), {
            ["members." + i]: memberObj(users[i]),
            memberIds: arrayUnion(i)
          });
        }
        toast("Added selected users.");
        await detail(c);
      } catch (e) {
        toast(String(e?.message || e).replace("Firebase: ", ""));
      }
    };
  } catch (e) {
    toast(String(e?.message || e).replace("Firebase: ", ""));
  }
}

async function detail(c) {
  try {
    const [pSnap, aSnap] = await Promise.all([
      getDoc(doc(db, "parties", c)),
      getDocs(collection(db, "parties", c, "assign"))
    ]);
    if (!pSnap.exists()) return;
    const p = pSnap.data();
    const asg = Object.fromEntries(aSnap.docs.map(d => [d.id, d.data()]));
    const mem = Object.entries(p.members || {});
    const opt = s => mem.map(([i, m]) => `<option value="${i}" ${i === s ? "selected" : ""}>${esc(m.name)}</option>`).join("");

    $("#pd").innerHTML = `
      <h4>Settings</h4>
      <input id="sn" value="${esc(p.name)}">
      <input id="sb" value="${esc(p.budget)}">
      <label class="sw"><input type="checkbox" id="sm" ${p.multi ? "checked" : ""}>Multiple Santas</label>
      <label class="sw"><input type="checkbox" id="sg" ${p.game ? "checked" : ""}>Guessing game</label>
      <select id="sp">${["lobby", "drawn", "game", "revealed"].map(x => `<option ${x === p.phase ? "selected" : ""}>${x}</option>`).join("")}</select>
      <button id="ss" type="button">Save settings</button>
      <h4>Pairings and gift status</h4>
      <div class="scroll">
        <table>
          <tr><th>Santa</th><th>Interests</th><th>Gifts to</th><th>Ready</th><th>Location</th></tr>
          ${mem.map(([i, m]) => `<tr data-s="${i}"><td>${esc(m.name)}</td><td>${(m.interests || []).map(esc).join(", ")}</td><td><select class="to"><option value="">None</option>${opt(asg[i]?.to)}</select></td><td><input type="checkbox" class="rd" style="width:auto" ${asg[i]?.ready ? "checked" : ""}></td><td><input class="lc" value="${esc(asg[i]?.location)}"></td></tr>`).join("")}
        </table>
      </div>
      <button id="sa" type="button">Save pairings</button>
      <button class="alt" id="sd" type="button">Random draw</button>`;

    $("#ss").onclick = async () => {
      await updateDoc(doc(db, "parties", c), {
        name: $("#sn").value.trim(),
        budget: $("#sb").value.trim(),
        multi: $("#sm").checked,
        game: $("#sg").checked,
        phase: $("#sp").value
      });
      toast("Settings saved.");
    };

    $("#sd").onclick = async () => {
      const pr = makePairs(Object.keys(p.members), p.multi);
      for (const [s, to] of Object.entries(pr)) {
        await setDoc(doc(db, "parties", c, "assign", s), { to, location: "", ready: false });
      }
      await updateDoc(doc(db, "parties", c), { phase: "drawn" });
      toast("Random draw complete.");
      await detail(c);
    };

    $("#sa").onclick = async () => {
      for (const r of document.querySelectorAll("tr[data-s]")) {
        const s = r.dataset.s;
        const to = r.querySelector(".to").value;
        const ready = r.querySelector(".rd").checked;
        const location = r.querySelector(".lc").value;
        if (!to) continue;
        await setDoc(doc(db, "parties", c, "assign", s), { to, ready, location });
        if (ready && !asg[s]?.ready) {
          await addDoc(collection(db, "parties", c, "ready"), { to, location, note: "", at: Date.now() });
        }
      }
      toast("Pairings saved.");
      await detail(c);
    };
  } catch (e) {
    toast(String(e?.message || e).replace("Firebase: ", ""));
  }
}
