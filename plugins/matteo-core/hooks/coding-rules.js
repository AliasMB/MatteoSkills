// Attivazione di coding-rules, senza giudizio dell'LLM.
// SessionStart: una riga se la cartella di lavoro contiene codice.
// PreToolUse (Edit/Write): alla prima modifica di un file di codice nella sessione inserisce
// progettazione.md e il file di progettazione del linguaggio, se coding-rules non è già caricata.
const fs = require('fs'), os = require('os'), path = require('path');

const LANGS = {
  'twincat-st': ['.tcpou', '.tcdut', '.tcgvl', '.tcio'],
  'scl': ['.scl'],
  'python': ['.py'],
  'csharp': ['.cs'],
  'javascript': ['.js', '.mjs', '.cjs'],
  'typescript': ['.ts', '.tsx'],
  'c-cpp': ['.c', '.h', '.cpp', '.hpp'],
  'powershell': ['.ps1', '.psm1'],
};
// Linguaggio -> [plugin, skill, file] del file di progettazione del linguaggio.
const DESIGN = { 'twincat-st': ['matteo-beckhoff', 'twincat-st', 'progettazione-plc.md'] };
const SKIP_DIRS = new Set(['node_modules', 'bin', 'obj', '__pycache__', 'venv', '_Boilerplate']);
const ROOT = path.join(__dirname, '..');

function langOf(file) {
  const ext = path.extname(file).toLowerCase();
  return Object.keys(LANGS).find(l => LANGS[l].includes(ext));
}

// shortcut: visita al massimo 4 livelli e 20000 voci; codice più in profondità non viene visto.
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
        if (depth < 4 && !e.name.startsWith('.') && !SKIP_DIRS.has(e.name)) queue.push([path.join(d, e.name), depth + 1]);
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

function codingRulesLoaded(transcript) {
  if (!transcript) return false;
  let text;
  try { text = fs.readFileSync(transcript, 'utf8'); } catch { return false; }
  return /"skill"\s*:\s*"(?:[\w-]+:)?coding-rules"/.test(text)
    || /<command-name>\/?(?:[\w-]+:)?coding-rules<\/command-name>/.test(text);
}

function preToolUse(ev) {
  const file = ev.tool_input && ev.tool_input.file_path;
  const lang = file && langOf(file);
  if (!lang) return;
  const state = path.join(os.tmpdir(), `matteo-coding-rules-${String(ev.session_id).replace(/[^\w-]/g, '_')}.json`);
  let done = [];
  try { done = JSON.parse(fs.readFileSync(state, 'utf8')); } catch {}
  const todo = ['generale', ...(DESIGN[lang] ? [lang] : [])].filter(k => !done.includes(k));
  if (!todo.length) return;
  fs.writeFileSync(state, JSON.stringify([...done, ...todo]));
  if (codingRulesLoaded(ev.transcript_path)) return;
  const parts = todo.map(k => {
    const [plugin, skill, name] = k === 'generale' ? ['matteo-core', 'coding-rules', 'progettazione.md'] : DESIGN[k];
    const p = k === 'generale' ? path.join(ROOT, 'skills', skill, 'references', name) : skillFile(plugin, skill, name);
    return p ? fs.readFileSync(p, 'utf8') : `RIFERIMENTO MANCANTE: ${name} (cercato da hook coding-rules di matteo-core)`;
  });
  const head = `Prima modifica di codice ${lang} nella sessione: regole di progettazione (mappa completa nella skill \`coding-rules\`).`;
  process.stdout.write(JSON.stringify({ hookSpecificOutput: {
    hookEventName: 'PreToolUse', additionalContext: [head, ...parts].join('\n\n') } }));
}

function sessionStart(ev) {
  const langs = langsIn(ev.cwd || process.cwd());
  if (langs.length) process.stdout.write(`Repo con codice ${langs.join(', ')}: prima di progettare carica \`coding-rules\`.\n`);
}

try {
  const ev = JSON.parse(fs.readFileSync(0, 'utf8'));
  if (ev.hook_event_name === 'SessionStart') sessionStart(ev);
  else if (ev.hook_event_name === 'PreToolUse') preToolUse(ev);
} catch {} // un hook di contesto non deve mai bloccare la sessione
