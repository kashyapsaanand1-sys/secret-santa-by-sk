export const $ = (s, r = document) => r.querySelector(s);
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 2800); }
const cv = $("#fx"), cx = cv.getContext("2d"); let flakes = [], bits = [];
function size() { cv.width = innerWidth; cv.height = innerHeight; } size(); addEventListener("resize", size);
for (let i = 0; i < 90; i++) flakes.push({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: 1 + Math.random() * 3, v: .4 + Math.random() * 1.2, d: Math.random() * 6 });
(function loop() {
  cx.clearRect(0, 0, cv.width, cv.height); cx.fillStyle = "#fff";
  for (const f of flakes) { f.y += f.v; f.x += Math.sin(f.d += .01) * .6; if (f.y > cv.height) { f.y = -5; f.x = Math.random() * cv.width; } cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 7); cx.fill(); }
  bits = bits.filter(b => b.y < cv.height + 20);
  for (const b of bits) { b.x += b.vx; b.y += b.vy; b.vy += .15; b.a += .2; cx.save(); cx.translate(b.x, b.y); cx.rotate(b.a); cx.fillStyle = b.c; cx.fillRect(-4, -2, 8, 4); cx.restore(); }
  requestAnimationFrame(loop);
})();
export function confetti() {
  const C = ["#c1121f", "#1b7a43", "#e8b64a"];
  for (let i = 0; i < 160; i++) bits.push({ x: cv.width / 2, y: cv.height / 3, vx: (Math.random() - .5) * 14, vy: -Math.random() * 12, a: 0, c: C[i % 3] });
}
