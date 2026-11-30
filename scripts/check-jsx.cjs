// Syntax-checks every .jsx/.js file in frontend-vite/src with the TypeScript parser (no bundler needed).
// Usage: NODE_PATH=$(npm root -g) node scripts/check-jsx.cjs
const fs = require("fs"), path = require("path");
let ts; try { ts = require("typescript"); } catch { console.error("typescript not found (npm i -g typescript)"); process.exit(2); }
let bad = 0, n = 0;
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== "node_modules") walk(p); continue; }
    if (!/\.(jsx|js|mjs)$/.test(e.name) || /\.backup$/.test(e.name)) continue;
    const out = ts.transpileModule(fs.readFileSync(p, "utf8"), { reportDiagnostics: true, fileName: p, compilerOptions: { jsx: ts.JsxEmit.Preserve, allowJs: true, target: ts.ScriptTarget.ES2022 } });
    n++;
    for (const d of out.diagnostics || []) { bad++; console.error(`${p}: ${ts.flattenDiagnosticMessageText(d.messageText, "\n")}`); }
  }
})(path.join(__dirname, "..", "frontend-vite", "src"));
console.log(`${n} files parsed, ${bad} syntax errors`);
process.exit(bad ? 1 : 0);
