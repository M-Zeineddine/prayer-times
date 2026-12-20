// Copies the static web app into www/ for Capacitor (native builds only; the
// root files are still served directly for the PWA via `npm start`).
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const outDir = path.join(root, "www");

const filesToCopy = [
  "index.html",
  "app.js",
  "styles.css",
  "manifest.webmanifest",
  "sw.js",
];
const dirsToCopy = ["data", "icons"];

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

for (const file of filesToCopy) {
  fs.copyFileSync(path.join(root, file), path.join(outDir, file));
}

for (const dir of dirsToCopy) {
  fs.cpSync(path.join(root, dir), path.join(outDir, dir), { recursive: true });
}

console.log(`Copied web app into ${outDir}`);
