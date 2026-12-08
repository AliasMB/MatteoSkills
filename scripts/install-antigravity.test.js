// Test di scripts/install-antigravity.js: `node --test scripts/install-antigravity.test.js`.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');

const SCRIPT = path.join(__dirname, 'install-antigravity.js');

// `git commit -a` passa GIT_INDEX_FILE al pre-commit: senza questa pulizia il test scrive nell'indice del repo vero.
for (const k of Object.keys(process.env)) if (k.startsWith('GIT_')) delete process.env[k];

function git(cwd, ...args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) {
    throw new Error(`git ${args.join(' ')} failed in ${cwd}: ${r.stderr || r.stdout}`);
  }
  return r.stdout.trim();
}

function writePlugin(repoDir, name, version, files = {}) {
  const agyDir = path.join(repoDir, 'plugins', name, '.antigravity-plugin');
  fs.mkdirSync(agyDir, { recursive: true });
  fs.writeFileSync(path.join(agyDir, 'plugin.json'), JSON.stringify({ name, version, description: `Desc ${name}` }, null, 2) + '\n');
  for (const [rel, content] of Object.entries(files)) {
    const target = path.join(repoDir, 'plugins', name, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
}

function setupRepos(t, plugins) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-inst-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));

  const origin = path.join(base, 'origin.git');
  const seed = path.join(base, 'seed');
  const clone = path.join(base, 'clone');
  const configDir = path.join(base, 'config');

  git(base, 'init', '--bare', '-b', 'main', origin);
  git(base, 'clone', origin, seed);
  git(seed, 'checkout', '-B', 'main');
  git(seed, 'config', 'user.email', 'test@example.com');
  git(seed, 'config', 'user.name', 'Test User');

  for (const [name, spec] of Object.entries(plugins)) {
    writePlugin(seed, name, spec.version, spec.files);
  }
  git(seed, 'add', '.');
  git(seed, 'commit', '-m', 'init plugins');
  git(seed, 'push', '-u', 'origin', 'main');

  git(base, 'clone', origin, clone);
  git(clone, 'config', 'user.email', 'test@example.com');
  git(clone, 'config', 'user.name', 'Test User');

  fs.mkdirSync(configDir, { recursive: true });
  return { base, origin, seed, clone, configDir };
}

function runInstaller(clone, configDir) {
  return spawnSync('node', [SCRIPT, '--repo', clone, '--config-dir', configDir], { encoding: 'utf8' });
}

test('estrae i plugin matteo-* da origin/main ignorando branch locale e file non committati', (t) => {
  const { seed, clone, configDir } = setupRepos(t, {
    'matteo-core': { version: '1.0.0', files: { 'hooks/test.js': '// v1\n' } },
    'matteo-siemens': { version: '2.1.0', files: { 'skills/s/SKILL.md': '# s\n' } },
  });

  // ! Nuovo commit su origin/main che il clone locale non ha ancora fetchato.
  writePlugin(seed, 'matteo-core', '1.2.0', { 'hooks/test.js': '// v1.2\n' });
  git(seed, 'add', '.');
  git(seed, 'commit', '-m', 'bump core');
  git(seed, 'push', 'origin', 'main');
  const remoteSha = git(seed, 'rev-parse', '--short', 'HEAD');

  git(clone, 'checkout', '-b', 'feat/wip');
  writePlugin(clone, 'matteo-core', '9.9.9', {
    'hooks/test.js': '// wip\n',
    'dirty.txt': 'non committato\n',
  });

  const res = runInstaller(clone, configDir);
  assert.strictEqual(res.status, 0, res.stderr);

  const installedCoreManifest = JSON.parse(
    fs.readFileSync(path.join(configDir, 'plugins', 'matteo-core', '.antigravity-plugin', 'plugin.json'), 'utf8')
  );
  assert.strictEqual(installedCoreManifest.version, '1.2.0');
  assert.strictEqual(
    fs.readFileSync(path.join(configDir, 'plugins', 'matteo-core', 'hooks', 'test.js'), 'utf8'),
    '// v1.2\n'
  );
  assert.strictEqual(fs.existsSync(path.join(configDir, 'plugins', 'matteo-core', 'dirty.txt')), false);
  assert.ok(fs.existsSync(path.join(configDir, 'plugins', 'matteo-siemens', 'skills', 's', 'SKILL.md')));

  assert.strictEqual(git(clone, 'rev-parse', '--abbrev-ref', 'HEAD'), 'feat/wip');
  assert.strictEqual(fs.existsSync(path.join(clone, 'plugins', 'matteo-core', 'dirty.txt')), true);

  assert.match(res.stdout, new RegExp(`origin/main @ ${remoteSha}`));
  assert.match(res.stdout, /matteo-core.*1\.2\.0/);
  assert.match(res.stdout, /matteo-siemens.*2\.1\.0/);
  assert.match(res.stdout, /Riavvia Antigravity/);
});

test('sostituisce in modo pulito i matteo-* esistenti, rimuove quelli orfani e non tocca altri plugin', (t) => {
  const { clone, configDir } = setupRepos(t, {
    'matteo-core': { version: '1.0.0', files: { 'hooks/new.js': '// new\n' } },
  });

  const pluginsDir = path.join(configDir, 'plugins');
  fs.mkdirSync(path.join(pluginsDir, 'matteo-core'), { recursive: true });
  fs.writeFileSync(path.join(pluginsDir, 'matteo-core', 'file-vecchio.txt'), 'vecchio');
  fs.mkdirSync(path.join(pluginsDir, 'matteo-obsoleto'), { recursive: true });
  fs.writeFileSync(path.join(pluginsDir, 'matteo-obsoleto', 'old.txt'), 'obsoleto');
  fs.mkdirSync(path.join(pluginsDir, 'mattpocock-skills'), { recursive: true });
  fs.writeFileSync(path.join(pluginsDir, 'mattpocock-skills', 'keep.txt'), 'intatto');

  const res = runInstaller(clone, configDir);
  assert.strictEqual(res.status, 0, res.stderr);

  assert.strictEqual(fs.existsSync(path.join(pluginsDir, 'matteo-core', 'file-vecchio.txt')), false);
  assert.ok(fs.existsSync(path.join(pluginsDir, 'matteo-core', 'hooks', 'new.js')));
  assert.strictEqual(fs.existsSync(path.join(pluginsDir, 'matteo-obsoleto')), false);
  assert.strictEqual(fs.readFileSync(path.join(pluginsDir, 'mattpocock-skills', 'keep.txt'), 'utf8'), 'intatto');
});

test('rimuove da plugins.json solo la voce del clone e lascia valido il file', (t) => {
  const { clone, configDir } = setupRepos(t, {
    'matteo-core': { version: '1.0.0' },
  });
  const pluginsJsonPath = path.join(configDir, 'plugins.json');

  const clonePluginsRaw = path.join(clone, 'plugins').replace(/\\/g, '/') + '/';
  fs.writeFileSync(pluginsJsonPath, JSON.stringify({ entries: [{ path: clonePluginsRaw }] }, null, 2) + '\n');

  let res = runInstaller(clone, configDir);
  assert.strictEqual(res.status, 0, res.stderr);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(pluginsJsonPath, 'utf8')), { entries: [] });
  assert.match(res.stdout, /plugins\.json/);

  const otherPath = 'C:/altri/plugins';
  const cfgWithExtra = {
    inherits: [{ path: 'C:/shared/plugins.json' }],
    entries: [{ path: path.join(clone, 'plugins') }, { path: otherPath }],
  };
  fs.writeFileSync(pluginsJsonPath, JSON.stringify(cfgWithExtra, null, 2) + '\n');

  res = runInstaller(clone, configDir);
  assert.strictEqual(res.status, 0, res.stderr);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(pluginsJsonPath, 'utf8')), {
    inherits: [{ path: 'C:/shared/plugins.json' }],
    entries: [{ path: otherPath }],
  });
});

test('non crea plugins.json se non esiste', (t) => {
  const { clone, configDir } = setupRepos(t, {
    'matteo-core': { version: '1.0.0' },
  });
  const pluginsJsonPath = path.join(configDir, 'plugins.json');

  const res = runInstaller(clone, configDir);
  assert.strictEqual(res.status, 0, res.stderr);
  assert.strictEqual(fs.existsSync(pluginsJsonPath), false);
});

test('fallisce con errore chiaro senza toccare i plugin installati se git fetch fallisce', (t) => {
  const { clone, configDir } = setupRepos(t, {
    'matteo-core': { version: '1.0.0' },
  });
  const existingFile = path.join(configDir, 'plugins', 'matteo-core', 'keep.txt');
  fs.mkdirSync(path.dirname(existingFile), { recursive: true });
  fs.writeFileSync(existingFile, 'esistente');

  git(clone, 'remote', 'set-url', 'origin', path.join(configDir, 'remote-inesistente.git'));

  const res = runInstaller(clone, configDir);
  assert.notStrictEqual(res.status, 0);
  assert.match(res.stderr, /install-antigravity:.*fetch origin main/);
  assert.strictEqual(fs.readFileSync(existingFile, 'utf8'), 'esistente');
});



