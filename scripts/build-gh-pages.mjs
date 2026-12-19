#!/usr/bin/env node
/** Build the static app for GitHub Pages from the bundled Quran corpus. */

import fs from "node:fs";
import path from "node:path";
import { execFileSync, execSync } from "node:child_process";
import dotenv from "dotenv";

// Match Next.js precedence for local public build settings; the export runs in a
// temporary directory but inherits these values through the process environment.
dotenv.config({ path: path.join(process.cwd(), ".env.local") });
dotenv.config({ path: path.join(process.cwd(), ".env") });

const BASE_PATH = (
  process.argv.find((a) => a.startsWith("--base-path="))?.split("=")[1] ??
  process.env.GH_PAGES_BASE_PATH ??
  "/tilawah"
).replace(/\/$/, "");

const ROOT_DIR = process.cwd();
const BUILD_DIR = "/tmp/tilawah-gh-pages";
const OUT_DIR = path.join(BUILD_DIR, "out");

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function exportQuranData(dataDir) {
  console.log("Exporting bundled Quran data...");
  execFileSync(process.execPath, [path.join(ROOT_DIR, "node_modules/tsx/dist/cli.mjs"), path.join(ROOT_DIR, "scripts/export-quran.ts"), dataDir], { cwd: ROOT_DIR, stdio: "inherit" });
}

async function main() {
  console.log(`Preparing static GitHub Pages build in ${BUILD_DIR} (basePath=${BASE_PATH})...`);
  fs.rmSync(BUILD_DIR, { recursive: true, force: true });
  fs.mkdirSync(BUILD_DIR, { recursive: true });

  // Copy source files
  copyDir(path.join(ROOT_DIR, "src"), path.join(BUILD_DIR, "src"));
  copyDir(path.join(ROOT_DIR, "public"), path.join(BUILD_DIR, "public"));
  for (const f of ["package.json", "tsconfig.json", "postcss.config.mjs", "eslint.config.mjs", "next.config.ts"]) {
    if (fs.existsSync(path.join(ROOT_DIR, f))) {
      fs.copyFileSync(path.join(ROOT_DIR, f), path.join(BUILD_DIR, f));
    }
  }
  // Hardlink node_modules so Turbopack stays inside BUILD_DIR with near-zero extra disk usage
  try {
    execSync(`cp -al "${path.join(ROOT_DIR, "node_modules")}" "${path.join(BUILD_DIR, "node_modules")}"`);
  } catch {
    fs.symlinkSync(path.join(ROOT_DIR, "node_modules"), path.join(BUILD_DIR, "node_modules"), "dir");
  }

  await exportQuranData(path.join(BUILD_DIR, "public/data"));

  console.log("Running Next.js static export build...");
  execSync("npx next build", { cwd: BUILD_DIR, stdio: "inherit", env: { ...process.env, NEXT_PUBLIC_BASE_PATH: BASE_PATH, NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || "https://bakar-star.github.io" } });

  // Crucial: disable Jekyll on GitHub Pages so _next/ assets are served!
  fs.writeFileSync(path.join(OUT_DIR, ".nojekyll"), "");

  // Smart 404.html fallback for dynamic links (/roots/xxx, /threads/share/xxx)
  fs.writeFileSync(
    path.join(OUT_DIR, "404.html"),
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Tilawah</title><script>
(function(){
  var bp = "${BASE_PATH}";
  var p = location.pathname;
  if (p.indexOf(bp + "/roots/") === 0 && p.indexOf("/roots/detail/") === -1 && p !== bp + "/roots/") {
    var r = p.slice((bp + "/roots/").length).replace(/\\/$/, "");
    location.replace(bp + "/roots/detail/?root=" + encodeURIComponent(decodeURIComponent(r)));
  } else if (p.indexOf(bp + "/threads/share/") === 0 && p !== bp + "/threads/share/" && p !== bp + "/threads/share") {
    var s = p.slice((bp + "/threads/share/").length).replace(/\\/$/, "");
    location.replace(bp + "/threads/share/?slug=" + encodeURIComponent(decodeURIComponent(s)));
  } else {
    location.replace(bp + "/");
  }
})();
</script></head><body style="font-family:Georgia,serif;background:#fbf9f4;color:#1a231e;text-align:center;padding:6rem 1rem">Redirecting to Tilawah…</body></html>`
  );

  console.log(`Static export ready at ${OUT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
