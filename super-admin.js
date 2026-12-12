import { app, auth, db, firebaseConfig } from "./firebase-config.js";
import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signOut, reauthenticateWithCredential, EmailAuthProvider } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc, getDocs, collection, updateDoc, setDoc, addDoc, arrayUnion } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { $, esc, toast } from "./ui.js";
import { makePairs, memberObj } from "./party.js";
import { PRESETS } from "./auth.js";

export const ELVES_CODE = "ELVES2026";

let hits = [];
const M = () => $("#modal");
const close = () => {
  M().hidden = true;
  M().innerHTML = "";
};

export function armTrigger(el, isIn, onHit) {
  el.addEventListener("click", () => {
    if (!isIn()) return;
    const n = Date.now();
    hits = hits.filter(t => n - t < 5000);
    hits.push(n);
    if (hits.length >= 9) {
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
      <h3>Verify Access</h3>
      <p><small>Signed in as <b>${esc(u.email)}</b></small></p>
      <label>Santa Elves Code
        <input id="ec" type="text" name="elves_secret_code" placeholder="Enter Elves Code" autocomplete="one-time-code">
      </label>
      <label>Account Password
        <input id="ep" type="password" name="admin_verify_pw" placeholder="Enter your account password" autocomplete="new-password">
      </label>
      <button id="go">Continue</button>
      <button class="ghost" id="cancelGate">Cancel</button>
    </div>`;

  $("#cancelGate").onclick = close;
  $("#go").onclick = async () => {
    const code = $("#ec").value.trim();
    const pw = $("#ep").value;
    if (code !== ELVES_CODE) {
      toast("Invalid Santa Elves Code.");
      return;
    }
    if (!pw) {
      toast("Enter your account password.");
      return;
    }
    try {
      const snap = await getDoc(doc(db, "users", u.uid));
      if (!snap.exists() || snap.data()?.role !== "super_admin") {
        toast("Account does not have super_admin role in Firestore.");
        close();
        return;
      }
      if (u.providerData.some(p => p.providerId === "password")) {
        await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, pw));
      }
      await panel();
    } catch (e) {
      toast("Verification failed: " + String(e.message || e).replace("Firebase: ", ""));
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
        <button style="float:right" id="x" class="ghost">Close</button>
        <h3>Super Admin Control Panel</h3>
        <label>Active Parties (${ps.size})
          <select id="ps">
            <option value="">Select a party to inspect or edit</option>
            ${ps.docs.map(d => `<option value="${d.id}">${esc(d.data().name)} (${d.id}) - ${d.data().phase || "lobby"}</option>`).join("")}
          </select>
        </label>
        <div id="pd"></div>
        <hr>
        <h4>Create Dummy Accounts</h4>
        <div class="grid">
          <label>Count (1 to 8)
            <input id="dn" type="number" min="1" max="8" value="3">
          </label>
          <div style="display:flex;align-items:flex-end">
            <button id="dc" class="alt">Generate Dummy Users</button>
          </div>
        </div>
        <div id="dout"></div>
        <hr>
        <h4>All Registered Users (${us.size})</h4>
        <div id="ul" style="max-height:180px;overflow:auto;padding:.3rem">
          ${us.docs.map(d => `<label class="sw"><input type="checkbox" value="${d.id}">${esc(d.data().name)} (${esc(d.data().email)}) ${d.data().role === "super_admin" ? "[Admin]" : ""}</label>`).join("")}
        </div>
        <input id="tn" placeholder="New test party name">
        <button id="tp">Create Party with Selected</button>
        <button class="alt" id="ta">Add Selected to Chosen Party</button>
      </div>`;

    const users = Object.fromEntries(us.docs.map(d => [d.id, d.data()]));
    const sel = () => [...document.querySelectorAll("#ul input:checked")].map(i => i.value);

    $("#x").onclick = close;
    $("#ps").onchange = e => {
      if (e.target.value) detail(e.target.value);
      else $("#pd").innerHTML = "";
    };

    $("#dc").onclick = async () => {
      const count = Math.min(8, Math.max(1, +$("#dn").value || 3));
      const secApp = initializeApp(firebaseConfig, "sec_" + Date.now());
      const secAuth = getAuth(secApp);
      const names = ["Aarav", "Mia", "Kabir", "Zoya", "Noah", "Isha", "Leo", "Anya", "Rohan", "Tara"];
      const out = [];
      try {
        for (let i = 0; i < count; i++) {
          const n = names[Math.floor(Math.random() * names.length)];
          const r = Math.random().toString(36).slice(2, 7);
          const email = `dummy.${n.toLowerCase()}.${r}@example.test`;
          const pw = "Dummy#" + r;
          const cred = await createUserWithEmailAndPassword(secAuth, email, pw);
          const ints = [...PRESETS].sort(() => Math.random() - 0.5).slice(0, 2);
          await setDoc(doc(db, "users", cred.user.uid), {
            name: n,
            email,
            interests: ints,
            role: "user",
            dummy: true
          });
          out.push(`${n}: ${email} / ${pw}`);
        }
        await signOut(secAuth);
        toast(`Created ${count} dummy accounts.`);
        await panel();
        $("#dout").innerHTML = `<div class="alert" style="font-size:.85rem">${out.map(esc).join("<br>")}</div>`;
      } catch (e) {
        toast("Dummy creation error: " + String(e.message || e).replace("Firebase: ", ""));
      } finally {
        await deleteApp(secApp).catch(() => {});
      }
    };

    $("#tp").onclick = async () => {
      try {
        const ids = [...new Set([auth.currentUser.uid, ...sel()])];
        const code = Math.random().toString(36).slice(2, 8).toUpperCase();
        await setDoc(doc(db, "parties", code), {
          name: $("#tn").value.trim() || "Test Party",
          budget: "500",
          cur: "INR",
          theme: "",
          date: "",
          note: "",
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
        toast("Error: " + String(e.message || e).replace("Firebase: ", ""));
      }
    };

    $("#ta").onclick = async () => {
      const c = $("#ps").value;
      const chosen = sel();
      if (!c) return toast("Select a party from the dropdown first.");
      if (!chosen.length) return toast("Check at least one user below.");
      try {
        for (const i of chosen) {
          await updateDoc(doc(db, "parties", c), {
            ["members." + i]: memberObj(users[i]),
            memberIds: arrayUnion(i)
          });
        }
        toast("Added selected users to party.");
        await detail(c);
      } catch (e) {
        toast("Error: " + String(e.message || e).replace("Firebase: ", ""));
      }
    };
  } catch (e) {
    toast("Panel load error: " + String(e.message || e).replace("Firebase: ", ""));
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
      <h4>Party Settings (${esc(c)})</h4>
      <div class="grid">
        <label>Name<input id="sn" value="${esc(p.name)}"></label>
        <label>Budget<input id="sb" value="${esc(p.budget)}"></label>
      </div>
      <label class="sw"><input type="checkbox" id="sm" ${p.multi ? "checked" : ""}>Allow multiple Santas per recipient</label>
      <label class="sw"><input type="checkbox" id="sg" ${p.game ? "checked" : ""}>Enable guessing game</label>
      <label>Phase
        <select id="sp">${["lobby", "drawn", "game", "revealed"].map(x => `<option ${x === p.phase ? "selected" : ""}>${x}</option>`).join("")}</select>
      </label>
      <button id="ss">Save Settings</button>

      <h4>Pairings and Gift Status</h4>
      <div style="overflow-x:auto">
        <table>
          <tr><th>Santa</th><th>Interests</th><th>Gifts To</th><th>Ready</th><th>Location</th></tr>
          ${mem.map(([i, m]) => `
            <tr data-s="${i}">
              <td>${esc(m.name)}</td>
              <td>${(m.interests || []).map(esc).join(", ")}</td>
              <td><select class="to"><option value="">None</option>${opt(asg[i]?.to)}</select></td>
              <td><input type="checkbox" class="rd" style="width:auto" ${asg[i]?.ready ? "checked" : ""}></td>
              <td><input class="lc" value="${esc(asg[i]?.location)}"></td>
            </tr>`).join("")}
        </table>
      </div>
      <button id="sa">Save Custom Pairings</button>
      <button class="alt" id="sd">Run Random Draw</button>`;

    $("#ss").onclick = async () => {
      await updateDoc(doc(db, "parties", c), {
        name: $("#sn").value.trim(),
        budget: $("#sb").value.trim(),
        multi: $("#sm").checked,
        game: $("#sg").checked,
        phase: $("#sp").value
      });
      toast("Party settings updated.");
    };

    $("#sd").onclick = async () => {
      try {
        const pr = makePairs(Object.keys(p.members), p.multi);
        for (const [s, to] of Object.entries(pr)) {
          await setDoc(doc(db, "parties", c, "assign", s), { to, location: "", ready: false });
        }
        await updateDoc(doc(db, "parties", c), { phase: "drawn" });
        toast("Random draw completed.");
        await detail(c);
      } catch (e) {
        toast(String(e.message || e));
      }
    };

    $("#sa").onclick = async () => {
      try {
        for (const r of document.querySelectorAll("tr[data-s]")) {
          const s = r.dataset.s;
          const to = r.querySelector(".to").value;
          const ready = r.querySelector(".rd").checked;
          const location = r.querySelector(".lc").value.trim();
          if (!to) continue;
          await setDoc(doc(db, "parties", c, "assign", s), { to, ready, location });
          if (ready && !asg[s]?.ready) {
            await addDoc(collection(db, "parties", c, "ready"), { to, location, note: "", at: Date.now() });
          }
        }
        if (p.phase === "lobby") {
          await updateDoc(doc(db, "parties", c), { phase: "drawn" });
        }
        toast("Custom pairings saved.");
        await detail(c);
      } catch (e) {
        toast("Error: " + String(e.message || e).replace("Firebase: ", ""));
      }
    };
  } catch (e) {
    toast("Detail error: " + String(e.message || e).replace("Firebase: ", ""));
  }
}
