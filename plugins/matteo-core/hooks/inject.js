// SessionStart: lo stdout entra nel contesto della sessione (raw su Claude Code, injectSteps su Antigravity).
const fs = require('fs'), path = require('path');
const text = fs.readFileSync(path.join(__dirname, 'matteo-habits.md'), 'utf8');
let ev = null;
try { ev = JSON.parse(fs.readFileSync(0, 'utf8')); } catch {}
if (ev && (ev.hookEventName || ev.conversationId || ev.toolCall || ev.workspacePaths)) {
  process.stdout.write(JSON.stringify(text.trim() ? { injectSteps: [{ systemMessage: { systemMessage: text } }] } : {}));
} else {
  process.stdout.write(text);
}
