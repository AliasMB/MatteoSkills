# MatteoSkills

Marketplace e raccolta di plugin per **Claude Code** e **Google Antigravity**.

| Plugin | Contenuto |
|---|---|
| `matteo-core` | Contratto di lavoro e attivazione di `coding-rules` e `checks.cmd` del repo dopo ogni modifica (hook), `coding-rules` con `sync` delle regole di review nel repo e blocco della `code-review` di Claude Code (sempre) e di `mattpocock-skills:code-review` (su Antigravity `/code-review`) su copia non aggiornata, `activity-log` |
| `matteo-siemens` | `tia-portal-scl-blocks`, `tia-hmi-mcp` |
| `matteo-beckhoff` | `twincat-st` |
| `matteo-omron` | `omron-sysmac` |
| `matteo-setup` | `llm-env-setup` |

## Installazione e aggiornamento

### Claude Code

```sh
claude plugin marketplace add AliasMB/MatteoSkills
claude plugin install matteo-core@matteo-skills
```

Installa allo stesso modo gli altri plugin (`matteo-siemens@matteo-skills`, `matteo-beckhoff@matteo-skills`, `matteo-omron@matteo-skills`, `matteo-setup@matteo-skills`). Per aggiornare usa `claude plugin marketplace update matteo-skills` e `claude plugin update <plugin>@matteo-skills`.

### Google Antigravity

Clona il repository in locale e lancia lo script di installazione: esegue `git fetch origin main` (senza toccare il branch corrente né il working tree del clone) e installa una copia pulita dei plugin `matteo-*` in `~/.gemini/config/plugins/` (rimuovendo anche eventuali vecchie registrazioni del clone da `~/.gemini/config/plugins.json`).

- **Windows (PowerShell):**
  ```powershell
  git clone https://github.com/AliasMB/MatteoSkills.git
  .\MatteoSkills\scripts\install-antigravity.ps1
  ```
- **Linux / macOS:**
  ```sh
  git clone https://github.com/AliasMB/MatteoSkills.git
  ./MatteoSkills/scripts/install-antigravity.sh
  ```

Dopo l'installazione o l'aggiornamento riavvia Antigravity: la sessione aperta usa ancora gli hook della versione precedente.

Per aggiornare su Antigravity rilancia lo script di installazione (anche mentre il clone di lavoro è su un altro branch) e riavvia Antigravity.

## Come lavorano insieme a mattpocock-skills

Il flusso di lavoro è quello di mattpocock-skills: `/to-spec` → `/to-tickets` → `/implement` (con `/tdd` e `/mattpocock-skills:code-review`) → `/retro`. I plugin di questo repo portano dentro quel flusso le regole di Matteo, con hook e senza giudizio dell'LLM. Le regole stanno solo nei plugin; nel repo di lavoro va solo la copia per la review.

| Momento | Chi scatta | Cosa fa |
|---|---|---|
| Apertura sessione | `inject.js`, `coding-rules.js` (`SessionStart`) | inserisce `matteo-habits.md`; se la cartella di lavoro contiene codice, una riga e gli avvisi sui controlli (sotto). Dopo una compattazione (Claude Code) chiede di avvisare Matteo, che decide se far rileggere le regole |
| Avvio di un sotto-agente (solo Claude Code) | `inject.js`, `coding-rules.js` (`SubagentStart`) | `matteo-habits.md` con la regola 7 ridotta al paragrafo Esecutore; una riga con il percorso della mappa, se la cartella contiene codice |
| Prima modifica di un file di codice, per ogni agente | `coding-rules.js` (`PreToolUse` `Edit`/`Write`/`MultiEdit` o `edit_file`/`write_file`; `PostToolUse` `Read`) | Claude Code: nega la modifica finché l'agente non ha letto per intero, con `Read`, `progettazione.md` e il file di progettazione del linguaggio (es. `progettazione-plc.md`). Il blocco contiene mappa, percorsi ed esito di `sync --check`. File mancante: avviso, nessun blocco. Antigravity: la modifica passa e il testo arriva alla `PreInvocation` successiva, se `coding-rules` non è già letta |
| Dopo ogni modifica | `checks.js` (`PostToolUse` `Edit`/`Write` o `edit_file`/`write_file`) | lancia `checks.cmd --file <file>` del repo, se esiste; un errore torna all'LLM |
| Prima di `mattpocock-skills:code-review` (tool Skill o comando `/`; su Antigravity `/code-review`; quella built-in di Claude Code è sempre bloccata) | `coding-rules.js` (`PreToolUse` Skill, `UserPromptSubmit` / `PreInvocation`) | trova il repo dal percorso negli argomenti o dalla cartella corrente (non trovato → bloccata), poi `sync --check`: copia non `aggiornata` → review bloccata con motivo e azione; copia `aggiornata` → inserisce i percorsi dei file di progettazione da passare al sotto-agente Standards |

Avvisi sui controlli, una volta per sessione e per repo, all'avvio (solo se la cartella contiene codice) e alla prima modifica. L'app desktop di Claude non mostra il messaggio diretto dell'hook: l'avviso arriva a Matteo perché il testo chiede all'LLM di riportarlo (se lo consuma un sotto-agente, dipende dal suo rapporto):

| Caso | Comportamento |
|---|---|
| Repo di AliasMB con `.githooks/pre-commit` spento | imposta `core.hooksPath` a `.githooks` e avvisa |
| Come sopra, ma con altri hook in `.git/hooks` | non attiva, perché li spegnerebbe: chiede conferma a Matteo |
| Repo di altri, o proprietario non riconoscibile | non attiva, chiede conferma a Matteo |
| `core.hooksPath` già impostato altrove | non lo cambia, avvisa |
| Repo senza pre-commit, cartella che non è un repo, repo senza `checks.cmd` | avvisa |

Su Antigravity (provato con Antigravity 2.38.0, `matteo-core` 1.12.4, issue #32):
- Il blocco della modifica è escluso: la modifica passa. Se l'agente non ha già letto `coding-rules/SKILL.md` con `read_file`, le regole arrivano alla `PreInvocation` successiva.
- Non c'è un evento per l'avvio del sotto-agente. Un sotto-agente lanciato con `invoke_subagent` è una conversazione nuova (`conversationId` suo, `rootConversationId` del padre): riceve `SessionStart`, quindi la riga di avvio e il contratto, e ha uno stato suo. Gli avvisi sui controlli valgono per conversazione, quindi in un sotto-agente possono ripetersi.
- Non c'è un evento per la compattazione: `/compact` arriva solo come `PreInvocation`, senza `SessionStart`. L'avviso di compattazione non esiste su Antigravity.
- `/code-review` è controllata all'inizio di ogni messaggio, non solo del primo della conversazione. Il blocco è un errore mostrato a Matteo; l'LLM non lo vede.

Limite noto: un file cambiato da shell non passa dagli hook; lo controlla solo il pre-commit.

Limite noto: in Claude Code, le skill di mattpocock installate con `npx skills`, senza plugin, hanno il nome `code-review` senza prefisso, quindi l'hook blocca anche quella. Installa il plugin `mattpocock-skills`.

`sync` (skill `coding-rules`) copia nel repo di lavoro solo le regole di review:

- `review.md` → `CODING_STANDARDS.md`;
- `review-<linguaggio>.md` → `docs/standards/<linguaggio>.md`;
- nel blocco di `CODING_STANDARDS.md` l'elenco dei file di progettazione, come nomi logici `plugin:skill/file`.

La progettazione non si copia: il sotto-agente Standards di `mattpocock-skills:code-review` la legge dai percorsi che l'hook ricava dai nomi logici. La mappa completa dei controlli e la procedura per aggiungere un linguaggio stanno in `plugins/matteo-core/skills/coding-rules/SKILL.md`.
