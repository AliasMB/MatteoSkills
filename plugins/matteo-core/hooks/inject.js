// SessionStart: lo stdout entra nel contesto della sessione (raw su Claude Code, injectSteps su Antigravity).
const fs = require('fs'), path = require('path');
const { isAgy, agyMessage } = require('./agy');
const text = fs.readFileSync(path.join(__dirname, 'matteo-habits.md'), 'utf8');
let ev = null;
try { ev = JSON.parse(fs.readFileSync(0, 'utf8')); } catch {}
if (isAgy(ev)) {
  process.stdout.write(JSON.stringify(agyMessage(text.trim() ? text : '')));
} else {
  process.stdout.write(text);
}
