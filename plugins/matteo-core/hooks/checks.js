// PostToolUse (Edit/Write/MultiEdit): lancia `checks.cmd --file <percorso>` dalla radice del repo git del file toccato.
// Esito non zero: output su stderr e uscita 2, così l'LLM lo riceve come errore da correggere.
// Nessun repo git o nessun checks.cmd: esce 0 senza lanciare niente.
const fs = require('fs'), path = require('path');
const { spawnSync } = require('child_process');

// Radice del repo: prima cartella risalendo che contiene `.git` (cartella, o file nei worktree).
function gitRoot(dir) {
  for (let d = dir; ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, '.git'))) return d;
    if (path.dirname(d) === d) return null;
  }
}

let ev;
try { ev = JSON.parse(fs.readFileSync(0, 'utf8')); } catch { process.exit(0); }
const isAgy = Boolean(ev && (ev.hookEventName || ev.conversationId || ev.toolCall || ev.workspacePaths));
const ok = () => { if (isAgy) process.stdout.write('{}'); process.exit(0); };
const rel = (ev.toolCall && ev.toolCall.args && (ev.toolCall.args.Path || ev.toolCall.args.path || ev.toolCall.args.file_path))
  || (ev.tool_input && ev.tool_input.file_path);
if (!rel) ok();
const base = ev.cwd || (ev.workspacePaths && ev.workspacePaths[0]) || process.cwd();
const file = path.resolve(base, rel);
const root = gitRoot(path.dirname(file));
const script = root && path.join(root, 'checks.cmd');
if (!script || !fs.existsSync(script)) ok();

// .cmd richiede la shell; con /s cmd toglie solo le virgolette esterne, i percorsi con spazi restano quotati.
const r = spawnSync(`"${script}" --file "${file}"`, { cwd: root, shell: true, encoding: 'utf8', timeout: 120000 });
if (r.status === 0) ok();
process.stderr.write(`checks.cmd fallito su ${file} (uscita ${r.status}):\n${r.stdout || ''}${r.stderr || ''}${r.error ? r.error.message : ''}`);
process.exit(2);
