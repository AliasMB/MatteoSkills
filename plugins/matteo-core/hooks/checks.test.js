// Test dell'hook PostToolUse che lancia checks.cmd del repo: `node --test hooks/checks.test.js`.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');

const SCRIPT = path.join(__dirname, 'checks.js');
const skip = process.platform !== 'win32' && 'checks.cmd gira solo su Windows';

function mkdir() { return fs.mkdtempSync(path.join(os.tmpdir(), 'chk test ')); }

// Repo git finto con un file sorgente; script = corpo di checks.cmd o null.
function repo(script) {
  const root = mkdir();
  fs.mkdirSync(path.join(root, '.git'));
  fs.mkdirSync(path.join(root, 'src'));
  const file = path.join(root, 'src', 'main.js');
  fs.writeFileSync(file, '');
  if (script !== null) fs.writeFileSync(path.join(root, 'checks.cmd'), script);
  return { root, file };
}

function run(file, tool = 'Edit') {
  return spawnSync('node', [SCRIPT], {
    input: JSON.stringify({ hook_event_name: 'PostToolUse', tool_name: tool, tool_input: { file_path: file }, cwd: path.dirname(file) }),
    encoding: 'utf8',
  });
}

test('checks.cmd che fallisce -> uscita 2, output all\'LLM su stderr', { skip }, () => {
  const { file } = repo('@echo off\r\necho VIOLAZIONE %2\r\nexit /b 1\r\n');
  const r = run(file);
  assert.strictEqual(r.status, 2);
  assert.match(r.stderr, /VIOLAZIONE/);
  assert.match(r.stderr, /main\.js/);
});

test('checks.cmd che passa -> uscita 0, silenzio', { skip }, () => {
  const { file } = repo('@echo off\r\necho tutto ok\r\nexit /b 0\r\n');
  const r = run(file, 'Write');
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout + r.stderr, '');
});

// checks.cmd sopra la radice del repo: se l'hook lo lanciasse, scriverebbe il marcatore.
function trap(dir) {
  const marker = path.join(dir, 'lanciato.txt');
  fs.writeFileSync(path.join(dir, 'checks.cmd'), `@echo off\r\necho x> "${marker}"\r\nexit /b 1\r\n`);
  return marker;
}

test('repo senza checks.cmd -> uscita 0, niente lanciato', { skip }, () => {
  const outer = mkdir();
  const marker = trap(outer);
  const root = path.join(outer, 'repo');
  fs.mkdirSync(path.join(root, '.git'), { recursive: true });
  const file = path.join(root, 'main.js');
  fs.writeFileSync(file, '');
  const r = run(file);
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout + r.stderr, '');
  assert.ok(!fs.existsSync(marker));
});

test('file fuori da git -> uscita 0, niente lanciato', { skip }, () => {
  const dir = mkdir();
  const marker = trap(dir);
  const file = path.join(dir, 'main.js');
  fs.writeFileSync(file, '');
  const r = run(file);
  assert.strictEqual(r.status, 0);
  assert.ok(!fs.existsSync(marker));
});

test('evento senza file_path o JSON rotto -> uscita 0', () => {
  assert.strictEqual(spawnSync('node', [SCRIPT], { input: '{"tool_input":{}}' }).status, 0);
  assert.strictEqual(spawnSync('node', [SCRIPT], { input: 'non json' }).status, 0);
});

let tmpDir;
test.beforeEach(() => { tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chk-env-')); });

function runAgy(file, tool = 'edit_file', workspace = file ? path.dirname(file) : os.tmpdir(), extra = {}) {
  return spawnSync('node', [SCRIPT], {
    input: JSON.stringify({
      hookEventName: 'PostToolUse',
      conversationId: 'c1',
      workspacePaths: [workspace],
      toolCall: { id: 't1', name: tool, args: file === undefined ? {} : { Path: file } },
      ...extra,
    }),
    encoding: 'utf8',
    env: { ...process.env, TMPDIR: tmpDir, TEMP: tmpDir, TMP: tmpDir },
  });
}

test('Antigravity: checks.cmd che fallisce -> uscita 0, stdout {}, accodato per PreInvocation', { skip }, () => {
  const { file } = repo('@echo off\r\necho VIOLAZIONE %2\r\nexit /b 1\r\n');
  const r = runAgy(file);
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout, '{}');
  assert.strictEqual(r.stderr, '');
  const queued = JSON.parse(fs.readFileSync(path.join(tmpDir, 'matteo-agy-queue-c1.json'), 'utf8'));
  assert.strictEqual(queued.length, 1);
  assert.match(queued[0], /VIOLAZIONE/);
  assert.match(queued[0], /main\.js/);
});

test('Antigravity: checks.cmd che passa (write_file) -> uscita 0, stdout {}', { skip }, () => {
  const { file } = repo('@echo off\r\necho tutto ok\r\nexit /b 0\r\n');
  const r = runAgy(file, 'write_file');
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout, '{}');
  assert.strictEqual(r.stderr, '');
  assert.ok(!fs.existsSync(path.join(tmpDir, 'matteo-agy-queue-c1.json')));
});

test('Antigravity: repo senza checks.cmd o file fuori da git o Path mancante -> uscita 0, stdout {}', { skip }, () => {
  const outer = mkdir();
  const marker = trap(outer);
  const root = path.join(outer, 'repo');
  fs.mkdirSync(path.join(root, '.git'), { recursive: true });
  const inGit = path.join(root, 'main.js');
  fs.writeFileSync(inGit, '');
  const r1 = runAgy(inGit);
  assert.strictEqual(r1.status, 0);
  assert.strictEqual(r1.stdout, '{}');
  assert.strictEqual(r1.stderr, '');
  assert.ok(!fs.existsSync(marker));

  const outGit = path.join(mkdir(), 'main.js');
  fs.writeFileSync(outGit, '');
  const r2 = runAgy(outGit);
  assert.strictEqual(r2.status, 0);
  assert.strictEqual(r2.stdout, '{}');

  const r3 = runAgy(undefined);
  assert.strictEqual(r3.status, 0);
  assert.strictEqual(r3.stdout, '{}');
});

test('Antigravity: Path relativo risolto tramite workspacePaths[0]', { skip }, () => {
  const { root } = repo('@echo off\r\necho VIOLAZIONE %2\r\nexit /b 1\r\n');
  const r = runAgy(path.join('src', 'main.js'), 'edit_file', root);
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout, '{}');
  const queued = JSON.parse(fs.readFileSync(path.join(tmpDir, 'matteo-agy-queue-c1.json'), 'utf8'));
  assert.strictEqual(queued.length, 1);
  assert.match(queued[0], /VIOLAZIONE/);
  assert.match(queued[0], /main\.js/);
});

test('Antigravity: errore runtime imprevisto -> uscita 0, stdout {}', () => {
  const r = runAgy(path.join('src', 'main.js'), 'edit_file', 123);
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout, '{}');
});
