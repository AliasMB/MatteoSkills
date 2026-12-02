// PostToolUse (Edit/Write/MultiEdit): lancia `checks.cmd --file <percorso>` dalla radice del repo git del file toccato.
// Esito non zero: su Claude Code output su stderr e uscita 2; su Antigravity accoda per PreInvocation, stdout {} e uscita 0.
// Nessun repo git o nessun checks.cmd: esce 0 senza lanciare niente.
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');

// Radice del repo: prima cartella risalendo che contiene `.git` (cartella, o file nei worktree).
function gitRoot(dir) {
  for (let d = dir; ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, '.git'))) return d;
    if (path.dirname(d) === d) return null;
  }
}

function queuePath(ev) {
  const id = String(ev.conversationId || 'default').replace(/[^\w-]/g, '_');
  return path.join(os.tmpdir(), `matteo-agy-queue-${id}.json`);
}

function enqueueAgy(ev, msg) {
  const q = queuePath(ev);
  let items = [];
  try { items = JSON.parse(fs.readFileSync(q, 'utf8')); } catch {}
  if (!Array.isArray(items)) items = [];
  items.push(msg);
  fs.writeFileSync(q, JSON.stringify(items));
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
const msg = `checks.cmd fallito su ${file} (uscita ${r.status}):\n${r.stdout || ''}${r.stderr || ''}${r.error ? r.error.message : ''}`;
if (isAgy) {
  enqueueAgy(ev, msg);
  ok();
}
process.stderr.write(msg);
process.exit(2);
