# MatteoSkills — diario

Diario del lavoro sulla repo `AliasMB/MatteoSkills`. Fino al 2026-12-01 il lavoro era tracciato solo nelle issue GitHub e nei commit.

## 2026-12-01 — issue #14, catena e cadenza dei controlli in twincat-st (Claude Code)

Fatto:
- `plugins/matteo-beckhoff/skills/twincat-st/SKILL.md`: aggiunte le sezioni "Catena delle regole", "Cadenza dei controlli", "Run completo in background", "Regole sui controlli". File a 51 righe. Commit `eed2c26`, fix della review in `5c840d0`. `matteo-beckhoff` 1.5.0 → 1.6.1.
- Comandi e variabili verificati in `takumi-repo`: `ci.cmd` (uscita 11 = XAE aperto), `run-tests.cmd` (`TAKUMI_TESTS`, `TEST_MEMORY_SLOWTESTING=0` = modalità fast, default `checkMemory`).
- Usato `RIFERIMENTO MANCANTE` (termine del repo) al posto di `ANELLO MANCANTE` dell'issue.
- Review su due assi (standard e spec) fatta; issue #14 ancora aperta su GitHub.

Da verificare:
- Proposta aperta (in attesa del sì di Matteo): togliere da `twincat-st/SKILL.md` la riga 25 sul `RIFERIMENTO MANCANTE`, doppione della sezione "Catena" di `coding-rules`, e ridurre la riga 37 a "Se il repo non ha `ci.cmd`, chiedi a Matteo quale comando usare". Bump a 1.6.2.
- `takumi-repo` non ha ancora `.githooks/` né `checks.cmd` (spec AliasMB/takumi-repo#3): la regola su `core.hooksPath` e la riga dei controlli statici non sono ancora provate.
- Commit non pushati.

Nella stessa giornata un'altra sessione ha lavorato su `matteo-core`: issue #13 sotto (`4f52c9b`, `88f9ea4`, `b05cdff`). Le note di `03774e8` ed `e8b2d5c` (regole generali di `coding-rules`) vanno aggiunte da chi le ha scritte.

## 2026-12-01 — issue #13, script sync e blocco di code-review (Claude Code)

Fatto:
- `plugins/matteo-core/skills/coding-rules/scripts/sync.py` + `test_sync.py` (12 test `unittest`): copia `review.md` → `CODING_STANDARDS.md` e `review-<linguaggio>.md` → `docs/standards/<linguaggio>.md` nel Blocco generato. Uscite: `aggiornata` 0, `mancante` 3, `vecchia` 4, `modificata a mano` 5, `senza marcatori` 6.
- `scripts/languages.json`: tabella unica dei linguaggi, letta anche da `hooks/coding-rules.js`. Correzione per repo con la riga `coding-rules linguaggi: a, b` in `CODING_STANDARDS.md`.
- `hooks/coding-rules.js` + `hooks.json`: `sync --check` alla prima modifica di codice per repo (una volta per sessione, deciso con Matteo); blocco di `code-review` su tool Skill (`deny`) e su comando `/` (`UserPromptSubmit`, `block`). Se `sync --check` non gira, `code-review` parte con un avviso.
- `coding-rules/SKILL.md`: sezioni "Copia nel repo" e "Aggiungere un linguaggio" (stessa struttura di `twincat-st`). Linguaggio senza review → `RIFERIMENTO MANCANTE` + proposta di aggiungerlo; `code-review` non si blocca (deciso con Matteo).
- `matteo-core` 1.6.1 → 1.9.0 (con i commit dell'altra sessione). Pushato su `origin/main` (anche i commit dell'altra sessione, con l'ok di Matteo). Commento con il piano di test sull'issue #13.

Da verificare:
- Test reale degli hook dopo l'aggiornamento di tutti i plugin: passi nel commento https://github.com/AliasMB/MatteoSkills/issues/13#issuecomment-7308172689. Issue #13 aperta finché il test non passa.
- Campo `tool_input.skill` del tool Skill preso dallo schema, non da un evento stampato: il test reale lo conferma.
- Aperta (nessuna risposta di Matteo): rinominare `RIFERIMENTO MANCANTE` in `ANELLO MANCANTE` in tutti i file? Matteo ha scritto "usa pure anello", senso non chiaro.
- Nessun avviso per estensioni assenti da `languages.json`: non chiesto.
- Debito della review: ricerca dei plugin nella cache e scansione dei linguaggi scritte due volte (JS e Python).
