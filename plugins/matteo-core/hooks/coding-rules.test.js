// Test degli hook di attivazione di coding-rules: `node --test hooks/coding-rules.test.js`.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');

const SCRIPT = path.join(__dirname, 'coding-rules.js');

function run(event) {
  return execFileSync('node', [SCRIPT], {
    input: JSON.stringify(event),
    encoding: 'utf8',
    env: { ...process.env, TMPDIR: tmp(), TEMP: tmp(), TMP: tmp() },
  });
}

let stateDir;
function tmp() { return stateDir; }
function mkdir() { return fs.mkdtempSync(path.join(os.tmpdir(), 'cr-test-')); }
test.beforeEach(() => { stateDir = mkdir(); });

test('SessionStart: cartella con codice TwinCAT -> una riga con il linguaggio', () => {
  const cwd = mkdir();
  fs.mkdirSync(path.join(cwd, 'PLC', 'POUs'), { recursive: true });
  fs.writeFileSync(path.join(cwd, 'PLC', 'POUs', 'FB_Motor.TcPOU'), '');
  const out = run({ hook_event_name: 'SessionStart', cwd, session_id: 's1' });
  assert.strictEqual(out.trim().split('\n').length, 1);
  assert.match(out, /twincat-st/);
  assert.match(out, /coding-rules/);
});

test('SessionStart: cartella senza codice -> niente', () => {
  const cwd = mkdir();
  fs.writeFileSync(path.join(cwd, 'note.md'), '# note');
  assert.strictEqual(run({ hook_event_name: 'SessionStart', cwd, session_id: 's1' }), '');
});

test('SessionStart: codice solo dentro node_modules o .git -> niente', () => {
  const cwd = mkdir();
  fs.mkdirSync(path.join(cwd, 'node_modules', 'x'), { recursive: true });
  fs.writeFileSync(path.join(cwd, 'node_modules', 'x', 'index.js'), '');
  assert.strictEqual(run({ hook_event_name: 'SessionStart', cwd, session_id: 's1' }), '');
});

function edit(file, session = 's2', transcript) {
  const out = run({
    hook_event_name: 'PreToolUse', session_id: session, tool_name: 'Edit',
    tool_input: { file_path: file }, transcript_path: transcript, cwd: path.dirname(file),
  });
  return out ? JSON.parse(out).hookSpecificOutput.additionalContext : '';
}

test('PreToolUse: prima modifica di un file di codice -> progettazione generale e PLC', () => {
  const ctx = edit('C:/repo/PLC/FB_Motor.TcPOU');
  assert.match(ctx, /^# Progettazione$/m);
  assert.match(ctx, /# Progettazione PLC/);
});

test('PreToolUse: seconda modifica nella stessa sessione -> niente', () => {
  edit('C:/repo/PLC/FB_Motor.TcPOU');
  assert.strictEqual(edit('C:/repo/PLC/FB_Valve.TcPOU'), '');
});

test('PreToolUse: altra sessione -> inserisce di nuovo', () => {
  edit('C:/repo/PLC/FB_Motor.TcPOU', 'a');
  assert.match(edit('C:/repo/PLC/FB_Motor.TcPOU', 'b'), /^# Progettazione$/m);
});

test('PreToolUse: file .md -> niente e non consuma la prima volta', () => {
  assert.strictEqual(edit('C:/repo/README.md'), '');
  assert.match(edit('C:/repo/main.py'), /^# Progettazione$/m);
});

test('PreToolUse: linguaggio senza file di progettazione -> solo la generale', () => {
  const ctx = edit('C:/repo/main.py');
  assert.match(ctx, /^# Progettazione$/m);
  assert.doesNotMatch(ctx, /# Progettazione PLC/);
});

test('PreToolUse: dopo Python, il primo file TwinCAT aggiunge solo il file PLC', () => {
  edit('C:/repo/main.py');
  const ctx = edit('C:/repo/PLC/FB_Motor.TcPOU');
  assert.match(ctx, /# Progettazione PLC/);
  assert.doesNotMatch(ctx, /^# Progettazione$/m);
});

test('PreToolUse: coding-rules già caricata nel transcript -> niente', () => {
  const t = path.join(mkdir(), 't.jsonl');
  fs.writeFileSync(t, JSON.stringify({ message: { content: [
    { type: 'tool_use', name: 'Skill', input: { skill: 'matteo-core:coding-rules' } }] } }) + '\n');
  assert.strictEqual(edit('C:/repo/PLC/FB_Motor.TcPOU', 's3', t), '');
});

test('PreToolUse: coding-rules lanciata come comando / -> niente', () => {
  const t = path.join(mkdir(), 't.jsonl');
  fs.writeFileSync(t, JSON.stringify({ message: { content:
    '<command-name>/matteo-core:coding-rules</command-name>' } }) + '\n');
  assert.strictEqual(edit('C:/repo/PLC/FB_Motor.TcPOU', 's4', t), '');
});

// Layout della cache dei plugin: <marketplace>/<plugin>/<versione>/...
function cacheLayout(beckhoffVersions) {
  const mk = mkdir();
  const core = path.join(mk, 'matteo-core', '1.5.0');
  fs.mkdirSync(path.join(core, 'hooks'), { recursive: true });
  fs.copyFileSync(SCRIPT, path.join(core, 'hooks', 'coding-rules.js'));
  const refs = path.join(core, 'skills', 'coding-rules', 'references');
  fs.mkdirSync(refs, { recursive: true });
  fs.writeFileSync(path.join(refs, 'progettazione.md'), '# Progettazione\n');
  for (const v of beckhoffVersions) {
    const d = path.join(mk, 'matteo-beckhoff', v, 'skills', 'twincat-st', 'references');
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, 'progettazione-plc.md'), `# Progettazione PLC ${v}\n`);
  }
  return path.join(core, 'hooks', 'coding-rules.js');
}

function editWith(script) {
  const out = execFileSync('node', [script], { encoding: 'utf8', env: { ...process.env, TMPDIR: tmp(), TEMP: tmp(), TMP: tmp() },
    input: JSON.stringify({ hook_event_name: 'PreToolUse', session_id: 'c', tool_name: 'Write', tool_input: { file_path: 'C:/r/FB_A.TcPOU' } }) });
  return JSON.parse(out).hookSpecificOutput.additionalContext;
}

test('PreToolUse in cache: prende il file PLC della versione più alta di matteo-beckhoff', () => {
  assert.match(editWith(cacheLayout(['1.9.0', '1.10.0'])), /# Progettazione PLC 1\.10\.0/);
});

test('PreToolUse in cache senza matteo-beckhoff -> RIFERIMENTO MANCANTE', () => {
  assert.match(editWith(cacheLayout([])), /RIFERIMENTO MANCANTE: progettazione-plc\.md/);
});
