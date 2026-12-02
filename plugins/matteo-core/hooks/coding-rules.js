// Attivazione di coding-rules, senza giudizio dell'LLM.
// SessionStart: una riga se la cartella di lavoro contiene codice.
// PreToolUse (Edit/Write): alla prima modifica di un file di codice nella sessione inserisce
// progettazione.md e il file di progettazione del linguaggio, se coding-rules non è già caricata;
// alla prima modifica in un repo riporta in una riga l'esito di `sync --check`.
// PreToolUse (Skill) e UserPromptSubmit (comando `/` di Matteo):
// - `code-review` senza prefisso (quella di Claude Code) è sempre bloccata: si usa mattpocock-skills:code-review,
//   che ha il sotto-agente Standards;
// - le altre code-review sono bloccate se la copia delle regole nel repo non è aggiornata; se è aggiornata
//   l'hook inserisce i percorsi dei file di progettazione elencati in CODING_STANDARDS.md.
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');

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
    designFile(plugin, skill, file) || `RIFERIMENTO MANCANTE: ${plugin}:${skill}/${file} (cercato da hook coding-rules di matteo-core)`);
}

function codingRulesLoaded(transcript) {
  if (!transcript) return false;
  let text;
  try { text = fs.readFileSync(transcript, 'utf8'); } catch { return false; }
  return /"skill"\s*:\s*"(?:[\w-]+:)?coding-rules"/.test(text)
    || /<command-name>\/?(?:[\w-]+:)?coding-rules<\/command-name>/.test(text);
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

function preToolUse(ev) {
  if (ev.tool_name === 'Skill') return codeReview(ev, ev.tool_input && ev.tool_input.skill);
  const file = ev.tool_input && ev.tool_input.file_path;
  const lang = file && langOf(file);
  if (!lang) return;
  const state = path.join(os.tmpdir(), `matteo-coding-rules-${String(ev.session_id).replace(/[^\w-]/g, '_')}.json`);
  let done = [];
  try { done = JSON.parse(fs.readFileSync(state, 'utf8')); } catch {}
  const repo = gitRoot(path.dirname(path.resolve(ev.cwd || process.cwd(), file)));
  const todo = ['generale', ...(DESIGN[lang] ? [lang] : []), ...(repo ? [`sync:${repo}`] : [])].filter(k => !done.includes(k));
  if (!todo.length) return;
  fs.writeFileSync(state, JSON.stringify([...done, ...todo]));
  const out = [];
  const rules = todo.filter(k => !k.startsWith('sync:'));
  if (rules.length && !codingRulesLoaded(ev.transcript_path)) {
    out.push(`Prima modifica di codice ${lang} nella sessione: regole di progettazione (mappa completa nella skill \`coding-rules\`).`);
    out.push(...rules.map(k => {
      const [plugin, skill, name] = k === 'generale' ? ['matteo-core', 'coding-rules', 'progettazione.md'] : DESIGN[k];
      const p = designFile(plugin, skill, name);
      return p ? fs.readFileSync(p, 'utf8') : `RIFERIMENTO MANCANTE: ${name} (cercato da hook coding-rules di matteo-core)`;
    }));
  }
  if (todo.includes(`sync:${repo}`)) out.push(`Copia delle regole nel repo (sync --check): ${syncAction(repo, syncCheck(repo))}`);
  if (out.length) process.stdout.write(JSON.stringify({ hookSpecificOutput: {
    hookEventName: 'PreToolUse', additionalContext: out.join('\n\n') } }));
}

function block(ev, reason) {
  process.stdout.write(JSON.stringify(ev.hook_event_name === 'UserPromptSubmit'
    ? { decision: 'block', reason }
    : { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }));
}

// Prima di code-review: quella di Claude Code o copia non aggiornata -> blocco con motivo e azione.
function codeReview(ev, name) {
  if (!/(^|:)code-review$/.test(String(name || ''))) return;
  if (name === 'code-review') return block(ev, 'code-review di Claude Code bloccata: usa `mattpocock-skills:code-review`.');
  const repo = gitRoot(ev.cwd || process.cwd());
  if (!repo) return;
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
    if (ctx.length) process.stdout.write(JSON.stringify({ hookSpecificOutput: {
      hookEventName: ev.hook_event_name, additionalContext: ctx.join('\n\n') } }));
    return;
  }
  // Controllo non eseguito: non è una copia vecchia, code-review parte con l'avviso.
  if (r.code === null) return process.stdout.write(JSON.stringify({ hookSpecificOutput: {
    hookEventName: ev.hook_event_name, additionalContext: `Prima di code-review: ${syncAction(repo, r)}` } }));
  block(ev, `code-review bloccata: copia delle regole nel repo non aggiornata. ${syncAction(repo, r)}`);
}

function sessionStart(ev) {
  const langs = langsIn(ev.cwd || process.cwd());
  if (langs.length) process.stdout.write(`Repo con codice ${langs.join(', ')}: prima di progettare carica \`coding-rules\`.\n`);
}

try {
  const ev = JSON.parse(fs.readFileSync(0, 'utf8'));
  if (ev.hook_event_name === 'SessionStart') sessionStart(ev);
  else if (ev.hook_event_name === 'PreToolUse') preToolUse(ev);
  else if (ev.hook_event_name === 'UserPromptSubmit') {
    const m = /^\s*\/(\S+)/.exec(ev.prompt || '');
    if (m) codeReview(ev, m[1]);
  }
} catch {} // un hook di contesto non deve mai bloccare la sessione
