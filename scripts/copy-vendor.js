/* Copies three.js and GSAP from node_modules into public/vendor so the site is fully static (works on any static host). */
const fs = require("fs"), path = require("path");
const jobs = [["three/build/three.module.js", "three/three.module.js"], ["three/build/three.core.js", "three/three.core.js"], ["gsap/dist/gsap.min.js", "gsap/gsap.min.js"], ["gsap/dist/ScrollTrigger.min.js", "gsap/ScrollTrigger.min.js"]];
for (const [from, to] of jobs) {
  const src = path.join(__dirname, "..", "node_modules", from), dst = path.join(__dirname, "..", "public", "vendor", to);
  if (!fs.existsSync(src)) continue;                 // three.core.js only exists in newer three versions
  fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst);
}
console.log("vendor files copied to public/vendor");
