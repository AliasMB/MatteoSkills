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

Clona il repository in locale e registra `<clone>/plugins` in `~/.gemini/config/plugins.json`. Tutti e 5 i plugin si attivano globalmente senza symlink (funziona anche su Windows):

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

Oppure aggiungi a mano in `~/.gemini/config/plugins.json`:

```json
{
  "entries": [
    { "path": "<percorso-clone-locale>/MatteoSkills/plugins" }
  ]
}
```

Dopo l'installazione o lo spostamento dei plugin riavvia Antigravity: la sessione aperta usa ancora gli hook della vecchia cartella.

Per aggiornare su Antigravity basta `git pull` dentro il clone locale. Se hai copie manuali precedenti in `~/.gemini/config/plugins/matteo-*`, rimuovile: la discovery globale in `~/.gemini/config/plugins/` ha precedenza su `plugins.json` e oscurerebbe gli aggiornamenti del clone.

## Come lavorano insieme a mattpocock-skills

Il flusso di lavoro è quello di mattpocock-skills: `/to-spec` → `/to-tickets` → `/implement` (con `/tdd` e `/mattpocock-skills:code-review`) → `/retro`. I plugin di questo repo portano dentro quel flusso le regole di Matteo, con hook e senza giudizio dell'LLM. Le regole stanno solo nei plugin; nel repo di lavoro va solo la copia per la review.

| Momento | Chi scatta | Cosa fa |
|---|---|---|
| Apertura sessione | `inject.js`, `coding-rules.js` (`SessionStart`) | inserisce `matteo-habits.md`; una riga se la cartella di lavoro contiene codice |
| Prima modifica di un file di codice nella sessione | `coding-rules.js` (`PreToolUse` `Edit`/`Write` o `edit_file`/`write_file`) | inserisce `progettazione.md` + il file di progettazione del linguaggio (es. `progettazione-plc.md`), se `coding-rules` non è già caricata; nel repo git lancia `sync --check` e riporta l'esito. Su Antigravity il testo arriva all'LLM dopo la modifica, alla `PreInvocation` successiva |
| Dopo ogni modifica | `checks.js` (`PostToolUse` `Edit`/`Write` o `edit_file`/`write_file`) | lancia `checks.cmd --file <file>` del repo, se esiste; un errore torna all'LLM |
| Prima di `mattpocock-skills:code-review` (tool Skill o comando `/`; su Antigravity `/code-review`; quella built-in di Claude Code è sempre bloccata) | `coding-rules.js` (`PreToolUse` Skill, `UserPromptSubmit` / `PreInvocation`) | `sync --check`: copia non `aggiornata` → review bloccata con motivo e azione; copia `aggiornata` → inserisce i percorsi dei file di progettazione da passare al sotto-agente Standards |

Limite noto: in Claude Code, le skill di mattpocock installate con `npx skills`, senza plugin, hanno il nome `code-review` senza prefisso, quindi l'hook blocca anche quella. Installa il plugin `mattpocock-skills`.

`sync` (skill `coding-rules`) copia nel repo di lavoro solo le regole di review:

- `review.md` → `CODING_STANDARDS.md`;
- `review-<linguaggio>.md` → `docs/standards/<linguaggio>.md`;
- nel blocco di `CODING_STANDARDS.md` l'elenco dei file di progettazione, come nomi logici `plugin:skill/file`.

La progettazione non si copia: il sotto-agente Standards di `mattpocock-skills:code-review` la legge dai percorsi che l'hook ricava dai nomi logici. La mappa completa dei controlli e la procedura per aggiungere un linguaggio stanno in `plugins/matteo-core/skills/coding-rules/SKILL.md`.
