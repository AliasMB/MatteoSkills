// Helper condivisi tra gli hook di matteo-core per il supporto dual-mode (Antigravity / Claude Code).
const fs = require('fs'), os = require('os'), path = require('path');

function isAgy(ev) {
  return Boolean(ev && (ev.hookEventName || ev.conversationId || ev.toolCall || ev.workspacePaths));
}

function cwdOf(ev) {
  return ev.cwd || (ev.workspacePaths && ev.workspacePaths[0]) || process.cwd();
}

function toolFileOf(ev) {
  return (ev.toolCall && ev.toolCall.args && (ev.toolCall.args.Path || ev.toolCall.args.path || ev.toolCall.args.file_path))
    || (ev.tool_input && ev.tool_input.file_path);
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

function drainAgy(ev) {
  const q = queuePath(ev);
  let items = [];
  try { items = JSON.parse(fs.readFileSync(q, 'utf8')); } catch { return []; }
  try { fs.unlinkSync(q); } catch {}
  return Array.isArray(items) ? items : [];
}

function agyMessage(text) {
  return text ? { injectSteps: [{ systemMessage: { systemMessage: text } }] } : {};
}

module.exports = { isAgy, cwdOf, toolFileOf, queuePath, enqueueAgy, drainAgy, agyMessage };
