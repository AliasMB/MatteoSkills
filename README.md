# MatteoSkills

Marketplace di plugin per Claude Code.

| Plugin | Contenuto |
|---|---|
| `matteo-core` | Contratto di lavoro e attivazione di `coding-rules` e `checks.cmd` del repo dopo ogni modifica (hook), `coding-rules` con `sync` delle regole di review nel repo e blocco della `code-review` di Claude Code (sempre) e di `mattpocock-skills:code-review` su copia non aggiornata, `activity-log` |
| `matteo-siemens` | `tia-portal-scl-blocks` |
| `matteo-beckhoff` | `twincat-st` |
| `matteo-omron` | `omron-sysmac` |
| `matteo-setup` | `llm-env-setup` |

```
claude plugin marketplace add AliasMB/MatteoSkills
claude plugin install matteo-core@matteo-skills
```

## Come lavorano insieme a mattpocock-skills

Il flusso di lavoro è quello di mattpocock-skills: `/to-spec` → `/to-tickets` → `/implement` (con `/tdd` e `/mattpocock-skills:code-review`) → `/retro`. I plugin di questo repo portano dentro quel flusso le regole di Matteo, con hook e senza giudizio dell'LLM. Le regole stanno solo nei plugin; nel repo di lavoro va solo la copia per la review.

| Momento | Chi scatta | Cosa fa |
|---|---|---|
| Apertura sessione | `inject.js`, `coding-rules.js` (`SessionStart`) | inserisce `matteo-habits.md`; una riga se la cartella di lavoro contiene codice |
| Prima modifica di un file di codice nella sessione | `coding-rules.js` (`PreToolUse` Edit/Write) | inserisce `progettazione.md` + il file di progettazione del linguaggio (es. `progettazione-plc.md`), se `coding-rules` non è già caricata; nel repo git lancia `sync --check` e riporta l'esito |
| Dopo ogni modifica | `checks.js` (`PostToolUse`) | lancia `checks.cmd --file <file>` del repo, se esiste; un errore torna all'LLM |
| Prima di `mattpocock-skills:code-review` (tool Skill o comando `/`); quella di Claude Code è sempre bloccata | `coding-rules.js` (`PreToolUse` Skill, `UserPromptSubmit`) | `sync --check`: copia non `aggiornata` → review bloccata con motivo e azione; copia `aggiornata` → inserisce i percorsi dei file di progettazione da passare al sotto-agente Standards |

Limite noto: le skill di mattpocock installate con `npx skills`, senza plugin, hanno il nome `code-review` senza prefisso, quindi l'hook blocca anche quella. Installa il plugin `mattpocock-skills`.

`sync` (skill `coding-rules`) copia nel repo di lavoro solo le regole di review:

- `review.md` → `CODING_STANDARDS.md`;
- `review-<linguaggio>.md` → `docs/standards/<linguaggio>.md`;
- nel blocco di `CODING_STANDARDS.md` l'elenco dei file di progettazione, come nomi logici `plugin:skill/file`.

La progettazione non si copia: il sotto-agente Standards di `mattpocock-skills:code-review` la legge dai percorsi che l'hook ricava dai nomi logici. La mappa completa dei controlli e la procedura per aggiungere un linguaggio stanno in `plugins/matteo-core/skills/coding-rules/SKILL.md`.
