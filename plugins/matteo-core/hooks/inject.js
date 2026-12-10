// SessionStart: lo stdout entra nel contesto della sessione (raw su Claude Code, injectSteps su Antigravity).
// SubagentStart (Claude Code): il sotto-agente non riceve SessionStart; gli passa matteo-habits con la regola 7 ridotta al paragrafo Esecutore.
const fs = require('fs'), path = require('path');
const { isAgy, agyMessage } = require('./agy');
const text = fs.readFileSync(path.join(__dirname, 'matteo-habits.md'), 'utf8');
let ev = null;
try { ev = JSON.parse(fs.readFileSync(0, 'utf8')); } catch {}
if (ev && ev.hook_event_name === 'SubagentStart') {
  // ! la regola 7 va dal suo titolo al titolo "## " successivo; dentro si tengono solo titolo e paragrafo Esecutore
  const executorHabits = text.replace(/^(## 7\.[^\n]*\n)[\s\S]*?(Se ti arriva un task da un coordinatore[^\n]*\n)[\s\S]*?(?=^## )/m, '$1$2\n');
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SubagentStart', additionalContext: executorHabits } }));
} else if (isAgy(ev)) {
  process.stdout.write(JSON.stringify(agyMessage(text.trim() ? text : '')));
} else {
  process.stdout.write(text);
}
