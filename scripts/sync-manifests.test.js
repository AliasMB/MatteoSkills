// Test di scripts/sync-manifests.js: `node --test scripts/sync-manifests.test.js`.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');

const SCRIPT = path.join(__dirname, 'sync-manifests.js');

function mkRepo(manifests) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-m-'));
  for (const [name, data] of Object.entries(manifests)) {
    const dir = path.join(root, 'plugins', name, '.claude-plugin');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'plugin.json'), JSON.stringify(data, null, 2) + '\n');
  }
  return root;
}

function run(root, ...args) {
  return spawnSync('node', [SCRIPT, '--root', root, ...args], { encoding: 'utf8' });
}

test('crea .antigravity-plugin/plugin.json con i soli campi supportati e passa --check', () => {
  const root = mkRepo({
    'p-one': {
      name: 'p-one',
      version: '1.2.0',
      description: 'Desc',
      author: { name: 'Matteo Ballan' },
      unsupportedField: true,
    },
  });
  const w = run(root);
  assert.strictEqual(w.status, 0, w.stderr);
  const agyPath = path.join(root, 'plugins', 'p-one', '.antigravity-plugin', 'plugin.json');
  assert.ok(fs.existsSync(agyPath));
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(agyPath, 'utf8')), {
    name: 'p-one',
    version: '1.2.0',
    description: 'Desc',
    author: { name: 'Matteo Ballan' },
  });
  const c = run(root, '--check');
  assert.strictEqual(c.status, 0, c.stderr);
});

test('--check fallisce se .antigravity-plugin/plugin.json manca', () => {
  const root = mkRepo({ 'p-one': { name: 'p-one', version: '1.0.0', description: 'D' } });
  const c = run(root, '--check');
  assert.strictEqual(c.status, 1);
  assert.match(c.stderr, /p-one/);
});

test('--check fallisce se version o description divergono o ci sono campi extra', () => {
  const root = mkRepo({ 'p-one': { name: 'p-one', version: '1.0.0', description: 'D' } });
  assert.strictEqual(run(root).status, 0);
  const agyPath = path.join(root, 'plugins', 'p-one', '.antigravity-plugin', 'plugin.json');

  fs.writeFileSync(agyPath, JSON.stringify({ name: 'p-one', version: '0.9.0', description: 'D' }));
  assert.strictEqual(run(root, '--check').status, 1);

  fs.writeFileSync(agyPath, JSON.stringify({ name: 'p-one', version: '1.0.0', description: 'Altro' }));
  assert.strictEqual(run(root, '--check').status, 1);

  fs.writeFileSync(agyPath, JSON.stringify({ name: 'p-one', version: '1.0.0', description: 'D', extra: 1 }));
  assert.strictEqual(run(root, '--check').status, 1);
});

test('fallisce se esiste .antigravity-plugin/plugin.json orfano senza .claude-plugin/plugin.json', () => {
  const root = mkRepo({});
  const orphanDir = path.join(root, 'plugins', 'orphan', '.antigravity-plugin');
  fs.mkdirSync(orphanDir, { recursive: true });
  fs.writeFileSync(path.join(orphanDir, 'plugin.json'), JSON.stringify({ name: 'orphan', version: '1.0.0' }));

  const c = run(root, '--check');
  assert.strictEqual(c.status, 1);
  assert.match(c.stderr, /orphan/);

  const w = run(root);
  assert.strictEqual(w.status, 1);
  assert.match(w.stderr, /orphan/);
});
