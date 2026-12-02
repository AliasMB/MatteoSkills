#!/bin/sh
set -eu

REPO_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && (pwd -W 2>/dev/null || pwd))
PLUGINS_DIR="$REPO_ROOT/plugins"
CONFIG_PATH=${1:-}

node -e '
const fs = require("fs");
const os = require("os");
const path = require("path");

const pluginsDir = process.platform === "win32" ? path.normalize(process.argv[1]) : process.argv[1];
const configPath = process.argv[2] || path.join(os.homedir(), ".gemini", "config", "plugins.json");
const norm = p => {
  const s = p.replace(/[\\/]+/g, "/").replace(/\/+$/, "");
  return process.platform === "win32" ? s.toLowerCase() : s;
};

fs.mkdirSync(path.dirname(configPath), { recursive: true });
let cfg = {};
if (fs.existsSync(configPath)) {
  const raw = fs.readFileSync(configPath, "utf8").trim();
  if (raw) cfg = JSON.parse(raw);
}
const entries = Array.isArray(cfg.entries) ? cfg.entries : [];
const target = norm(pluginsDir);
if (entries.some(e => e && typeof e.path === "string" && norm(e.path) === target)) {
  console.log(`Già registrato in ${configPath}: ${pluginsDir}`);
  process.exit(0);
}
cfg.entries = [...entries, { path: pluginsDir }];
fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2) + "\n", "utf8");
console.log(`Registrato in ${configPath}: ${pluginsDir}`);
' "$PLUGINS_DIR" "$CONFIG_PATH"
