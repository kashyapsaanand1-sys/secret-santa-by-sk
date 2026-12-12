import { auth, db } from "./firebase-config.js";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, sendSignInLinkToEmail, isSignInWithEmailLink, signInWithEmailLink, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { esc } from "./ui.js";
export const PRESETS = ["Tech", "Books", "Gaming", "Coffee/Tea", "Fashion", "Snacks"];
const clean = () => location.origin + location.pathname; // GitHub Pages subpath safe
export const signUp = (e, p) => createUserWithEmailAndPassword(auth, e, p);
export const signIn = (e, p) => signInWithEmailAndPassword(auth, e, p);
export const logout = () => signOut(auth);
export async function sendLink(email) {
  await sendSignInLinkToEmail(auth, email, { url: clean(), handleCodeInApp: true });
  localStorage.setItem("ssEmail", email);
}
export async function finishLink() {
  if (!isSignInWithEmailLink(auth, location.href)) return;
  let email = localStorage.getItem("ssEmail") || prompt("Confirm your email to finish signing in:");
  if (!email) return;
  await signInWithEmailLink(auth, email, location.href);
  localStorage.removeItem("ssEmail"); history.replaceState({}, "", clean());
}
export const getProfile = async uid => { const s = await getDoc(doc(db, "users", uid)); return s.exists() ? s.data() : null; };
export const saveProfile = (u, name, interests) => setDoc(doc(db, "users", u.uid), { name, email: u.email, interests, role: "user" });
export const authView = () => `<section class="hero"><h2>Secret Santa by Saanand Kashyap</h2><p>Draw names, share wishlists, keep the mystery.</p></section>
<div class="card"><h3>Sign in or register</h3><label>Email<input id="em" type="email" autocomplete="email"></label>
<label>Password<input id="pw" type="password" autocomplete="current-password"></label>
<button data-act="signin">Sign in</button><button class="gold" data-act="signup">Create account</button><hr>
<button class="ghost" style="color:#0f4d2e;border-color:#0f4d2e" data-act="link">Email me a sign-in link (no password)</button></div>`;
export const profileView = () => `<div class="card"><h3>Finish your profile</h3><label>Your name<input id="nm"></label><p>Interests &amp; wishlist</p>
<div id="chips">${PRESETS.map(t => `<span class="chip" data-chip="${esc(t)}">${esc(t)}</span>`).join("")}</div>
<input id="custom" placeholder="Add custom tag, press Enter"><br><button data-act="saveprofile">Save and continue</button></div>`;
