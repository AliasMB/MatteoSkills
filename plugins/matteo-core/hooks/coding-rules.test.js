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
    env: hookEnv(),
  });
}
function hookEnv() {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  return { ...env, TMPDIR: tmp(), TEMP: tmp(), TMP: tmp(), GIT_CONFIG_GLOBAL: path.join(tmp(), 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1' };
}

let stateDir;
function tmp() { return stateDir; }
function mkdir() { return fs.mkdtempSync(path.join(os.tmpdir(), 'cr-test-')); }
test.beforeEach(() => { stateDir = mkdir(); });

test('SessionStart: cartella con codice TwinCAT -> una riga con il linguaggio', () => {
  const cwd = mkdir();
  fs.mkdirSync(path.join(cwd, 'PLC', 'POUs'), { recursive: true });
  fs.writeFileSync(path.join(cwd, 'PLC', 'POUs', 'FB_Motor.TcPOU'), '');
  const out = JSON.parse(run({ hook_event_name: 'SessionStart', cwd, session_id: 's1' })).hookSpecificOutput.additionalContext;
  assert.strictEqual(out.split('\n').filter(l => l.includes('coding-rules')).length, 1);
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

const CORE = path.join(__dirname, '..');
const BECKHOFF = path.join(CORE, '..', 'matteo-beckhoff');
const GENERAL = path.join(CORE, 'skills', 'coding-rules', 'references', 'progettazione.md');
const PLC = path.join(BECKHOFF, 'skills', 'twincat-st', 'references', 'progettazione-plc.md');

function editRaw(file, { session = 's2', agent, tool = 'Edit', transcript } = {}) {
  return hook({ hook_event_name: 'PreToolUse', session_id: session, agent_id: agent, tool_name: tool,
    tool_input: { file_path: file }, transcript_path: transcript, cwd: path.dirname(file) });
}
// Motivo del blocco, oppure '' se la modifica passa.
function denied(file, opts) {
  const o = editRaw(file, opts);
  return (o && o.hookSpecificOutput && o.hookSpecificOutput.permissionDecision === 'deny')
    ? o.hookSpecificOutput.permissionDecisionReason : '';
}
function read(file, { session = 's2', agent, ...input } = {}) {
  return hook({ hook_event_name: 'PostToolUse', session_id: session, agent_id: agent, tool_name: 'Read',
    tool_input: { file_path: file, ...input } });
}

test('prima modifica di codice -> negata con mappa e percorsi, senza testo delle regole', () => {
  for (const tool of ['Edit', 'Write', 'MultiEdit']) {
    const msg = denied('C:/repo/PLC/FB_Motor.TcPOU', { tool, session: tool });
    assert.ok(msg.includes(GENERAL) && msg.includes(PLC), msg);
    assert.match(msg, /\| Livello \| Fase \|/);
    assert.doesNotMatch(msg, /^# Progettazione/m);
  }
});

test('sblocco solo dopo la lettura di tutti i file', () => {
  const f = 'C:/repo/PLC/FB_Motor.TcPOU';
  read(GENERAL);
  const msg = denied(f);
  assert.ok(msg.includes(PLC) && !msg.includes(GENERAL), msg);
  read(PLC);
  assert.strictEqual(denied(f), '');
});

test('senza lettura la modifica resta bloccata', () => {
  denied('C:/repo/main.py');
  assert.ok(denied('C:/repo/main.py').includes(GENERAL));
});

test('lettura parziale, da shell o della sola skill -> non sblocca', () => {
  read(GENERAL, { offset: 1 });
  read(GENERAL, { limit: 10 });
  read(path.join(CORE, 'skills', 'coding-rules', 'SKILL.md'));
  hook({ hook_event_name: 'PostToolUse', session_id: 's2', tool_name: 'Bash', tool_input: { command: `cat "${GENERAL}"` } });
  assert.ok(denied('C:/repo/main.py'));
});

test('coding-rules già caricata nel transcript -> blocca comunque', () => {
  const t = path.join(mkdir(), 't.jsonl');
  fs.writeFileSync(t, '{"skill":"matteo-core:coding-rules"}\n<command-name>/matteo-core:coding-rules</command-name>\n');
  assert.ok(denied('C:/repo/main.py', { transcript: t }));
});

test('agenti diversi nella stessa sessione: ognuno fermato e sbloccato da solo', () => {
  const f = 'C:/repo/main.py';
  read(GENERAL);
  assert.strictEqual(denied(f), '');
  assert.ok(denied(f, { agent: 'a1' }));
  read(GENERAL, { agent: 'a1' });
  assert.strictEqual(denied(f, { agent: 'a1' }), '');
  assert.ok(denied(f, { agent: 'a2' }));
  read(GENERAL, { agent: 'b1', session: 'altra' });
  assert.ok(denied(f, { session: 'altra' }));
});

test('altra sessione -> blocca di nuovo', () => {
  read(GENERAL, { session: 'a' });
  assert.ok(denied('C:/repo/main.py', { session: 'b' }));
});

test('file .md -> passa', () => {
  assert.strictEqual(editRaw('C:/repo/README.md'), null);
});

test('linguaggio senza regole proprie -> solo la generale; secondo linguaggio -> solo il suo file', () => {
  const msg = denied('C:/repo/main.py');
  assert.ok(msg.includes(GENERAL) && !msg.includes(PLC), msg);
  read(GENERAL);
  const plc = denied('C:/repo/PLC/FB_Motor.TcPOU');
  assert.ok(plc.includes(PLC) && !plc.includes(GENERAL), plc);
});

test('percorso con maiuscole e barre diverse, o di un altra versione del plugin -> riconosciuto', () => {
  read(GENERAL.toUpperCase().replace(/\\/g, '/'), { session: 'x' });
  assert.strictEqual(denied('C:/repo/main.py', { session: 'x' }), '');
  read('C:\\cache\\matteo-skills\\matteo-core\\1.2.3\\skills\\coding-rules\\references\\progettazione.md', { session: 'y' });
  assert.strictEqual(denied('C:/repo/main.py', { session: 'y' }), '');
  read('C:/altro/skills/coding-rules/references/progettazione.md', { session: 'z' });
  assert.ok(denied('C:/repo/main.py', { session: 'z' }));
});

test('letture in parallelo -> nessuna persa', async () => {
  const { spawn } = require('child_process');
  await Promise.all([GENERAL, PLC].map(f => new Promise(done => {
    const c = spawn('node', [SCRIPT], { env: hookEnv(), stdio: ['pipe', 'ignore', 'ignore'] });
    c.on('exit', done);
    c.stdin.end(JSON.stringify({ hook_event_name: 'PostToolUse', session_id: 's2', tool_name: 'Read', tool_input: { file_path: f } }));
  })));
  assert.strictEqual(denied('C:/repo/PLC/FB_Motor.TcPOU'), '');
});

test('stato non scrivibile -> la modifica passa', () => {
  fs.writeFileSync(path.join(tmp(), 'matteo-coding-rules-s2'), '');
  assert.strictEqual(denied('C:/repo/main.py'), '');
});

test('SubagentStart: una riga con codice, niente senza', () => {
  const ev = { hook_event_name: 'SubagentStart', session_id: 's', agent_id: 'a' };
  const out = hook({ ...ev, cwd: gitRepo() }).hookSpecificOutput;
  assert.strictEqual(out.hookEventName, 'SubagentStart');
  assert.strictEqual(out.additionalContext.split('\n').length, 1);
  assert.ok(out.additionalContext.includes(path.join(CORE, 'skills', 'coding-rules', 'SKILL.md')));
  assert.strictEqual(hook({ ...ev, cwd: mkdir() }), null);
});

test('compattazione: avviso con i file da rileggere, stato intatto', () => {
  read(GENERAL);
  const ev = { hook_event_name: 'SessionStart', session_id: 's2', cwd: mkdir() };
  const ctx = hook({ ...ev, source: 'compact' }).hookSpecificOutput.additionalContext;
  assert.match(ctx, /Matteo.*compatta/);
  assert.ok(ctx.includes(GENERAL) && !ctx.includes(PLC));
  assert.strictEqual(denied('C:/repo/main.py'), '');
  assert.strictEqual(hook({ ...ev, source: 'startup' }), null);
});

// Layout della cache dei plugin: <marketplace>/<plugin>/<versione>/...
function cacheLayout(beckhoffVersions) {
  const mk = mkdir();
  const core = path.join(mk, 'matteo-core', '1.5.0');
  fs.mkdirSync(path.join(core, 'hooks'), { recursive: true });
  fs.copyFileSync(SCRIPT, path.join(core, 'hooks', 'coding-rules.js'));
  fs.copyFileSync(path.join(__dirname, 'agy.js'), path.join(core, 'hooks', 'agy.js'));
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
  const out = execFileSync('node', [script], { encoding: 'utf8', env: hookEnv(),
    input: JSON.stringify({ hook_event_name: 'PreToolUse', session_id: 'c', tool_name: 'Write', tool_input: { file_path: 'C:/r/FB_A.TcPOU' } }) });
  return out ? JSON.parse(out).hookSpecificOutput : {};
}

test('in cache: indica il file PLC della versione più alta di matteo-beckhoff', () => {
  assert.match(editWith(cacheLayout(['1.9.0', '1.10.0'])).permissionDecisionReason, /1\.10\.0.*progettazione-plc\.md/);
});

test('in cache senza matteo-beckhoff -> RIFERIMENTO MANCANTE, nessun blocco per quel file', () => {
  const script = cacheLayout([]);
  assert.match(editWith(script).permissionDecisionReason, /RIFERIMENTO MANCANTE: progettazione-plc\.md/);
  read(path.join(path.dirname(script), '..', 'skills', 'coding-rules', 'references', 'progettazione.md'), { session: 'c' });
  assert.strictEqual(editWith(script).permissionDecision, undefined);
});

test('tutti i file di regole mancanti -> avviso senza blocco', () => {
  const script = cacheLayout([]);
  fs.unlinkSync(path.join(path.dirname(script), '..', 'skills', 'coding-rules', 'references', 'progettazione.md'));
  const out = editWith(script);
  assert.strictEqual(out.permissionDecision, undefined);
  assert.match(out.additionalContext, /RIFERIMENTO MANCANTE: progettazione\.md/);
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
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/skill: \S+/, 'skill: altra:skill'));
}
function hook(event) { const out = run(event); return out ? JSON.parse(out) : null; }
const skill = (repo, name, args) => hook({ hook_event_name: 'PreToolUse', session_id: 'r', tool_name: 'Skill',
  tool_input: { skill: name, args }, cwd: repo });
const prompt = (repo, text) => hook({ hook_event_name: 'UserPromptSubmit', session_id: 'r', prompt: text, cwd: repo });

test('prima modifica in un repo -> esito di sync --check nel messaggio di blocco, una volta per agente', () => {
  const repo = gitRepo();
  const f = path.join(repo, 'PLC', 'FB_Motor.TcPOU');
  const line = denied(f).split('\n').filter(l => l.includes('sync --check'));
  assert.strictEqual(line.length, 1);
  assert.match(line[0], /CODING_STANDARDS\.md: mancante/);
  assert.doesNotMatch(denied(f), /sync --check/);
  assert.match(denied(f, { agent: 'a1' }), /sync --check/);
});

test('regole già lette, primo file di un repo -> passa e riporta sync --check', () => {
  const repo = gitRepo();
  read(GENERAL);
  read(PLC);
  const out = editRaw(path.join(repo, 'PLC', 'FB_Motor.TcPOU')).hookSpecificOutput;
  assert.strictEqual(out.permissionDecision, undefined);
  assert.match(out.additionalContext, /sync --check/);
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
    hook_event_name: 'PreToolUse', session_id: 'c', tool_name: 'Skill', tool_input: { skill: 'mattpocock-skills:code-review' }, cwd: repo }) }));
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
  assert.strictEqual(prompt(repo, '/mattpocock-skills:code-review').decision, undefined);
});

test('prompt normale -> niente', () => {
  const repo = gitRepo();
  assert.strictEqual(prompt(repo, 'fai la code-review dopo'), null);
});

test('code-review con CODING_STANDARDS.md senza marcatori -> deny, non sovrascrivere', () => {
  const repo = gitRepo();
  fs.writeFileSync(path.join(repo, 'CODING_STANDARDS.md'), '# scritto a mano\n');
  const out = skill(repo, 'mattpocock-skills:code-review').hookSpecificOutput;
  assert.strictEqual(out.permissionDecision, 'deny');
  assert.match(out.permissionDecisionReason, /senza marcatori.*Non sovrascrivere/);
});

test('code-review di Claude Code -> bloccata anche con copia aggiornata, indica mattpocock-skills', () => {
  const repo = gitRepo();
  syncWrite(repo);
  const out = skill(repo, 'code-review').hookSpecificOutput;
  assert.strictEqual(out.permissionDecision, 'deny');
  assert.match(out.permissionDecisionReason, /mattpocock-skills:code-review/);
  const p = prompt(repo, '/code-review high');
  assert.strictEqual(p.decision, 'block');
  assert.match(p.reason, /mattpocock-skills:code-review/);
});

test('code-review di Claude Code fuori da un repo git -> bloccata', () => {
  assert.strictEqual(skill(mkdir(), 'code-review').hookSpecificOutput.permissionDecision, 'deny');
});

// Le tre forme della review: tool Skill, comando / di Claude, /code-review di Antigravity. Testo del blocco o ''.
const reviews = {
  skill: (cwd, args) => { const o = skill(cwd, 'mattpocock-skills:code-review', args).hookSpecificOutput;
    return o.permissionDecision === 'deny' ? o.permissionDecisionReason : ''; },
  slash: (cwd, args) => { const o = prompt(cwd, `/mattpocock-skills:code-review ${args || ''}`);
    return o.decision === 'block' ? o.reason : ''; },
  agy: (cwd, args) => { const o = agyPrompt(cwd, `/code-review ${args || ''}`);
    return o.terminationBehavior === 'terminate' ? o.injectSteps[0].errorMessage.userMessage : ''; },
};
for (const [form, review] of Object.entries(reviews)) {
  test(`review (${form}): repo negli argomenti, da cartella git e non git -> controlla il repo indicato`, () => {
    const good = gitRepo();
    syncWrite(good);
    const bad = gitRepo();
    for (const cwd of [mkdir(), bad]) {
      assert.strictEqual(review(cwd, good), '');
      assert.strictEqual(review(cwd, `HEAD~3 "${good}"`), '');
      assert.strictEqual(review(cwd, path.join(good, 'PLC', 'FB_Motor.TcPOU').replace(/\\/g, '/')), '');
    }
    assert.match(review(good, `main ${bad}`), /CODING_STANDARDS\.md: mancante/);
  });

  test(`review (${form}): percorso con spazi senza virgolette e percorso relativo`, () => {
    const base = mkdir();
    const repo = path.join(base, '370 - LINEA PIANI');
    fs.mkdirSync(path.join(repo, '.git'), { recursive: true });
    assert.match(review(mkdir(), `${repo} rispetto a main`), /CODING_STANDARDS\.md: mancante/);
    fs.renameSync(repo, path.join(base, 'repo'));
    assert.match(review(base, 'repo HEAD~1'), /CODING_STANDARDS\.md: mancante/);
    assert.match(review(base, './repo'), /CODING_STANDARDS\.md: mancante/);
  });

  test(`review (${form}): senza argomenti o con soli riferimenti git -> repo della cartella`, () => {
    const good = gitRepo();
    syncWrite(good);
    for (const a of ['', 'HEAD~3', 'feat/x', 'main..HEAD', 'https://github.com/a/b/issues/1', 'review /implement'])
      assert.strictEqual(review(good, a), '', a);
  });

  test(`review (${form}): repo non trovato o ambiguo -> blocco con istruzione per rilanciare`, () => {
    const good = gitRepo();
    syncWrite(good);
    const other = gitRepo();
    const cases = [[mkdir(), ''], [mkdir(), 'HEAD~3'], [good, mkdir()], [good, path.join(os.tmpdir(), 'non-esiste-cr')], [mkdir(), `${good} ${other}`],
      [good, `"${path.join(os.tmpdir(), 'non-esiste-cr')}" ${path.join(good, 'PLC')}`]];
    for (const [cwd, a] of cases) assert.match(review(cwd, a), /percorso del repo negli argomenti/, a);
  });

  test(`review (${form}): spec fuori da un repo insieme al repo -> vale il repo`, () => {
    const good = gitRepo();
    syncWrite(good);
    const spec = path.join(mkdir(), 'spec.md');
    fs.writeFileSync(spec, '');
    assert.strictEqual(review(mkdir(), `${good} spec ${spec}`), '');
  });
}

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

const agyPrompt = (workspace, text, invocationNum = 0, conversationId = 'agy-r') => hook({
  hookEventName: 'PreInvocation',
  conversationId,
  workspacePaths: [workspace],
  lastUserInput: text,
  invocationNum,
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

test('Antigravity PreToolUse: prima modifica in repo git -> allow e consegna via PreInvocation', () => {
  const repo = gitRepo();
  const out = agyEdit(path.join(repo, 'PLC', 'FB_Motor.TcPOU'), 'agy-first', repo);
  assert.deepStrictEqual(out, { decision: 'allow' });
  const inv = agyPrompt(repo, '', 1, 'agy-first');
  const msg = inv.injectSteps[0].systemMessage.systemMessage;
  assert.match(msg, /^# Progettazione$/m);
  assert.match(msg, /# Progettazione PLC/);
  assert.match(msg, /CODING_STANDARDS\.md: mancante/);
  assert.deepStrictEqual(agyPrompt(repo, '', 2, 'agy-first'), {});
});

test('Antigravity PreToolUse: seconda modifica nella stessa conversazione -> allow e niente in coda', () => {
  const repo = gitRepo();
  agyEdit(path.join(repo, 'PLC', 'FB_Motor.TcPOU'), 'agy-second', repo);
  agyPrompt(repo, '', 1, 'agy-second');
  const out = agyEdit(path.join(repo, 'PLC', 'FB_Valve.TcPOU'), 'agy-second', repo, 'write_file');
  assert.deepStrictEqual(out, { decision: 'allow' });
  assert.deepStrictEqual(agyPrompt(repo, '', 2, 'agy-second'), {});
});

test('Antigravity PreToolUse: file .md -> allow senza coda e non consuma la prima volta', () => {
  const outMd = agyEdit('C:/repo/README.md', 'agy-md', 'C:/repo');
  assert.deepStrictEqual(outMd, { decision: 'allow' });
  assert.deepStrictEqual(agyPrompt('C:/repo', '', 1, 'agy-md'), {});
  const outPy = agyEdit('C:/repo/main.py', 'agy-md', 'C:/repo');
  assert.deepStrictEqual(outPy, { decision: 'allow' });
  const msg = agyPrompt('C:/repo', '', 2, 'agy-md').injectSteps[0].systemMessage.systemMessage;
  assert.match(msg, /^# Progettazione$/m);
});

test('Antigravity PreInvocation: drena messaggi accodati da checks.js una sola volta', () => {
  const repo = gitRepo();
  fs.writeFileSync(path.join(tmp(), 'matteo-agy-queue-agy-chk.json'), JSON.stringify(['checks.cmd fallito su FB_Motor.TcPOU']));
  const first = agyPrompt(repo, 'continua', 1, 'agy-chk');
  assert.strictEqual(first.injectSteps[0].systemMessage.systemMessage, 'checks.cmd fallito su FB_Motor.TcPOU');
  assert.deepStrictEqual(agyPrompt(repo, 'continua', 2, 'agy-chk'), {});
});

test('Antigravity PreInvocation: invocationNum > 0 su /code-review non rilancia sync --check', () => {
  const repo = gitRepo();
  assert.deepStrictEqual(agyPrompt(repo, '/code-review', 1, 'agy-inv1'), {});
});

test('Antigravity catch: su errore interno emette allow su PreToolUse e {} altrove', () => {
  fs.writeFileSync(path.join(tmp(), 'matteo-coding-rules-agy-err'), '');
  const pre = agyEdit('C:/repo/main.py', 'agy-err', 'C:/repo');
  assert.deepStrictEqual(pre, { decision: 'allow' });
  const inv = hook({
    hookEventName: 'PreInvocation',
    conversationId: 'agy-err',
    workspacePaths: [123],
    lastUserInput: '/code-review',
    invocationNum: 0,
  });
  assert.deepStrictEqual(inv, {});
});

test('Antigravity PreInvocation: /code-review con copia mancante -> errorMessage + terminate', () => {
  const repo = gitRepo();
  const out = agyPrompt(repo, '/code-review');
  assert.strictEqual(out.terminationBehavior, 'terminate');
  assert.match(out.injectSteps[0].errorMessage.userMessage, /CODING_STANDARDS\.md: mancante/);
});

test('Antigravity PreInvocation: /code-review senza prefisso con copia aggiornata -> procede e passa i percorsi', () => {
  const repo = gitRepo();
  syncWrite(repo);
  const out = agyPrompt(repo, '/code-review HEAD~1');
  assert.strictEqual(out.terminationBehavior, undefined);
  const msg = out.injectSteps[0].systemMessage.systemMessage;
  assert.match(msg, /sotto-agente Standards/);
  const files = msg.split('\n').filter(l => l.startsWith('- ')).map(l => l.slice(2));
  assert.deepStrictEqual(files, [
    path.join(CORE, 'skills', 'coding-rules', 'references', 'progettazione.md'),
    path.join(BECKHOFF, 'skills', 'twincat-st', 'references', 'progettazione-plc.md'),
  ]);
});

test('Antigravity PreInvocation: /mattpocock-skills:code-review con copia aggiornata -> injectSteps con percorsi assoluti', () => {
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

test('Antigravity PreInvocation: prompt normale o altra slash skill -> {}', () => {
  const repo = gitRepo();
  assert.deepStrictEqual(agyPrompt(repo, 'fai la code-review dopo'), {});
  assert.deepStrictEqual(agyPrompt(repo, '/tdd'), {});
});

function agyEditAfter(line, conversationId) {
  const transcript = path.join(mkdir(), 'transcript.jsonl');
  fs.writeFileSync(transcript, line + '\n');
  hook({ hookEventName: 'PreToolUse', conversationId, workspacePaths: ['C:/repo'], transcriptPath: transcript,
    toolCall: { id: 'tc1', name: 'edit_file', args: { Path: 'C:/repo/main.py' } } });
  return agyPrompt('C:/repo', '', 1, conversationId);
}

// Righe nel formato dei log reali di Antigravity (percorso tra virgolette con escape doppio).
const agyLog = name => JSON.stringify({ type: 'PLANNER_RESPONSE', tool_calls: [{ name,
  args: { Path: JSON.stringify('H:\\AI_Projects\\MatteoSkills\\plugins\\matteo-core\\skills\\coding-rules\\SKILL.md') } }] });

test('Antigravity PreToolUse: coding-rules/SKILL.md già letta -> regole non ripetute', () => {
  assert.doesNotMatch(JSON.stringify(agyEditAfter(agyLog('read_file'), 'agy-cr1')), /# Progettazione/);
});

test('Antigravity PreToolUse: coding-rules/SKILL.md solo modificata -> regole inserite', () => {
  assert.match(agyEditAfter(agyLog('edit_file'), 'agy-cr2').injectSteps[0].systemMessage.systemMessage, /^# Progettazione$/m);
});

// Pre-commit e avvisi: repo git veri, config globale isolata.
function git(repo, ...args) { return execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', env: hookEnv() }).trim(); }
function realRepo({ owner, hooks = true, checks = true } = {}) {
  const repo = mkdir();
  git(repo, 'init', '-q');
  if (owner) git(repo, 'remote', 'add', 'origin', owner);
  if (hooks) {
    fs.mkdirSync(path.join(repo, '.githooks'));
    fs.writeFileSync(path.join(repo, '.githooks', 'pre-commit'), '#!/bin/sh\n');
  }
  if (checks) fs.writeFileSync(path.join(repo, 'checks.cmd'), '');
  fs.writeFileSync(path.join(repo, 'main.py'), '');
  return repo;
}
const hooksPath = repo => { try { return git(repo, 'config', '--local', 'core.hooksPath'); } catch { return ''; } };
const MINE = 'https://github.com/AliasMB/prova.git';

// Testo che arriva all'avvio e alla prima modifica, in Claude e in Antigravity.
// L'app desktop non mostra systemMessage: il testo per il modello chiede di riportare l'avviso a Matteo.
const RELAY = 'Riporta a Matteo nella prima risposta:\n';
const relayed = text => { if (/Ho attivato |Pre-commit |Repo senza |non è un repo git|core\.hooksPath di/.test(text)) assert.ok(text.includes(RELAY), text); return text; };
const warners = {
  'Claude avvio': cwd => { const o = hook({ hook_event_name: 'SessionStart', source: 'startup', session_id: 'w', cwd });
    if (o.systemMessage) assert.ok(o.hookSpecificOutput.additionalContext.includes(RELAY + o.systemMessage));
    return o.systemMessage || ''; },
  'Claude prima modifica': cwd => { const o = editRaw(path.join(cwd, 'main.py'), { session: 'w' });
    assert.strictEqual(o.hookSpecificOutput.permissionDecision, 'deny');
    if (o.systemMessage) assert.ok(o.hookSpecificOutput.permissionDecisionReason.includes(RELAY + o.systemMessage));
    return o.systemMessage || ''; },
  'Antigravity avvio': cwd => relayed(hook({ hookEventName: 'SessionStart', conversationId: 'w', workspacePaths: [cwd] }).injectSteps[0].systemMessage.systemMessage),
  'Antigravity prima modifica': cwd => { assert.deepStrictEqual(agyEdit(path.join(cwd, 'main.py'), 'w', cwd), { decision: 'allow' });
    return relayed(agyPrompt(cwd, '', 1, 'w').injectSteps[0].systemMessage.systemMessage); },
};
for (const [form, warn] of Object.entries(warners)) {
  test(`pre-commit (${form}): repo di AliasMB spento -> attivato con avviso`, () => {
    for (const owner of [MINE, 'git@github.com:aliasmb/prova.git']) {
      const repo = realRepo({ owner });
      assert.match(warn(repo), /Ho attivato il controllo automatico[^]*Non devi fare niente/);
      assert.strictEqual(hooksPath(repo), '.githooks');
    }
  });

  test(`pre-commit (${form}): repo di altri o proprietario non riconoscibile -> chiede conferma, non attiva`, () => {
    for (const owner of ['https://github.com/altri/prova.git', 'https://evil.example/github.com/AliasMB/prova.git', undefined]) {
      const repo = realRepo({ owner });
      assert.match(warn(repo), /chiedi conferma a Matteo/i);
      assert.strictEqual(hooksPath(repo), '');
    }
  });

  test(`pre-commit (${form}): core.hooksPath altrove -> non cambia, avvisa`, () => {
    const repo = realRepo({ owner: MINE });
    git(repo, 'config', 'core.hooksPath', 'altri-hook');
    assert.match(warn(repo), /altri-hook/);
    assert.strictEqual(hooksPath(repo), 'altri-hook');
  });

  test(`pre-commit (${form}): hook già presenti in .git/hooks -> non li spegne, chiede conferma`, () => {
    const repo = realRepo({ owner: MINE });
    fs.mkdirSync(path.join(repo, '.git', 'hooks'), { recursive: true });
    fs.writeFileSync(path.join(repo, '.git', 'hooks', 'pre-push'), '');
    assert.match(warn(repo), /pre-push.*chiedi conferma a Matteo/i);
    assert.strictEqual(hooksPath(repo), '');
  });

  test(`pre-commit (${form}): repo senza pre-commit -> avviso`, () => {
    const repo = realRepo({ owner: MINE, hooks: false });
    assert.match(warn(repo), /senza pre-commit/i);
    assert.strictEqual(hooksPath(repo), '');
  });

  test(`pre-commit (${form}): repo senza checks.cmd -> avviso`, () => {
    assert.match(warn(realRepo({ owner: MINE, checks: false })), /checks\.cmd/);
  });

  test(`pre-commit (${form}): cartella che non è un repo -> avviso`, () => {
    const cwd = mkdir();
    fs.writeFileSync(path.join(cwd, 'main.py'), '');
    assert.match(warn(cwd), /non è un repo git/);
  });

  test(`pre-commit (${form}): già attivo, anche con percorso assoluto -> nessun avviso`, () => {
    for (const v of ['.githooks', null]) {
      const repo = realRepo({ owner: MINE });
      git(repo, 'config', 'core.hooksPath', v || path.join(repo, '.githooks'));
      assert.doesNotMatch(warn(repo), /pre-commit|hooksPath|checks\.cmd/);
    }
  });
}

test('avvisi: una volta per sessione e per repo, anche fra agenti diversi', () => {
  const repo = realRepo({ owner: MINE, checks: false });
  assert.match(warners['Claude avvio'](repo), /checks\.cmd/);
  assert.strictEqual(warners['Claude prima modifica'](repo), '');
  assert.strictEqual(editRaw(path.join(repo, 'main.py'), { session: 'w', agent: 'a1' }).systemMessage, undefined);
  const altro = realRepo({ owner: MINE, checks: false });
  assert.match(warners['Claude prima modifica'](altro), /checks\.cmd/);
  const s2 = editRaw(path.join(repo, 'main.py'), { session: 'w2', agent: 'a1' });
  assert.match(s2.systemMessage, /checks\.cmd/);
});

test('worktree di un repo di AliasMB -> pre-commit attivato', () => {
  const repo = realRepo({ owner: MINE });
  git(repo, 'add', '.');
  git(repo, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'x');
  const wt = path.join(mkdir(), 'wt');
  git(repo, 'worktree', 'add', '-q', wt);
  assert.match(warners['Claude avvio'](wt), /Ho attivato il controllo automatico[^]*Non devi fare niente/);
  assert.strictEqual(hooksPath(wt), '.githooks');
});

test('.git rotto dentro un repo -> il repo padre non viene toccato', () => {
  const repo = realRepo({ owner: MINE });
  const inner = path.join(repo, 'dentro');
  fs.mkdirSync(path.join(inner, '.git'), { recursive: true });
  fs.mkdirSync(path.join(inner, '.githooks'));
  fs.writeFileSync(path.join(inner, '.githooks', 'pre-commit'), '');
  fs.writeFileSync(path.join(inner, 'main.py'), '');
  warners['Claude avvio'](inner);
  assert.strictEqual(hooksPath(repo), '');
});

test('avvio in una cartella senza codice -> nessun avviso', () => {
  assert.strictEqual(hook({ hook_event_name: 'SessionStart', session_id: 'w', cwd: mkdir() }), null);
});
