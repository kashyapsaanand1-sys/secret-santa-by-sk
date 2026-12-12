import { auth, db } from "./firebase-config.js";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, sendSignInLinkToEmail, isSignInWithEmailLink, signInWithEmailLink, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { esc } from "./ui.js";
export const PRESETS = ["Tech", "Books", "Gaming", "Coffee/Tea", "Fashion", "Snacks"];
const clean = () => location.origin + location.pathname;
const pend = (name, interests) => localStorage.setItem("ssPending", JSON.stringify({ name, interests }));
export async function signUp(name, e, p, tags) { pend(name, tags); return createUserWithEmailAndPassword(auth, e, p); }
export const signIn = (e, p) => signInWithEmailAndPassword(auth, e, p);
export const logout = () => signOut(auth);
export async function sendLink(email, name, tags) {
  if (name) pend(name, tags);
  await sendSignInLinkToEmail(auth, email, { url: clean(), handleCodeInApp: true }); localStorage.setItem("ssEmail", email);
}
export async function finishLink() {
  if (!isSignInWithEmailLink(auth, location.href)) return;
  const email = localStorage.getItem("ssEmail") || prompt("Confirm your email to finish signing in:"); if (!email) return;
  await signInWithEmailLink(auth, email, location.href); localStorage.removeItem("ssEmail"); history.replaceState({}, "", clean());
}
export const getProfile = async uid => { const s = await getDoc(doc(db, "users", uid)); return s.exists() ? s.data() : null; };
export const saveProfile = (u, name, interests) => setDoc(doc(db, "users", u.uid), { name, email: u.email, interests, role: "user" });
export const chips = tags => `<div id="chips">${[...PRESETS, ...[...tags].filter(t => !PRESETS.includes(t))].map(t => `<span class="chip ${tags.has(t) ? "on" : ""}" data-chip="${esc(t)}">${esc(t)}</span>`).join("")}</div><input id="custom" placeholder="Add a custom interest and press Enter">`;
export const authView = (tab, tags) => `<section class="hero"><h2>Secret Santa by Saanand Kashyap</h2><p>Draw names, share wishlists, keep the mystery.</p></section>
<div class="card"><button class="${tab === "in" ? "" : "ghost"}" data-act="tab" data-tab="in">Sign in</button><button class="${tab === "up" ? "" : "ghost"}" data-act="tab" data-tab="up">Register</button>
${tab === "up" ? `<label>Name<input id="nm" autocomplete="name"></label>` : ""}<label>Email<input id="em" type="email" autocomplete="email"></label>
<label>Password<input id="pw" type="password" autocomplete="${tab === "up" ? "new-password" : "current-password"}"></label>
${tab === "up" ? `<p><b>Interests and wishlist</b></p>${chips(tags)}<button class="alt" data-act="signup">Create account</button><button class="ghost" data-act="link">Register with an email link instead</button>`
  : `<button class="alt" data-act="signin">Sign in</button><button class="ghost" data-act="link">Email me a sign-in link</button>`}</div>`;
export const profileView = tags => `<div class="card"><h3>Finish your profile</h3><label>Your name<input id="nm"></label>${chips(tags)}<button data-act="saveprofile">Save and continue</button></div>`;
