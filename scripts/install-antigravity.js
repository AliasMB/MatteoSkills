#!/usr/bin/env node
// Installa i plugin matteo-* per Antigravity estraendoli sempre da origin/main.
// Uso: node scripts/install-antigravity.js [--repo <dir>] [--config-dir <dir>]
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');

function argValue(args, flag) {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : null;
}

function runGit(repo, args, extraEnv) {
  const r = spawnSync('git', ['-C', repo, ...args], {
    encoding: 'utf8',
    env: extraEnv ? { ...process.env, ...extraEnv } : process.env,
  });
  if (r.status !== 0) {
    const detail = (r.stderr || r.stdout || (r.error && r.error.message) || `uscita ${r.status}`).trim();
    throw new Error(`git ${args.join(' ')} fallito: ${detail}`);
  }
  return (r.stdout || '').trim();
}

function pluginVersion(pluginDir) {
  for (const rel of ['.antigravity-plugin/plugin.json', '.claude-plugin/plugin.json']) {
    const p = path.join(pluginDir, rel);
    if (!fs.existsSync(p)) continue;
    try {
      const data = JSON.parse(fs.readFileSync(p, 'utf8'));
      if (data && data.version) return String(data.version);
    } catch {}
  }
  return 'sconosciuta';
}

function normPath(p) {
  const s = p.replace(/[\\/]+/g, '/').replace(/\/+$/, '');
  return process.platform === 'win32' ? s.toLowerCase() : s;
}

function migratePluginsJson(configDir, repo) {
  const configPath = path.join(configDir, 'plugins.json');
  if (!fs.existsSync(configPath)) return false;
  let cfg;
  try {
    const raw = fs.readFileSync(configPath, 'utf8').trim();
    if (!raw) return false;
    cfg = JSON.parse(raw);
  } catch (err) {
    process.stderr.write(`install-antigravity: impossibile leggere ${configPath} (${err.message}); file lasciato intatto.\n`);
    return false;
  }
  if (!cfg || !Array.isArray(cfg.entries)) return false;

  const target = normPath(path.join(repo, 'plugins'));
  const filtered = cfg.entries.filter(
    e => !(e && typeof e.path === 'string' && normPath(e.path) === target)
  );
  if (filtered.length === cfg.entries.length) return false;

  cfg.entries = filtered;
  fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2) + '\n', 'utf8');
  return true;
}

function main() {
  const args = process.argv.slice(2);
  const repo = path.resolve(argValue(args, '--repo') || path.join(__dirname, '..'));
  const configDir = path.resolve(argValue(args, '--config-dir') || path.join(os.homedir(), '.gemini', 'config'));

  runGit(repo, ['fetch', 'origin', 'main']);
  const sha = runGit(repo, ['rev-parse', '--short', 'origin/main']);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'matteo-agy-'));
  try {
    const tmpIndex = path.join(tmpDir, 'index');
    const stageDir = path.join(tmpDir, 'plugins');
    fs.mkdirSync(stageDir, { recursive: true });
    // ! GIT_INDEX_FILE deve puntare a un file non ancora esistente dentro tmpDir.
    const gitEnv = { GIT_INDEX_FILE: tmpIndex };
    runGit(repo, ['read-tree', 'origin/main:plugins'], gitEnv);
    // ! git checkout-index --prefix richiede separatori `/` e `/` finale anche su Windows.
    const prefix = `${stageDir.replace(/\\/g, '/').replace(/\/+$/, '')}/`;
    runGit(repo, ['checkout-index', '-a', '-f', `--prefix=${prefix}`], gitEnv);

    const pluginNames = fs.readdirSync(stageDir, { withFileTypes: true })
      .filter(e => e.isDirectory() && e.name.startsWith('matteo-'))
      .map(e => e.name)
      .sort();

    if (!pluginNames.length) {
      throw new Error('Nessun plugin matteo-* trovato in origin/main:plugins');
    }

    const targetPluginsDir = path.join(configDir, 'plugins');
    fs.mkdirSync(targetPluginsDir, { recursive: true });

    const expectedSet = new Set(pluginNames);
    for (const entry of fs.readdirSync(targetPluginsDir, { withFileTypes: true })) {
      if ((entry.isDirectory() || entry.isSymbolicLink()) && entry.name.startsWith('matteo-') && !expectedSet.has(entry.name)) {
        fs.rmSync(path.join(targetPluginsDir, entry.name), { recursive: true, force: true });
      }
    }

    const installed = [];
    for (const name of pluginNames) {
      const src = path.join(stageDir, name);
      const dst = path.join(targetPluginsDir, name);
      fs.rmSync(dst, { recursive: true, force: true });
      fs.cpSync(src, dst, { recursive: true });
      installed.push({ name, version: pluginVersion(dst) });
    }

    const migrated = migratePluginsJson(configDir, repo);

    process.stdout.write(`Installati plugin Antigravity da origin/main @ ${sha}:\n`);
    for (const p of installed) {
      process.stdout.write(`- ${p.name} (${p.version})\n`);
    }
    if (migrated) {
      process.stdout.write(`Rimossa vecchia voce del clone da ${path.join(configDir, 'plugins.json')}.\n`);
    }
    process.stdout.write('Riavvia Antigravity per caricare plugin e hook.\n');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

try {
  main();
} catch (err) {
  process.stderr.write(`install-antigravity: ${err.message}\n`);
  process.exit(1);
}
