import { db } from "./firebase-config.js";
import { doc, setDoc, updateDoc, getDocs, collection } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { esc } from "./ui.js";
export const openGame = c => updateDoc(doc(db, "parties", c), { phase: "game" });
export const revealAll = c => updateDoc(doc(db, "parties", c), { phase: "revealed" });
export const submitGuess = (c, uid, pick) => setDoc(doc(db, "parties", c, "guesses", uid), { pick });
export async function loadReveal(c) {
  const [a, g] = await Promise.all([getDocs(collection(db, "parties", c, "assign")), getDocs(collection(db, "parties", c, "guesses"))]);
  return { pairs: a.docs.map(d => ({ santa: d.id, to: d.data().to })), guesses: Object.fromEntries(g.docs.map(d => [d.id, d.data().pick])) };
}
export function gameView(S) {
  const p = S.party, host = p.hostId === S.user.uid; if (!p.game) return "";
  let h = `<div class="card"><h3>🕵️ Who Got Whom?</h3>`;
  if (p.phase === "drawn") return h + (host ? `<button data-act="opengame">Unlock the guessing game</button>` : "<p>The host will unlock this after gifts are exchanged.</p>") + "</div>";
  if (p.phase === "game") {
    h += `<p>Who do you think was your Secret Santa?</p><select id="gp"><option value="">Choose…</option>${Object.entries(p.members).filter(([i]) => i !== S.user.uid).map(([i, m]) => `<option value="${i}">${esc(m.name)}</option>`).join("")}</select><button data-act="guess">Lock in my guess</button>`;
    if (host) h += `<hr><button class="gold" data-act="reveal">Reveal everything</button>`;
  }
  if (p.phase === "revealed" && S.rev) {
    const nm = i => esc(p.members[i]?.name || "?"), score = {};
    for (const [u, pick] of Object.entries(S.rev.guesses)) { const t = S.rev.pairs.filter(x => x.to === u).map(x => x.santa); score[u] = t.includes(pick) ? 1 : 0; }
    h += `<table><tr><th>Santa</th><th>Gifted</th></tr>${S.rev.pairs.map(x => `<tr><td>${nm(x.santa)}</td><td>${nm(x.to)}</td></tr>`).join("")}</table><h3>Top guessers 🏆</h3>` +
      (Object.entries(score).sort((a, b) => b[1] - a[1]).map(([u, s]) => `<div>${s ? "⭐" : "·"} ${nm(u)} ${s ? "guessed right!" : "missed"}</div>`).join("") || "<p>No guesses submitted.</p>");
  }
  return h + "</div>";
}
