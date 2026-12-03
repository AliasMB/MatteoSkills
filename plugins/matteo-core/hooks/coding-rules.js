// Attivazione di coding-rules, senza giudizio dell'LLM.
// SessionStart: una riga se la cartella di lavoro contiene codice; dopo una compattazione chiede di avvisare Matteo.
// SubagentStart: una riga con la mappa se la cartella contiene codice.
// PreToolUse (Edit/Write/MultiEdit): nega la modifica di un file di codice finché l'agente non ha letto per intero,
// con Read, progettazione.md e il file di progettazione del linguaggio. Su Antigravity non nega: inserisce il testo.
// Alla prima modifica in un repo riporta in una riga l'esito di `sync --check`.
// SessionStart e prima modifica: attiva il pre-commit nei repo di AliasMB e avvisa sui controlli che non partono.
// PostToolUse (Read): registra i file di progettazione letti, per sessione e per agente.
// PreToolUse (Skill) e UserPromptSubmit (comando `/` di Matteo):
// - `code-review` senza prefisso (quella di Claude Code) è sempre bloccata: si usa mattpocock-skills:code-review,
//   che ha il sotto-agente Standards;
// - le altre code-review sono bloccate se la copia delle regole nel repo non è aggiornata; se è aggiornata
//   l'hook inserisce i percorsi dei file di progettazione elencati in CODING_STANDARDS.md.
const crypto = require('crypto'), fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const { isAgy, cwdOf, toolFileOf, enqueueAgy, drainAgy, agyMessage } = require('./agy');

const ROOT = path.join(__dirname, '..');
const SCRIPTS = path.join(ROOT, 'skills', 'coding-rules', 'scripts');
const SYNC = path.join(SCRIPTS, 'sync.py');
// Tabella unica dei linguaggi, condivisa con sync.py.
const CONF = JSON.parse(fs.readFileSync(path.join(SCRIPTS, 'languages.json'), 'utf8'));
const LANGS = Object.fromEntries(Object.entries(CONF.languages).map(([l, c]) => [l, c.ext]));
// Linguaggio -> [plugin, skill, file] del file di progettazione del linguaggio.
const DESIGN = Object.fromEntries(Object.entries(CONF.languages).filter(([, c]) => c.design).map(([l, c]) => [l, c.design]));
const SKIP_DIRS = new Set(CONF.skip_dirs);

function langOf(file) {
  const ext = path.extname(file).toLowerCase();
  return Object.keys(LANGS).find(l => LANGS[l].includes(ext));
}

// shortcut: visita in ampiezza (BFS) al massimo 8 livelli e 20000 voci; codice più in profondità non viene visto.
function langsIn(dir) {
  const found = new Set();
  const queue = [[dir, 0]];
  let seen = 0;
  for (let i = 0; i < queue.length && seen < 20000; i++) {
    const [d, depth] = queue[i];
    let entries;
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      seen++;
      if (e.isDirectory()) {
        if (depth < 8 && !e.name.startsWith('.') && !SKIP_DIRS.has(e.name)) queue.push([path.join(d, e.name), depth + 1]);
      } else {
        const l = langOf(e.name);
        if (l) found.add(l);
      }
    }
  }
  return [...found].sort();
}

// Cartella della skill in un altro plugin: layout della repo (plugins/<p>) o della cache (<p>/<versione>).
function skillFile(plugin, skill, file) {
  const dirs = [path.join(ROOT, '..', plugin)];
  const cache = path.join(ROOT, '..', '..', plugin);
  try {
    const vers = fs.readdirSync(cache).filter(v => /^\d+\.\d+\.\d+$/.test(v))
      .sort((a, b) => b.split('.').map(Number).reduce((r, n, i) => r || n - a.split('.')[i], 0));
    dirs.push(...vers.map(v => path.join(cache, v)));
  } catch {}
  for (const d of dirs) {
    const p = path.join(d, 'skills', skill, 'references', file);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

// File di progettazione: quelli di matteo-core da questo plugin, gli altri con skillFile.
function designFile(plugin, skill, file) {
  if (plugin !== 'matteo-core') return skillFile(plugin, skill, file);
  const p = path.join(ROOT, 'skills', skill, 'references', file);
  return fs.existsSync(p) ? p : null;
}

// Elenco `plugin:skill/file` scritto da sync nel blocco di CODING_STANDARDS.md -> percorsi assoluti.
// Stesso titolo di DESIGN_HEAD in sync.py.
function designPaths(repo) {
  let text;
  try { text = fs.readFileSync(path.join(repo, 'CODING_STANDARDS.md'), 'utf8').replace(/\r\n/g, '\n'); } catch { return []; }
  const sec = text.split('\n## Regole di progettazione da verificare\n')[1];
  if (!sec) return [];
  return [...sec.split('\n## ')[0].matchAll(/^- `([\w-]+):([\w-]+)\/([\w.-]+)`$/gm)].map(([, plugin, skill, file]) =>
    designFile(plugin, skill, file) || missingRule(`${plugin}:${skill}/${file}`));
}

// Solo Antigravity: lì le regole si inseriscono e non si ripetono se la skill è già letta.
function codingRulesLoaded(transcript) {
  if (!transcript) return false;
  let text;
  try { text = fs.readFileSync(transcript, 'utf8'); } catch { return false; }
  return /"name"\s*:\s*"read_file"\s*,\s*"args"\s*:\s*\{[^}\n]*coding-rules[\\/]+SKILL\.md/.test(text);
}

// Stato per sessione e agente: una cartella con un file per chiave, così due hook in parallelo non si sovrascrivono.
function stateFile(ev, key) {
  const id = [ev.conversationId || ev.session_id, ev.agent_id].filter(Boolean).join('-').replace(/[^\w-]/g, '_');
  return path.join(os.tmpdir(), `matteo-coding-rules-${id}`, crypto.createHash('sha1').update(key).digest('hex'));
}
function isMarked(ev, key) { return fs.existsSync(stateFile(ev, key)); }
function mark(ev, key) {
  const f = stateFile(ev, key);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, '');
}

// Chiave -> [plugin, skill, file]: 'generale' oppure un linguaggio.
const ruleOf = key => key === 'generale' ? ['matteo-core', 'coding-rules', 'progettazione.md'] : DESIGN[key];
const rulePath = key => designFile(...ruleOf(key));
const missingRule = name => `RIFERIMENTO MANCANTE: ${name} (cercato da hook coding-rules di matteo-core)`;
const normPath = p => path.resolve(p).replace(/\\/g, '/').toLowerCase();

// Nome logico: plugin, skill e file; la cartella della versione non conta.
function isRuleFile(key, file) {
  const [plugin, skill, name] = ruleOf(key);
  const read = normPath(file);
  const p = rulePath(key);
  if (p && read === normPath(p)) return true;
  const esc = t => t.toLowerCase().replace(/[.]/g, '\\.');
  return new RegExp(`/${esc(plugin)}/([^/]+/)?skills/${esc(skill)}/references/${esc(name)}$`).test(read);
}

function postToolUse(ev) {
  const i = ev.tool_input || {};
  if (ev.tool_name !== 'Read' || !i.file_path || i.offset != null || i.limit != null) return;
  const file = path.resolve(cwdOf(ev), i.file_path);
  for (const key of ['generale', ...Object.keys(DESIGN)]) if (isRuleFile(key, file)) mark(ev, `letto:${key}`);
}

// Sezione "Mappa dei controlli" di SKILL.md.
const MAP_FILE = path.join(ROOT, 'skills', 'coding-rules', 'SKILL.md');
function mapText() {
  let text;
  try { text = fs.readFileSync(MAP_FILE, 'utf8').replace(/\r\n/g, '\n'); } catch { return missingRule('SKILL.md'); }
  const sec = text.split('\n## Mappa dei controlli\n')[1];
  return sec ? `Mappa dei controlli (${MAP_FILE}):\n${sec.split('\n## ')[0].trim()}` : missingRule('SKILL.md, sezione "Mappa dei controlli"');
}

// Radice git del percorso: la prima cartella che contiene `.git`, risalendo.
function gitRoot(dir) {
  for (let d = path.resolve(dir); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, '.git'))) return d;
    if (path.dirname(d) === d) return null;
  }
}

// Esito di `sync --check`: { code, text } con code 0 aggiornata, 3-6 copia da sistemare, null se non eseguito.
function syncCheck(repo) {
  let last = 'python non trovato';
  // `python` può essere lo stub del Microsoft Store (uscita 9009): si prova anche `py`.
  for (const py of ['python', 'py']) {
    const r = spawnSync(py, [SYNC, repo, '--check'], { encoding: 'utf8', timeout: 30000 });
    if (r.error && r.error.code === 'ENOENT') continue;
    const lines = (r.stdout || '').trim().split(/\r?\n/).filter(Boolean);
    const text = lines.join('; ');
    if ([0, 3, 4, 5, 6].includes(r.status)) return { code: r.status, text, lines };
    last = text || (r.stderr || '').trim() || (r.error ? r.error.message : `uscita ${r.status}`);
  }
  return { code: null, text: last };
}

function syncAction(repo, r) {
  if (r.code === null) return `sync --check non riuscito: ${r.text}.`;
  const act = r.code === 5 || r.code === 6
    ? 'Non sovrascrivere: mostra il file a Matteo e proponi dove spostare il contenuto; decide lui.'
    : `Aggiorna con \`python "${SYNC}" "${repo}"\`, mostra il diff a Matteo, commit solo con il suo ok.`;
  return `${r.text}. ${r.code ? act : ''}`.trim();
}

// git sul solo repo indicato: senza --git-dir un `.git` rotto farebbe risalire al repo padre.
function git(root, ...args) {
  const r = spawnSync('git', ['--git-dir', path.join(root, '.git'), ...args], { cwd: root, encoding: 'utf8', timeout: 10000 });
  return { ok: r.status === 0, out: (r.stdout || '').trim(), absent: r.status === 1, err: (r.stderr || '').trim() || (r.error ? r.error.message : '') };
}

const HOOKS_DIR = '.githooks';
const ASK = `Chiedi conferma a Matteo prima di lanciare \`git config core.hooksPath ${HOOKS_DIR}\`.`;

// Avviso sul pre-commit, o null se parte. Nei repo di AliasMB lo attiva.
function enablePreCommit(root) {
  const hp = git(root, 'config', '--type=path', '--get', 'core.hooksPath');
  if (!hp.ok && !hp.absent) return `Pre-commit non controllato in ${root}: ${hp.err}`;
  const elsewhere = hp.out && normPath(path.resolve(root, hp.out)) !== normPath(path.join(root, HOOKS_DIR));
  if (elsewhere) return `core.hooksPath di ${root} è \`${hp.out}\`, non \`${HOOKS_DIR}\`: non l'ho cambiato, verifica che i controlli al commit partano.`;
  if (!fs.existsSync(path.join(root, HOOKS_DIR, 'pre-commit'))) {
    const own = git(root, 'rev-parse', '--git-path', 'hooks/pre-commit');
    if (!hp.out && own.ok && fs.existsSync(path.resolve(root, own.out))) return null;
    return `Repo senza pre-commit (${root}): al commit non parte nessun controllo.`;
  }
  if (hp.out) return null;
  const off = `Pre-commit spento in ${root}`;
  const origin = git(root, 'config', '--get', 'remote.origin.url').out;
  if (!/^(https:\/\/([^@/]+@)?github\.com\/|(ssh:\/\/)?git@github\.com[:/])AliasMB\//i.test(origin))
    return `${off}: il repo non risulta di AliasMB, non l'ho attivato. ${ASK}`;
  // ! Impostare core.hooksPath spegnerebbe gli hook che stanno in .git/hooks.
  const dir = git(root, 'rev-parse', '--git-path', 'hooks');
  let active = [];
  try { active = fs.readdirSync(path.resolve(root, dir.out)).filter(f => !f.endsWith('.sample')); } catch {}
  if (active.length) return `${off}: non l'ho attivato perché spegnerebbe gli hook in .git/hooks (${active.join(', ')}). ${ASK}`;
  const set = git(root, 'config', 'core.hooksPath', HOOKS_DIR);
  return set.ok
    ? `Ho attivato il controllo automatico prima del commit nel repo ${root}. `
      + "Il controllo era già nel repo, ma spento. Da ora parte da solo a ogni commit e, se trova un errore, ferma il commit. "
      + `Non devi fare niente. (Impostazione cambiata: core.hooksPath = ${HOOKS_DIR})`
    : `${off}: attivazione non riuscita (${set.err}).`;
}

// Avvisi sui controlli che non partono, una volta per sessione (di tutti gli agenti) e per repo.
function enableChecksAndWarn(ev, dir) {
  const session = { ...ev, agent_id: undefined };
  const root = gitRoot(dir);
  const key = `avvisi:${root || ''}`;
  if (isMarked(session, key)) return '';
  mark(session, key);
  if (!root) return `${dir} non è un repo git: i controlli al commit non partiranno.`;
  const out = [enablePreCommit(root)];
  if (!fs.existsSync(path.join(root, 'checks.cmd'))) out.push(`Repo senza checks.cmd (${root}): dopo le modifiche non parte nessun controllo.`);
  return out.filter(Boolean).join('\n');
}

// Avvisi nel testo per il modello: l'app desktop non mostra `systemMessage`.
const tellMatteo = warnings => `Riporta a Matteo nella prima risposta:\n${warnings}`;

// `userMessage`: testo mostrato anche direttamente a Matteo (solo Claude da terminale).
function emitContext(ev, text, userMessage) {
  if (isAgy(ev)) {
    process.stdout.write(JSON.stringify(agyMessage(text)));
  } else if (text) {
    process.stdout.write(JSON.stringify({ systemMessage: userMessage || undefined, hookSpecificOutput: {
      hookEventName: ev.hook_event_name, additionalContext: text } }));
  }
}

function preToolUse(ev) {
  const agy = isAgy(ev);
  const toolName = (ev.toolCall && ev.toolCall.name) || ev.tool_name;
  const toolInput = (ev.toolCall && ev.toolCall.args) || ev.tool_input || {};
  if (!agy && toolName === 'Skill') return codeReview(ev, toolInput.skill, toolInput.args);
  const file = toolFileOf(ev);
  const lang = file && langOf(file);
  if (!lang) {
    if (agy) process.stdout.write(JSON.stringify({ decision: 'allow' }));
    return;
  }
  const dir = path.dirname(path.resolve(cwdOf(ev), file));
  const repo = gitRoot(dir);
  const warnings = enableChecksAndWarn(ev, dir);
  const keys = ['generale', ...(DESIGN[lang] ? [lang] : [])];
  const syncLine = () => {
    if (!repo || isMarked(ev, `sync:${repo}`)) return [];
    mark(ev, `sync:${repo}`);
    return [`Copia delle regole nel repo (sync --check): ${syncAction(repo, syncCheck(repo))}`];
  };
  if (agy) preToolUseAgy(ev, lang, keys, syncLine, warnings);
  else preToolUseClaude(ev, lang, keys, syncLine, warnings);
}

// Antigravity: la modifica passa, il testo delle regole arriva al passo dopo.
function preToolUseAgy(ev, lang, keys, syncLine, warnings) {
  const out = [];
  const todo = keys.filter(k => !isMarked(ev, `inserito:${k}`));
  todo.forEach(k => mark(ev, `inserito:${k}`));
  if (todo.length && !codingRulesLoaded(ev.transcriptPath)) {
    out.push(`Prima modifica di codice ${lang} nella sessione: regole di progettazione (mappa completa nella skill \`coding-rules\`).`);
    out.push(...todo.map(k => {
      const p = rulePath(k);
      return p ? fs.readFileSync(p, 'utf8') : missingRule(ruleOf(k)[2]);
    }));
  }
  out.push(...syncLine());
  if (warnings) out.push(tellMatteo(warnings));
  if (out.length) enqueueAgy(ev, out.join('\n\n'));
  process.stdout.write(JSON.stringify({ decision: 'allow' }));
}

// Claude: nega finché l'agente non ha letto i file. Se lo stato non è scrivibile `mark` fallisce e la modifica passa.
function preToolUseClaude(ev, lang, keys, syncLine, warnings) {
  const todo = keys.filter(k => !isMarked(ev, `letto:${k}`));
  const paths = todo.map(k => rulePath(k)).filter(Boolean);
  const out = [];
  if (paths.length) {
    mark(ev, 'bloccato');
    out.push(`Modifica di codice ${lang} bloccata: prima leggi questi file di regole con Read, per intero (senza offset né limit), poi ripeti la modifica.\n${paths.map(p => `- ${p}`).join('\n')}`);
    if (todo.includes('generale')) out.push(mapText());
  }
  for (const k of todo.filter(k => !rulePath(k) && !isMarked(ev, `mancante:${k}`))) {
    mark(ev, `mancante:${k}`);
    out.push(missingRule(ruleOf(k)[2]));
  }
  out.push(...syncLine());
  if (warnings) out.push(tellMatteo(warnings));
  if (paths.length) block(ev, out.join('\n\n'), warnings);
  else if (out.length) emitContext(ev, out.join('\n\n'), warnings);
}

function block(ev, reason, userMessage) {
  process.stdout.write(JSON.stringify(ev.hook_event_name === 'UserPromptSubmit'
    ? { decision: 'block', reason }
    : { systemMessage: userMessage || undefined, hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }));
}

// Percorsi scritti negli argomenti della review. `explicit`: unità, UNC, ~, ./ o ../ ; valgono anche se non esistono.
// Un percorso senza virgolette può avere spazi: si prende il tratto di parole più lungo che esiste.
function argPaths(args, cwd) {
  const explicit = [], loose = [];
  const tokens = [...args.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map(m => ({ text: m[1] || m[2] || m[3] || '', start: m.index, quoted: m[3] === undefined }));
  for (let i = 0; i < tokens.length; i++) {
    const { text, start, quoted } = tokens[i];
    const full = t => {
      let p = t;
      if (process.platform === 'win32') p = p.replace(/^\/([a-z])(?=\/|$)/i, '$1:/');
      return path.resolve(cwd, p.replace(/^~(?=[\\/]|$)/, () => os.homedir()));
    };
    const clean = t => t.replace(/[,;.)]+$/, '') || t;
    const isExplicit = /^([A-Za-z]:[\\/]|\\\\|\.{1,2}[\\/]|\.{1,2}$|~[\\/]|\/[A-Za-z]\/)/.test(text);
    let found = fs.existsSync(full(text)) ? full(text) : fs.existsSync(full(clean(text))) ? full(clean(text)) : null;
    if (isExplicit && !quoted) {
      for (let j = tokens.length - 1; j > i; j--) {
        if (tokens[j].quoted) continue;
        const p = full(clean(args.slice(start, tokens[j].start + tokens[j].text.length)));
        if (fs.existsSync(p)) { found = p; i = j; break; }
      }
    }
    if (isExplicit) explicit.push(found);
    else if (found && text) loose.push(found);
  }
  return explicit.length ? explicit : loose;
}

// Repo da rivedere: dagli argomenti, altrimenti dalla cartella corrente. null: non trovato o più di uno.
function reviewRepo(args, cwd) {
  const paths = argPaths(args, cwd);
  if (!paths.length) return gitRoot(cwd);
  if (paths.includes(null)) return null;
  const key = r => process.platform === 'win32' ? r.toLowerCase() : r;
  const roots = new Map(paths.map(gitRoot).filter(Boolean).map(r => [key(r), r]));
  return roots.size === 1 ? [...roots.values()][0] : null;
}

// Prima di code-review: quella di Claude Code o copia non aggiornata -> blocco con motivo e azione.
function checkCodeReview(ev, name, args) {
  const agy = isAgy(ev);
  if (!/(^|:)code-review$/.test(String(name || ''))) return {};
  if (!agy && name === 'code-review') return { blocked: 'code-review di Claude Code bloccata: usa `mattpocock-skills:code-review`.' };
  const repo = reviewRepo(args || '', cwdOf(ev));
  if (!repo) return { blocked: 'code-review bloccata: non si capisce quale repo rivedere. '
    + 'Rilanciala con un solo percorso del repo negli argomenti, es. `"H:/percorso/del/repo" HEAD~3`.' };
  const r = syncCheck(repo);
  if (r.code === 0) {
    const files = designPaths(repo);
    // Linguaggio del repo senza review: sync lo segnala senza bloccare, la review lo deve riportare a Matteo.
    const missing = r.lines.filter(l => l.startsWith('RIFERIMENTO MANCANTE'));
    // Percorsi, non testo: il sotto-agente legge i file da solo e l'LLM principale non riassume le regole.
    const ctx = [];
    if (files.length) ctx.push('Prima di code-review: passa al sotto-agente Standards '
      + 'questi file di progettazione, insieme ai file degli standard del repo. Passa i percorsi, non il testo: '
      + `il sotto-agente li legge da solo.\n${files.map(f => `- ${f}`).join('\n')}`);
    if (missing.length) ctx.push(`Riporta a Matteo nella review:\n${missing.join('\n')}`);
    return ctx.length ? { context: ctx.join('\n\n') } : {};
  }
  // Controllo non eseguito: non è una copia vecchia, code-review parte con l'avviso.
  if (r.code === null) return { context: `Prima di code-review: ${syncAction(repo, r)}` };
  return { blocked: `code-review bloccata: copia delle regole nel repo non aggiornata. ${syncAction(repo, r)}` };
}

function codeReview(ev, name, args) {
  const res = checkCodeReview(ev, name, args);
  if (res.blocked) return block(ev, res.blocked);
  if (res.context) emitContext(ev, res.context);
}

function preInvocation(ev) {
  const isFirst = ev.invocationNum === 0 || ev.invocationNum === undefined;
  const m = isFirst ? /^\s*\/(\S+)([^]*)/.exec(ev.lastUserInput || '') : null;
  const res = m ? checkCodeReview(ev, m[1], m[2]) : {};
  if (res.blocked) {
    return process.stdout.write(JSON.stringify({
      injectSteps: [{ errorMessage: { userMessage: res.blocked } }],
      terminationBehavior: 'terminate',
    }));
  }
  const msgs = drainAgy(ev);
  if (res.context) msgs.push(res.context);
  emitContext(ev, msgs.join('\n\n'));
}

function sessionStart(ev) {
  const out = [];
  const langs = langsIn(cwdOf(ev));
  let warnings = '';
  if (langs.length) {
    out.push(`Repo con codice ${langs.join(', ')}: prima di progettare carica \`coding-rules\`.`);
    warnings = enableChecksAndWarn(ev, cwdOf(ev));
    if (warnings) out.push(tellMatteo(warnings));
  }
  if (!isAgy(ev) && ev.source === 'compact') {
    const read = ['generale', ...Object.keys(DESIGN)].filter(k => isMarked(ev, `letto:${k}`))
      .map(k => rulePath(k)).filter(Boolean);
    out.push('Avvisa Matteo: la sessione è stata compattata e le regole di codice lette prima possono essere andate perse. '
      + 'Chiedigli se rileggerle; se dice sì, rileggi i file con Read.'
      + (read.length ? ` File letti prima:\n${read.map(p => `- ${p}`).join('\n')}` : ''));
  }
  emitContext(ev, out.join('\n'), warnings);
}

function subagentStart(ev) {
  const langs = langsIn(cwdOf(ev));
  if (langs.length) emitContext(ev, `Repo con codice ${langs.join(', ')}: la mappa delle regole è ${MAP_FILE}; leggila prima di progettare o modificare codice.`);
}

let ev = null;
try {
  ev = JSON.parse(fs.readFileSync(0, 'utf8'));
  const eventName = ev.hookEventName || ev.hook_event_name;
  if (eventName === 'SessionStart') sessionStart(ev);
  else if (eventName === 'PreToolUse') preToolUse(ev);
  else if (eventName === 'PostToolUse') postToolUse(ev);
  else if (eventName === 'SubagentStart') subagentStart(ev);
  else if (eventName === 'PreInvocation') preInvocation(ev);
  else if (eventName === 'UserPromptSubmit') {
    const m = /^\s*\/(\S+)([^]*)/.exec(ev.prompt || '');
    if (m) codeReview(ev, m[1], m[2]);
  }
} catch {
  if (isAgy(ev)) {
    process.stdout.write(JSON.stringify(ev.hookEventName === 'PreToolUse' ? { decision: 'allow' } : {}));
  }
} // un hook di contesto non deve mai bloccare la sessione
