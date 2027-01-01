// Pre-ship gate: refuses if any debug/test mutation is present in the sources.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const root = fileURLToPath(new URL(".", import.meta.url));
const bad = [];
const scan = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
  const p = `${dir}/${e.name}`;
  if (e.isDirectory()) return scan(p);
  if (!/\.(jsx?|mjs)$/.test(e.name)) return;
  const src = fs.readFileSync(p, "utf8");
  if (src.includes('useState("u1")')) bad.push(`${p}: debug login (useState("u1"))`);
  if (/DEBUG_ONLY|DO_NOT_SHIP/.test(src)) bad.push(`${p}: DO_NOT_SHIP marker`);
});
scan("src"); scan("shared"); scan("server");
if (bad.length) { console.error("SHIP BLOCKED:\n" + bad.join("\n")); process.exit(1); }

// ---- JSX warnings that a build only whispers about -------------------------
// vite/esbuild treats things like a duplicate JSX attribute as a WARNING, so
// `npm run build` still succeeds and the mistake ships. Anything esbuild is
// unhappy about is a failure here.
{
  const esbuild = await import("esbuild");
  const uiDir = path.join(root, "src");
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : p.endsWith(".jsx") ? [p] : [];
  });
  let warned = 0;
  for (const file of walk(uiDir)) {
    const src = fs.readFileSync(file, "utf8");
    const res = await esbuild.transform(src, { loader: "jsx", logLevel: "silent" }).catch((e) => e);
    const warnings = res.warnings || [];
    for (const w of warnings) {
      warned++;
      console.error(`SHIP-CHECK FAIL: ${path.relative(root, file)}:${w.location?.line ?? "?"} - ${w.text}`);
    }
  }
  if (warned) {
    console.error(`\n${warned} JSX warning(s). These build "successfully" but are bugs.`);
    process.exit(1);
  }
}

console.log("ship-check clean");
