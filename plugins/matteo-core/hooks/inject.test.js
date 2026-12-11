// Test dell'hook SessionStart inject.js (Claude Code e Antigravity): `node --test hooks/inject.test.js`.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { spawnSync } = require('child_process');

const SCRIPT = path.join(__dirname, 'inject.js');
const HABITS = fs.readFileSync(path.join(__dirname, 'matteo-habits.md'), 'utf8');

function run(input) {
  return spawnSync('node', [SCRIPT], { input, encoding: 'utf8' });
}

test('Claude Code SessionStart -> testo grezzo di matteo-habits.md', () => {
  const r = run(JSON.stringify({ hook_event_name: 'SessionStart', session_id: 's1' }));
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout, HABITS);
});

test('stdin vuoto o non JSON -> testo grezzo di matteo-habits.md', () => {
  assert.strictEqual(run('').stdout, HABITS);
  assert.strictEqual(run('non json').stdout, HABITS);
});

test('Claude Code SubagentStart -> matteo-habits con la regola 7 ridotta al paragrafo Esecutore', () => {
  const r = run(JSON.stringify({ hook_event_name: 'SubagentStart', session_id: 's1', agent_id: 'a1' }));
  assert.strictEqual(r.status, 0);
  const out = JSON.parse(r.stdout).hookSpecificOutput;
  assert.strictEqual(out.hookEventName, 'SubagentStart');
  const ctx = out.additionalContext;
  assert.ok(ctx.includes('## 1. ') && ctx.includes('## 6. ') && ctx.includes('## 8. '));
  assert.match(ctx, /## 7\.[^\n]*\r?\nSe ti arriva un task da un coordinatore, sei l'esecutore\./);
  assert.ok(!ctx.includes('Quando lanci un sotto-agente') && !ctx.includes('| Ruolo o incarico'));
  // paragrafo Esecutore con TDD: skill `tdd`, seam dal coordinatore, rosso prima del codice, build lente raggruppate
  assert.match(ctx, /Con TDD lancia la skill `tdd`/);
  assert.match(ctx, /seam[^\n]*coordinatore/);
  assert.match(ctx, /rosso prima del suo codice e verde dopo/);
  assert.match(ctx, /build lente raggruppa più test indipendenti/);
});

test('Antigravity SessionStart -> JSON injectSteps con systemMessage', () => {
  const r = run(JSON.stringify({ hookEventName: 'SessionStart', conversationId: 'c1', workspacePaths: ['/w'] }));
  assert.strictEqual(r.status, 0);
  assert.deepStrictEqual(JSON.parse(r.stdout), {
    injectSteps: [{ systemMessage: { systemMessage: HABITS } }],
  });
});
