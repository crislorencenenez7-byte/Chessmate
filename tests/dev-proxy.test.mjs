import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const api = readFileSync(new URL("../frontend-vite/src/services/api.js", import.meta.url), "utf8");
const vite = readFileSync(new URL("../frontend-vite/vite.config.js", import.meta.url), "utf8");
const server = readFileSync(new URL("../server-postgres.js", import.meta.url), "utf8");

test("Vite development API requests use the same-origin proxy", () => {
  assert.match(api, /import\.meta\.env\.DEV\s*\?\s*''/);
  assert.doesNotMatch(api, /127\.0\.0\.1:3101/);
});

test("Vite API and Socket.IO proxies target the backend default port", () => {
  assert.equal((vite.match(/target:\s*'http:\/\/127\.0\.0\.1:3000'/g) || []).length, 2);
  assert.doesNotMatch(vite, /127\.0\.0\.1:3101/);
  assert.match(server, /const PORT\s*=\s*process\.env\.PORT\s*\|\|\s*3000/);
});
