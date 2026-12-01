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
  const scripts = path.join(core, 'skills', 'coding-rules', 'scripts');
  fs.mkdirSync(scripts);
  fs.copyFileSync(path.join(__dirname, '..', 'skills', 'coding-rules', 'scripts', 'languages.json'), path.join(scripts, 'languages.json'));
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

// Copia delle regole nel repo: sync --check alla prima modifica e prima di code-review.
const SYNC = path.join(__dirname, '..', 'skills', 'coding-rules', 'scripts', 'sync.py');

function gitRepo() {
  const repo = mkdir();
  fs.mkdirSync(path.join(repo, '.git'));
  fs.mkdirSync(path.join(repo, 'PLC'));
  fs.writeFileSync(path.join(repo, 'PLC', 'FB_Motor.TcPOU'), '');
  return repo;
}
function syncWrite(repo) { execFileSync('python', [SYNC, repo]); }
function makeOld(repo) {
  const p = path.join(repo, 'CODING_STANDARDS.md');
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/versione: \S+/, 'versione: 0.0.0'));
}
function hook(event) { const out = run(event); return out ? JSON.parse(out) : null; }
const skill = (repo, name) => hook({ hook_event_name: 'PreToolUse', session_id: 'r', tool_name: 'Skill',
  tool_input: { skill: name }, cwd: repo });
const prompt = (repo, text) => hook({ hook_event_name: 'UserPromptSubmit', session_id: 'r', prompt: text, cwd: repo });

test('PreToolUse: prima modifica in un repo -> una riga con l esito di sync --check', () => {
  const repo = gitRepo();
  const ctx = edit(path.join(repo, 'PLC', 'FB_Motor.TcPOU'));
  const line = ctx.split('\n').filter(l => l.includes('sync --check'));
  assert.strictEqual(line.length, 1);
  assert.match(line[0], /CODING_STANDARDS\.md: mancante/);
});

test('PreToolUse: sync --check una volta sola per repo nella sessione', () => {
  const repo = gitRepo();
  edit(path.join(repo, 'PLC', 'FB_Motor.TcPOU'));
  fs.writeFileSync(path.join(repo, 'x.py'), '');
  assert.doesNotMatch(edit(path.join(repo, 'x.py')), /sync --check/);
});

test('PreToolUse: sync --check anche con coding-rules già caricata', () => {
  const repo = gitRepo();
  const t = path.join(mkdir(), 't.jsonl');
  fs.writeFileSync(t, '{"skill":"matteo-core:coding-rules"}\n');
  const ctx = edit(path.join(repo, 'PLC', 'FB_Motor.TcPOU'), 's5', t);
  assert.match(ctx, /sync --check/);
  assert.doesNotMatch(ctx, /^# Progettazione$/m);
});

test('code-review dal tool Skill: copia vecchia -> deny con motivo e azione', () => {
  const repo = gitRepo();
  syncWrite(repo);
  makeOld(repo);
  const out = skill(repo, 'mattpocock-skills:code-review').hookSpecificOutput;
  assert.strictEqual(out.permissionDecision, 'deny');
  assert.match(out.permissionDecisionReason, /CODING_STANDARDS\.md: vecchia/);
  assert.match(out.permissionDecisionReason, /sync\.py/);
  assert.strictEqual(out.additionalContext, undefined);
  assert.doesNotMatch(out.permissionDecisionReason, /progettazione/);
});

const CORE = path.join(__dirname, '..');
const BECKHOFF = path.join(CORE, '..', 'matteo-beckhoff');

test('code-review dal tool Skill: copia aggiornata -> percorsi assoluti dei file di progettazione', () => {
  const repo = gitRepo();
  syncWrite(repo);
  const out = skill(repo, 'mattpocock-skills:code-review').hookSpecificOutput;
  assert.strictEqual(out.hookEventName, 'PreToolUse');
  assert.strictEqual(out.permissionDecision, undefined);
  assert.match(out.additionalContext, /sotto-agente Standards/);
  const files = out.additionalContext.split('\n').filter(l => l.startsWith('- ')).map(l => l.slice(2));
  assert.deepStrictEqual(files, [
    path.join(CORE, 'skills', 'coding-rules', 'references', 'progettazione.md'),
    path.join(BECKHOFF, 'skills', 'twincat-st', 'references', 'progettazione-plc.md')]);
  files.forEach(f => assert.ok(path.isAbsolute(f) && fs.existsSync(f), f));
});

test('code-review con / e copia aggiornata -> stessi percorsi del tool Skill', () => {
  const repo = gitRepo();
  syncWrite(repo);
  const out = prompt(repo, '/mattpocock-skills:code-review HEAD~3').hookSpecificOutput;
  assert.strictEqual(out.hookEventName, 'UserPromptSubmit');
  assert.strictEqual(out.additionalContext, skill(repo, 'mattpocock-skills:code-review').hookSpecificOutput.additionalContext);
});

test('code-review con copia aggiornata e linguaggio senza review -> riga RIFERIMENTO MANCANTE di sync', () => {
  const repo = gitRepo();
  fs.writeFileSync(path.join(repo, 'export.py'), '');
  syncWrite(repo);
  const out = skill(repo, 'mattpocock-skills:code-review').hookSpecificOutput;
  assert.strictEqual(out.permissionDecision, undefined);
  assert.match(out.additionalContext, /sotto-agente Standards/);
  assert.match(out.additionalContext, /RIFERIMENTO MANCANTE: review-python\.md \(cercato da coding-rules\/scripts\/sync\.py\)/);
});

test('code-review in cache senza matteo-beckhoff -> RIFERIMENTO MANCANTE per il file PLC', () => {
  const script = cacheLayout([]);
  const core = path.join(path.dirname(script), '..');
  const scripts = path.join(core, 'skills', 'coding-rules', 'scripts');
  fs.copyFileSync(SYNC, path.join(scripts, 'sync.py'));
  fs.writeFileSync(path.join(core, 'skills', 'coding-rules', 'references', 'review.md'), '# Review\n');
  fs.mkdirSync(path.join(core, '.claude-plugin'));
  fs.writeFileSync(path.join(core, '.claude-plugin', 'plugin.json'), '{"name":"matteo-core","version":"1.5.0"}');
  const repo = gitRepo();
  execFileSync('python', [path.join(scripts, 'sync.py'), repo]);
  const out = JSON.parse(execFileSync('node', [script], { encoding: 'utf8', input: JSON.stringify({
    hook_event_name: 'PreToolUse', session_id: 'c', tool_name: 'Skill', tool_input: { skill: 'code-review' }, cwd: repo }) }));
  const ctx = out.hookSpecificOutput.additionalContext;
  assert.ok(ctx.includes(`- ${path.join(core, 'skills', 'coding-rules', 'references', 'progettazione.md')}`), ctx);
  assert.match(ctx, /- RIFERIMENTO MANCANTE: matteo-beckhoff:twincat-st\/progettazione-plc\.md \(cercato da hook coding-rules di matteo-core\)/);
});

test('altra skill dal tool Skill -> niente', () => {
  const repo = gitRepo();
  assert.strictEqual(skill(repo, 'mattpocock-skills:tdd'), null);
});

test('code-review scritto da Matteo con / -> il controllo scatta e blocca', () => {
  const repo = gitRepo();
  const out = prompt(repo, '/mattpocock-skills:code-review HEAD~3');
  assert.strictEqual(out.decision, 'block');
  assert.match(out.reason, /CODING_STANDARDS\.md: mancante/);
  syncWrite(repo);
  assert.strictEqual(prompt(repo, '/code-review').decision, undefined);
});

test('prompt normale -> niente', () => {
  const repo = gitRepo();
  assert.strictEqual(prompt(repo, 'fai la code-review dopo'), null);
});

test('code-review con CODING_STANDARDS.md senza marcatori -> deny, non sovrascrivere', () => {
  const repo = gitRepo();
  fs.writeFileSync(path.join(repo, 'CODING_STANDARDS.md'), '# scritto a mano\n');
  const out = skill(repo, 'code-review').hookSpecificOutput;
  assert.strictEqual(out.permissionDecision, 'deny');
  assert.match(out.permissionDecisionReason, /senza marcatori.*Non sovrascrivere/);
});

test('code-review fuori da un repo git -> niente', () => {
  assert.strictEqual(skill(mkdir(), 'code-review'), null);
});

test('SessionStart rileva TwinCAT oltre 4 livelli e da .tsproj', () => {
  const deep = mkdir();
  const sub = path.join(deep, 'Sol', 'Proj', 'PLC', 'POUs', 'Unit', 'Sub');
  fs.mkdirSync(sub, { recursive: true });
  fs.writeFileSync(path.join(sub, 'FB_Deep.TcPOU'), '');
  assert.match(run({ hook_event_name: 'SessionStart', cwd: deep }), /twincat-st/);

  const proj = mkdir();
  fs.writeFileSync(path.join(proj, 'Machine.tsproj'), '');
  assert.match(run({ hook_event_name: 'SessionStart', cwd: proj }), /twincat-st/);
});

function agyEdit(file, conversationId = 'agy-1', workspace = path.dirname(file), tool = 'edit_file') {
  return hook({
    hookEventName: 'PreToolUse',
    conversationId,
    workspacePaths: [workspace],
    toolCall: { id: 'tc1', name: tool, args: { Path: file } },
  });
}

const agyPrompt = (workspace, text) => hook({
  hookEventName: 'PreInvocation',
  conversationId: 'agy-r',
  workspacePaths: [workspace],
  lastUserInput: text,
});

test('Antigravity SessionStart: cartella con codice TwinCAT -> injectSteps systemMessage', () => {
  const ws = mkdir();
  fs.mkdirSync(path.join(ws, 'PLC'), { recursive: true });
  fs.writeFileSync(path.join(ws, 'PLC', 'FB_Motor.TcPOU'), '');
  const out = hook({ hookEventName: 'SessionStart', conversationId: 'a1', workspacePaths: [ws] });
  assert.strictEqual(out.injectSteps.length, 1);
  const msg = out.injectSteps[0].systemMessage.systemMessage;
  assert.match(msg, /twincat-st/);
  assert.match(msg, /coding-rules/);
});

test('Antigravity SessionStart: cartella senza codice -> {}', () => {
  const ws = mkdir();
  fs.writeFileSync(path.join(ws, 'note.md'), '# note');
  assert.deepStrictEqual(hook({ hookEventName: 'SessionStart', conversationId: 'a1', workspacePaths: [ws] }), {});
});

test('Antigravity PreToolUse: prima modifica in repo git -> allow + reason con progettazione e sync --check', () => {
  const repo = gitRepo();
  const out = agyEdit(path.join(repo, 'PLC', 'FB_Motor.TcPOU'), 'agy-first', repo);
  assert.strictEqual(out.decision, 'allow');
  assert.match(out.reason, /^# Progettazione$/m);
  assert.match(out.reason, /# Progettazione PLC/);
  assert.match(out.reason, /CODING_STANDARDS\.md: mancante/);
});

test('Antigravity PreToolUse: seconda modifica nella stessa conversazione -> allow senza reason', () => {
  const repo = gitRepo();
  agyEdit(path.join(repo, 'PLC', 'FB_Motor.TcPOU'), 'agy-second', repo);
  const out = agyEdit(path.join(repo, 'PLC', 'FB_Valve.TcPOU'), 'agy-second', repo, 'write_file');
  assert.deepStrictEqual(out, { decision: 'allow' });
});

test('Antigravity PreToolUse: file .md -> allow senza reason e non consuma la prima volta', () => {
  const outMd = agyEdit('C:/repo/README.md', 'agy-md', 'C:/repo');
  assert.deepStrictEqual(outMd, { decision: 'allow' });
  const outPy = agyEdit('C:/repo/main.py', 'agy-md', 'C:/repo');
  assert.strictEqual(outPy.decision, 'allow');
  assert.match(outPy.reason, /^# Progettazione$/m);
});

test('Antigravity PreInvocation: /code-review con copia mancante -> errorMessage + terminate', () => {
  const repo = gitRepo();
  const out = agyPrompt(repo, '/code-review');
  assert.strictEqual(out.terminationBehavior, 'terminate');
  assert.match(out.injectSteps[0].errorMessage.userMessage, /CODING_STANDARDS\.md: mancante/);
});

test('Antigravity PreInvocation: /code-review con copia aggiornata -> injectSteps con percorsi assoluti', () => {
  const repo = gitRepo();
  syncWrite(repo);
  const out = agyPrompt(repo, '/mattpocock-skills:code-review HEAD~1');
  assert.strictEqual(out.terminationBehavior, undefined);
  const msg = out.injectSteps[0].systemMessage.systemMessage;
  assert.match(msg, /sotto-agente Standards/);
  const files = msg.split('\n').filter(l => l.startsWith('- ')).map(l => l.slice(2));
  assert.deepStrictEqual(files, [
    path.join(CORE, 'skills', 'coding-rules', 'references', 'progettazione.md'),
    path.join(BECKHOFF, 'skills', 'twincat-st', 'references', 'progettazione-plc.md'),
  ]);
});

test('Antigravity PreInvocation: prompt normale, altra slash skill o fuori da git -> {}', () => {
  const repo = gitRepo();
  assert.deepStrictEqual(agyPrompt(repo, 'fai la code-review dopo'), {});
  assert.deepStrictEqual(agyPrompt(repo, '/tdd'), {});
  assert.deepStrictEqual(agyPrompt(mkdir(), '/code-review'), {});
});
