# MatteoSkills — regole per chi modifica questa repo

Questa nota vale solo per lavorare sulla repo: non fa parte di nessun plugin e non viene installata.

Come gli hook, `sync` e `code-review` lavorano insieme: `README.md`.

- **Versioning obbligatorio:** ogni modifica a un file dentro `plugins/<nome>/` richiede di alzare `version` in `plugins/<nome>/.claude-plugin/plugin.json` e tenere allineato `plugins/<nome>/.antigravity-plugin/plugin.json` (`node scripts/sync-manifests.js`), nello stesso commit. Semver: patch = correzione/testo, minor = contenuto o skill nuova, major = rinomina/rimozione di skill o plugin. Senza il bump gli utenti non ricevono l'aggiornamento.
- La versione sta solo nei `plugin.json` dei plugin, non in `.claude-plugin/marketplace.json`.
- Il pre-commit (`.githooks/pre-commit`, attivo con `git config core.hooksPath .githooks`) controlla bump, allineamento dei manifest Antigravity (`node scripts/sync-manifests.js --check`), validità JSON di `plugins/matteo-core/hooks.json`, `claude plugin validate .` e test unitari degli script.
- Percorsi a file della skill: file da leggere con percorso relativo alla cartella della skill (`references/...`); script da lanciare con `<SKILL_DIR>/scripts/...` e una riga che dice cos'è `<SKILL_DIR>` (la shell parte dalla cartella del progetto). Mai percorsi assoluti né `${CLAUDE_SKILL_DIR}`.
- Descrizioni delle skill: corte, prima cosa fa poi "Usa quando…" con le parole che Matteo usa davvero.

## Agent skills

### Issue tracker

Issue su GitHub Issues di `AliasMB/MatteoSkills`, tramite `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

Etichette predefinite: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` + `docs/adr/` in radice, creati solo quando servono. See `docs/agents/domain.md`.