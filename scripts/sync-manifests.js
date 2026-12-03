#!/usr/bin/env node
// Sincronizza plugins/<p>/.antigravity-plugin/plugin.json da plugins/<p>/.claude-plugin/plugin.json.
// Uso: node scripts/sync-manifests.js [--check] [--root <dir>]
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const FIELDS = ['name', 'version', 'description', 'author'];

const args = process.argv.slice(2);
const check = args.includes('--check');
const rootIdx = args.indexOf('--root');
const root = path.resolve(rootIdx >= 0 && args[rootIdx + 1] ? args[rootIdx + 1] : path.join(__dirname, '..'));
const pluginsDir = path.join(root, 'plugins');

function projectManifest(src) {
  const out = {};
  for (const k of FIELDS) {
    if (src[k] !== undefined) out[k] = src[k];
  }
  return out;
}

let errors = 0;
for (const entry of fs.readdirSync(pluginsDir, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const srcPath = path.join(pluginsDir, entry.name, '.claude-plugin', 'plugin.json');
  const agyDir = path.join(pluginsDir, entry.name, '.antigravity-plugin');
  const agyPath = path.join(agyDir, 'plugin.json');
  if (!fs.existsSync(srcPath)) {
    if (fs.existsSync(agyPath)) {
      process.stderr.write(`sync-manifests: orfano ${agyPath} senza ${srcPath}\n`);
      errors++;
    }
    continue;
  }

  const expected = projectManifest(JSON.parse(fs.readFileSync(srcPath, 'utf8')));

  if (check) {
    if (!fs.existsSync(agyPath)) {
      process.stderr.write(`sync-manifests: mancante ${agyPath}\n`);
      errors++;
      continue;
    }
    try {
      const actual = JSON.parse(fs.readFileSync(agyPath, 'utf8'));
      assert.deepStrictEqual(actual, expected);
    } catch (err) {
      process.stderr.write(`sync-manifests: ${entry.name} non allineato (${err.message})\n`);
      errors++;
    }
  } else {
    fs.mkdirSync(agyDir, { recursive: true });
    fs.writeFileSync(agyPath, JSON.stringify(expected, null, 2) + '\n', 'utf8');
  }
}

process.exit(errors ? 1 : 0);
